#!/usr/bin/env node
// Closeteca's version. Every change to the app goes out with a new one (CLAUDE.md, rule 9):
//
//   node scripts/version.mjs          prints it: 0.1.1 (build 2)
//   node scripts/version.mjs bump     0.1.1 → 0.1.2, and the build number + 1
//   node scripts/version.mjs minor    0.1.4 → 0.2.0, and the build number + 1
//
// The build number is what Android (versionCode) and iOS (buildNumber) compare: an install over an
// older build needs a higher one, so it only ever goes up. The version lives in apps/mobile/app.json
// and apps/mobile/package.json (and its line in package-lock.json); the profile shows it at the bottom.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appJson = path.join(root, 'apps/mobile/app.json');
const pkgJson = path.join(root, 'apps/mobile/package.json');
const lockJson = path.join(root, 'package-lock.json');

const read = (file) => {
  const text = fs.readFileSync(file, 'utf8');
  return { data: JSON.parse(text), eol: text.includes('\r\n') ? '\r\n' : '\n' };
};
const write = (file, { data, eol }) => fs.writeFileSync(file, JSON.stringify(data, null, 2).replace(/\n/g, eol) + eol);

const app = read(appJson);
const pkg = read(pkgJson);
const expo = app.data.expo;
const build = Number(expo.android?.versionCode ?? 1);

const command = process.argv[2];
if (!command) {
  console.log(`${expo.version} (build ${build})`);
  process.exit(0);
}
if (command !== 'bump' && command !== 'minor') {
  console.error('Usage: node scripts/version.mjs [bump|minor]');
  process.exit(1);
}

const [major, minor, patch] = expo.version.split('.').map(Number);
const version = command === 'minor' ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;
const next = build + 1;

expo.version = version;
expo.android = { ...expo.android, versionCode: next };
expo.ios = { ...expo.ios, buildNumber: String(next) };
pkg.data.version = version;
const lock = read(lockJson);
lock.data.packages['apps/mobile'].version = version;
write(appJson, app);
write(pkgJson, pkg);
write(lockJson, lock);
console.log(`${version} (build ${next})`);
