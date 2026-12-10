// Android without Android Studio: boots the emulator, builds the app and installs it.
// Usage: node scripts/android.mjs emulator|apk|install|dev [--local]
//   emulator  boots the "closeteca" virtual device (creates it the first time)
//   apk       release APK pointed at the hosted Supabase project (.env.production), for phones;
//             with --local, at the local Supabase (.env.local), to test on the emulator
//   install   installs that APK on the running emulator or the phone plugged in by USB; with
//             --local, also forwards the local Supabase's port into the emulator
//   dev       debug build with Metro and fast refresh on the emulator (npx expo run:android)
// Finds the SDK in ANDROID_HOME or ~/Android/Sdk and JDK 17 in JAVA_HOME or ~/Android/jdk-17*.
// On Windows the C++ of the native modules nests paths past 260 characters, so builds need long paths
// turned on in Windows and a CMake whose Ninja understands them (3.31, not AGP's default 3.22).
// Setup and details: docs/ARCHITECTURE.md → "Probar en Android".
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mobile = join(root, 'apps/mobile');
const win = process.platform === 'win32';
const exe = (name) => (win ? `${name}.exe` : name);

const sdk = process.env.ANDROID_HOME ?? join(homedir(), 'Android', 'Sdk');
const tools = join(homedir(), 'Android');
const jdk =
  process.env.JAVA_HOME && /17/.test(process.env.JAVA_HOME)
    ? process.env.JAVA_HOME
    : ((existsSync(tools) ? readdirSync(tools, { withFileTypes: true }) : [])
        .filter((d) => d.isDirectory() && d.name.startsWith('jdk-17'))
        .map((d) => join(tools, d.name))[0] ?? process.env.JAVA_HOME);
if (!existsSync(sdk) || !jdk) {
  console.error(`Android SDK or JDK 17 not found (SDK: ${sdk}, JDK: ${jdk ?? 'none'}).`);
  process.exit(1);
}

const adb = join(sdk, 'platform-tools', exe('adb'));
const emulator = join(sdk, 'emulator', exe('emulator'));
const AVD = 'closeteca';
const IMAGE = 'system-images;android-36;google_apis_playstore;x86_64';
const APK = join(mobile, 'android/app/build/outputs/apk/release/app-release.apk');

const CMAKE = '3.31.6';
const env = {
  ...process.env,
  ANDROID_HOME: sdk,
  JAVA_HOME: jdk,
  PATH: [join(jdk, 'bin'), join(sdk, 'platform-tools'), process.env.PATH].join(win ? ';' : ':'),
  // Read by Expo's root Gradle plugin as the android.cmakeVersion property.
  ...(win && { 'ORG_GRADLE_PROJECT_android.cmakeVersion': CMAKE }),
};

/** Stops a Windows build early, with the fix, when long paths are off (it would fail minutes in). */
function requireLongPaths() {
  if (!win) return;
  let on = false;
  try {
    on = /LongPathsEnabled\s+REG_DWORD\s+0x1/.test(
      execFileSync('reg', ['query', String.raw`HKLM\SYSTEM\CurrentControlSet\Control\FileSystem`, '/v', 'LongPathsEnabled']).toString(),
    );
  } catch {}
  if (on) return;
  console.error(
    [
      'Windows long paths are off, and the native build would fail on paths over 260 characters.',
      'Turn them on once (needs admin): Settings → System → Advanced → "Enable long paths", or in an',
      String.raw`admin PowerShell: New-ItemProperty -Path HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem ` +
        '-Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force',
    ].join('\n'),
  );
  process.exit(1);
}

/** Values of an env file, so they can be exported before Expo reads .env.local. */
function envFile(path) {
  const out = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

/**
 * What `expo prebuild` turns into android/: the config, the dependencies (autolinking), the native
 * strings, the config plugins and the icons. Prebuild rewrites files Gradle watches, so running it
 * when none of this changed would cost a near-full native rebuild.
 */
function prebuildInputs() {
  const hash = createHash('sha256');
  const add = (path) => {
    if (!existsSync(path)) return;
    if (statSync(path).isDirectory()) for (const entry of readdirSync(path).sort()) add(join(path, entry));
    else hash.update(path.slice(mobile.length)).update(readFileSync(path));
  };
  for (const input of ['app.json', 'package.json', 'locales', 'plugins', 'assets/images']) add(join(mobile, input));
  return hash.digest('hex');
}

/** Runs a command through the shell (npx and gradlew.bat need it on Windows), quoting paths with spaces. */
function run(cmd, args, cwd) {
  const line = [cmd, ...args].map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ');
  return new Promise((resolve, reject) => {
    const child = spawn(line, { stdio: 'inherit', env, shell: true, cwd });
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${line} exited with ${code}`))));
  });
}

function booted() {
  try {
    return execFileSync(adb, ['shell', 'getprop', 'sys.boot_completed'], { env, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim() === '1';
  } catch {
    return false;
  }
}

async function bootEmulator() {
  if (booted()) return console.log('A device is already running.');
  const avds = execFileSync(emulator, ['-list-avds'], { env }).toString();
  if (!avds.split(/\r?\n/).includes(AVD)) {
    // avdmanager is a .bat on Windows; cmd would split the package id at its semicolons unless quoted.
    const avdmanager = join(sdk, 'cmdline-tools', 'latest', 'bin', win ? 'avdmanager.bat' : 'avdmanager');
    execFileSync(win ? 'cmd' : avdmanager, win
      ? ['/c', `"${avdmanager}" create avd -n ${AVD} -k "${IMAGE}" -d pixel_8 --force`]
      : ['create', 'avd', '-n', AVD, '-k', IMAGE, '-d', 'pixel_8', '--force'], { env, input: 'no\n', windowsVerbatimArguments: true });
  }
  spawn(emulator, ['-avd', AVD, '-no-boot-anim'], { env, detached: true, stdio: 'ignore' }).unref();
  process.stdout.write('Booting the emulator');
  const start = Date.now();
  while (!booted()) {
    if (Date.now() - start > 240_000) throw new Error('The emulator did not boot in 4 minutes.');
    await new Promise((r) => setTimeout(r, 3000));
    process.stdout.write('.');
  }
  console.log(' ready.');
}

const task = process.argv[2];
const local = process.argv.includes('--local');
if (task === 'emulator') {
  await bootEmulator();
} else if (task === 'apk') {
  requireLongPaths();
  // android/ is generated: again whenever what it is generated from has changed since.
  const stamp = join(mobile, 'android', '.prebuild-inputs');
  const inputs = prebuildInputs();
  if (!existsSync(stamp) || readFileSync(stamp, 'utf8') !== inputs) {
    await run('npx', ['expo', 'prebuild', '--platform', 'android', '--no-install'], mobile);
    writeFileSync(stamp, inputs);
  }
  // Expo reads .env.local before .env.production, so the hosted values are exported first. With
  // --local it's the other way round, and what only .env.production sets (sign-in by link) is blanked.
  const production = envFile(join(mobile, '.env.production'));
  const values = local ? { ...Object.fromEntries(Object.keys(production).map((key) => [key, ''])), ...envFile(join(mobile, '.env.local')) } : production;
  Object.assign(env, values, { NODE_ENV: 'production' });
  const android = join(mobile, 'android');
  // The env isn't an input of the JS bundle task: drop the last bundle, so a phone never gets one
  // built for the local Supabase, or the other way round.
  rmSync(join(android, 'app/build/generated/assets/react/release'), { recursive: true, force: true });
  // Release builds refuse plain http, and the local Supabase is http://127.0.0.1:54321: a release
  // manifest overlay allows it in --local builds only, and every other build removes it.
  const overlay = join(android, 'app/src/release/AndroidManifest.xml');
  if (local) {
    mkdirSync(dirname(overlay), { recursive: true });
    writeFileSync(
      overlay,
      '<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">\n' +
        '  <application android:usesCleartextTraffic="true" tools:replace="android:usesCleartextTraffic" />\n' +
        '</manifest>\n',
    );
  } else {
    rmSync(overlay, { force: true });
  }
  await run(join(android, win ? 'gradlew.bat' : 'gradlew'), ['assembleRelease', '-PreactNativeArchitectures=arm64-v8a,x86_64'], android);
  console.log(`\nAPK (${local ? 'local Supabase, emulator only' : 'hosted Supabase'}): ${APK}`);
} else if (task === 'install') {
  await run(adb, ['install', '-r', APK]);
  if (local) execFileSync(adb, ['reverse', 'tcp:54321', 'tcp:54321'], { env });
} else if (task === 'dev') {
  requireLongPaths();
  await bootEmulator();
  // .env.local points at the local Supabase on 127.0.0.1:54321; forward that port into the emulator.
  execFileSync(adb, ['reverse', 'tcp:54321', 'tcp:54321'], { env });
  await run('npx', ['expo', 'run:android'], mobile);
} else {
  console.error('Usage: node scripts/android.mjs emulator|apk|install|dev [--local]');
  process.exit(1);
}
