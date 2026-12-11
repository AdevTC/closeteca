#!/usr/bin/env node
// Store screenshots of the Android app, in every language, from the emulator (or a phone over adb).
//
//   node scripts/store-screenshots.mjs            # the six languages
//   node scripts/store-screenshots.mjs de fr      # only these
//
// Before running: the app installed (node scripts/android.mjs apk + install), open on the sample
// closet (as a guest, or the demo build), with Language set to System in Settings so Android's
// per-app language decides. For the trip shot, plan a trip first to a place whose name is the
// same in every language (Oslo). The status bar shows 9:41, full battery and no notifications.
//
// Shots land in apps/mobile/store/screenshots/<language>/ (not committed: run it again after the
// screens change). Google Play takes them as they are; the App Store needs iPhone ones.

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sdk = process.env.ANDROID_HOME ?? join(homedir(), 'Android', 'Sdk');
const adb = join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
const APP = 'com.closeteca';
const OUT = join(root, 'apps/mobile/store/screenshots');

/** The app's languages with the locale Android is set to (as LOCALE_TAGS in @closeteca/core). */
const LANGUAGES = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', it: 'it-IT', de: 'de-DE', pt: 'pt-PT' };

/** In store order: the promise first. Paths are the app's routes; settle is how long the screen takes to draw. */
const SCREENS = [
  { name: '1-today', path: '' },
  { name: '2-closet', path: 'closet' },
  { name: '3-garment', path: 'garment/demo_04' },
  { name: '4-laundry', path: 'laundry' },
  { name: '5-trip', path: 'trip' },
  { name: '6-social', path: 'social', settle: 7000 }, // friends' outfits draw after the feed
  { name: '7-year', path: 'wrapped' },
];

/** Opens a screen; `shots=1` hides the sample closet's "demo" chip (src/lib/store-shots.ts). */
const open = (path) => shell('am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', `closeteca://${path}?shots=1`, APP);
const shell = (...args) => execFileSync(adb, ['shell', ...args], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const demo = (command, extras = {}) =>
  shell('am', 'broadcast', '-a', 'com.android.systemui.demo', '-e', 'command', command, ...Object.entries(extras).flatMap(([k, v]) => ['-e', k, v]));

function cleanStatusBar() {
  shell('settings', 'put', 'global', 'sysui_demo_allowed', '1');
  demo('enter');
  demo('clock', { hhmm: '0941' });
  demo('battery', { level: '100', plugged: 'false' });
  demo('network', { wifi: 'show', level: '4', fully: 'true' });
  demo('network', { mobile: 'hide' });
  demo('notifications', { visible: 'false' });
}

async function shoot(language, tag) {
  shell('cmd', 'locale', 'set-app-locales', APP, '--locales', tag);
  shell('am', 'force-stop', APP);
  open('');
  await wait(7000); // cold start: fonts, the stored closet and the forecast
  const dir = join(OUT, language);
  mkdirSync(dir, { recursive: true });
  for (const screen of SCREENS) {
    open(screen.path);
    await wait(screen.settle ?? 3000);
    writeFileSync(join(dir, `${screen.name}.png`), execFileSync(adb, ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 }));
  }
  console.log(`${language}: ${SCREENS.length} shots in ${dir}`);
}

const asked = process.argv.slice(2);
const unknown = asked.filter((l) => !(l in LANGUAGES));
if (unknown.length) throw new Error(`Unknown language: ${unknown.join(', ')}. Use: ${Object.keys(LANGUAGES).join(' ')}`);
const languages = asked.length ? asked : Object.keys(LANGUAGES);

// Google Play wants 9:16 (the long side at most twice the short one): the screen goes to
// 1080 × 1920 while shooting.
shell('wm', 'size', '1080x1920');
cleanStatusBar();
try {
  for (const language of languages) await shoot(language, LANGUAGES[language]);
} finally {
  demo('exit');
  shell('wm', 'size', 'reset');
}
