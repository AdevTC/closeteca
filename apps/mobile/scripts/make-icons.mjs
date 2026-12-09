// Draws every app icon and the splash mark from one SVG: a hanger in thread white whose bar is a
// selvedge edge (the red line), on indigo denim. Run from apps/mobile: `node scripts/make-icons.mjs`.
// The hanger is the landing's mark (apps/web/src/app/icon.svg), so both stay the same.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const DENIM = '#0E1230';
const DENIM_RAISED = '#171C41';
const THREAD = '#EEEAE2';
const SELVEDGE = '#E5484D';

// The hanger in the 32-unit space of the web icon. Its box: x 6.5–25.5, y 5.9–21.
const CENTER = { x: 16, y: 13.45 };
const HOOK = 'M16 8.5a2.6 2.6 0 1 1 2.6 2.6c-1.2 0-2.6.8-2.6 2.2v.6';
const BODY = 'M16 13.9L6.5 21h19L16 13.9z';

/** The hanger centred at (cx, cy), `scale` px per unit. `mono` draws it in one colour, for Android's themed icons. */
function hanger(cx, cy, scale, { mono = false } = {}) {
  const color = mono ? '#FFFFFF' : THREAD;
  return `
    <g transform="translate(${cx} ${cy}) scale(${scale}) translate(${-CENTER.x} ${-CENTER.y})" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${HOOK}" stroke="${color}" stroke-width="1.8"/>
      <path d="${BODY}" stroke="${color}" stroke-width="1.8"/>
      ${mono ? '' : `<path d="M8 21h16" stroke="${SELVEDGE}" stroke-width="0.55"/>`}
    </g>`;
}

/** Indigo with the diagonal weave of twill, barely there, and a little light from the top. */
function denim(size) {
  const step = size / 64;
  return `
    <defs>
      <pattern id="twill" width="${step * 2}" height="${step * 2}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="${step * 0.7}" height="${step * 2}" fill="rgba(255,255,255,0.035)"/>
      </pattern>
      <radialGradient id="light" cx="50%" cy="18%" r="85%">
        <stop offset="0" stop-color="${DENIM_RAISED}"/>
        <stop offset="1" stop-color="${DENIM}"/>
      </radialGradient>
    </defs>
    <rect width="${size}" height="${size}" fill="url(#light)"/>
    <rect width="${size}" height="${size}" fill="url(#twill)"/>`;
}

const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
const png = (w, h, body, file) => sharp(svg(w, h, body)).png().toFile(file);

// Android's safe zone is a circle of 66/108 of the canvas; the hanger's far corners sit 12.13
// units from its centre, so `safe(canvas)` is the largest scale that keeps them inside.
const safe = (canvas) => ((canvas * 33) / 108 / 12.13) * 0.98;

await Promise.all([
  // Store, web and older Android launchers: full bleed, iOS rounds the corners.
  png(1024, 1024, denim(1024) + hanger(512, 500, 31.6), 'assets/images/icon.png'),
  // Android adaptive icon: the layers move separately, so the hanger stays in the safe zone.
  png(512, 512, denim(512), 'assets/images/android-icon-background.png'),
  png(512, 512, hanger(256, 256, safe(512)), 'assets/images/android-icon-foreground.png'),
  png(432, 432, hanger(216, 216, safe(432), { mono: true }), 'assets/images/android-icon-monochrome.png'),
  // Splash: just the hanger on the splash colour (app.json sets 76 pt wide; this is @3x).
  png(228, 184, hanger(114, 92, 10.8), 'assets/images/splash-icon.png'),
  // Web tab: the landing's own favicon.
  sharp('../web/src/app/icon.svg', { density: 384 }).resize(48, 48).png().toFile('assets/images/favicon.png'),
]);

// iOS 26 (Icon Composer bundle): a flat indigo fill and the hanger as one layer; iOS adds the
// glass, the dark and the tinted looks itself.
const bundle = 'assets/expo.icon';
await rm(`${bundle}/Assets`, { recursive: true, force: true });
await mkdir(`${bundle}/Assets`, { recursive: true });
// 600 × 477 at this scale, plus the stroke: the canvas leaves room so nothing is clipped.
await writeFile(`${bundle}/Assets/hanger.svg`, svg(700, 560, hanger(350, 280, 31.6)));
await writeFile(
  `${bundle}/icon.json`,
  JSON.stringify(
    {
      fill: { 'automatic-gradient': 'extended-srgb:0.05490,0.07059,0.18824,1.00000' },
      groups: [
        {
          layers: [{ 'image-name': 'hanger.svg', name: 'hanger', position: { scale: 1, 'translation-in-points': [0, -12] } }],
          shadow: { kind: 'neutral', opacity: 0.5 },
          translucency: { enabled: true, value: 0.3 },
        },
      ],
      'supported-platforms': { circles: ['watchOS'], squares: 'shared' },
    },
    null,
    2,
  ) + '\n',
);
console.log('icons written');
