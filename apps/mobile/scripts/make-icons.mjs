// Draws every app icon, the splash mark, the web favicon and the brand sheets from one drawing: a
// cardboard hang tag in thread white with the name's "c", a brass eyelet and a selvedge-red string,
// on indigo denim. Closeteca is the library ("-teca") of your closet, and the tag is how a garment
// gets catalogued. Run from apps/mobile: `node scripts/make-icons.mjs`.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const DENIM = '#0E1230';
const DENIM_RAISED = '#171C41';
const THREAD = '#EEEAE2';
const SELVEDGE = '#E5484D';
const BRASS = '#CDAA6B';
const CHALK = '#F1F2F8';
const INK = '#141938';
const DISPLAY = '../../node_modules/@expo-google-fonts/big-shoulders/800ExtraBold/BigShoulders_800ExtraBold.ttf';

// The tag, in units around its middle: 60 wide, 84 tall, top corners clipped, hanging a little askew.
const TILT = -9;
const TAG = 'M-15 -42H15L30 -27V42H-30V-27Z';
const EYE = { x: 0, y: -29, r: 5.2 };
const STRING = 'M0 -29C-2 -51 14 -63 22 -89';
// The farthest the tag reaches from its middle (corner plus the rounding), to fit safe zones.
const REACH = Math.hypot(33.5, 45.5);

// The wordmark's lowercase c (Big Shoulders ExtraBold), traced in a 20 × 31 box: a rounded block with
// the counter and the mouth cut out, drawn as one outline. Placed on the tag below the eyelet.
const C_GLYPH =
  'M4.5 0H15.5A4.5 4.5 0 0 1 20 4.5V9.5H13V5.5H9A1.2 1.2 0 0 0 7.8 6.7V24.3A1.2 1.2 0 0 0 9 25.5H13V20.5H20V26.5' +
  'A4.5 4.5 0 0 1 15.5 31H4.5A4.5 4.5 0 0 1 0 26.5V4.5A4.5 4.5 0 0 1 4.5 0Z';
const C = `<path d="${C_GLYPH}" transform="translate(0.5 9.5) scale(1.25) translate(-10 -15.5)"`;

let ids = 0;
/**
 * The tag at (cx, cy), `scale` px per unit. `mono` draws it in white with the c and the eyelet cut
 * out, for Android's themed icons; `string: false` leaves the string off.
 */
function tag(cx, cy, scale, { mono = false, string = true } = {}) {
  const at = `translate(${cx} ${cy}) scale(${scale}) rotate(${TILT})`;
  const cord = string ? `<path d="${STRING}" fill="none" stroke="${mono ? '#FFFFFF' : SELVEDGE}" stroke-width="3.2" stroke-linecap="round"/>` : '';
  if (mono) {
    const id = `cut${++ids}`;
    return `
      <defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-100" y="-100" width="200" height="200">
        <rect x="-100" y="-100" width="200" height="200" fill="#fff"/>
        ${C} fill="#000"/>
        <circle cx="${EYE.x}" cy="${EYE.y}" r="${EYE.r}" fill="#000"/>
      </mask></defs>
      <g transform="${at}">
        <g mask="url(#${id})"><path d="${TAG}" fill="#fff" stroke="#fff" stroke-width="7" stroke-linejoin="round"/></g>
        ${cord}
      </g>`;
  }
  return `
    <g transform="${at}">
      <path d="${TAG}" fill="${THREAD}" stroke="${THREAD}" stroke-width="7" stroke-linejoin="round"/>
      ${C} fill="${DENIM}"/>
      ${cord}
      <circle cx="${EYE.x}" cy="${EYE.y}" r="${EYE.r}" fill="${DENIM}" stroke="${BRASS}" stroke-width="2.6"/>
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

const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const png = (w, h, body, file) => sharp(Buffer.from(svg(w, h, body))).png().toFile(file);
const icon = () => denim(1024) + tag(512, 530, 7);

// Android's safe zone is a circle of 66/108 of the canvas: the largest scale that keeps the tag in.
const safe = (canvas) => ((canvas * 33) / 108 / REACH) * 0.98;

// The favicon and the web wordmark: the icon in small, flat indigo with rounded corners.
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${DENIM}"/>${tag(16, 16.9, 0.27)}</svg>`;

await Promise.all([
  // Store, web and older Android launchers: full bleed, iOS rounds the corners.
  png(1024, 1024, icon(), 'assets/images/icon.png'),
  // Android adaptive icon: the layers move separately, so the tag stays in the safe zone.
  png(512, 512, denim(512), 'assets/images/android-icon-background.png'),
  png(512, 512, tag(256, 262, safe(512)), 'assets/images/android-icon-foreground.png'),
  png(432, 432, tag(216, 221, safe(432), { mono: true }), 'assets/images/android-icon-monochrome.png'),
  // Splash: just the tag on the splash colour (app.json sets 64 pt wide; this is @3x).
  png(192, 240, tag(96, 136, 2.05), 'assets/images/splash-icon.png'),
  // Web: the landing's favicon, and the Expo web build's.
  writeFile('../web/src/app/icon.svg', favicon + '\n'),
  sharp(Buffer.from(favicon), { density: 384 }).resize(48, 48).png().toFile('assets/images/favicon.png'),
]);

// iOS 26 (Icon Composer bundle): a flat indigo fill and the tag as one layer; iOS adds the glass,
// the dark and the tinted looks itself.
const bundle = 'assets/expo.icon';
await rm(`${bundle}/Assets`, { recursive: true, force: true });
await mkdir(`${bundle}/Assets`, { recursive: true });
await writeFile(`${bundle}/Assets/tag.svg`, svg(620, 760, tag(310, 410, 7)));
await writeFile(
  `${bundle}/icon.json`,
  JSON.stringify(
    {
      fill: { 'automatic-gradient': 'extended-srgb:0.05490,0.07059,0.18824,1.00000' },
      groups: [
        {
          layers: [{ 'image-name': 'tag.svg', name: 'tag', position: { scale: 1, 'translation-in-points': [0, 8] } }],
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

// Brand sheets for the founder (docs/brand): the logo on indigo and on chalk, and the bare mark.
const brand = '../../docs/brand';
await mkdir(brand, { recursive: true });
const word = (color) =>
  sharp({ text: { text: `<span foreground="${color}">closeteca</span>`, font: 'Big Shoulders ExtraBold', fontfile: DISPLAY, rgba: true, dpi: 1500 } })
    .png()
    .toBuffer({ resolveWithObject: true });
async function lockup(bg, color, file) {
  const { data, info } = await word(color);
  const markSize = Math.round(info.height * 1.55);
  const pad = Math.round(info.height * 0.7);
  const gap = Math.round(info.height * 0.35);
  const corners = Buffer.from(svg(markSize, markSize, `<rect width="${markSize}" height="${markSize}" rx="${markSize * 0.225}"/>`));
  const mark = await sharp(Buffer.from(svg(1024, 1024, icon())))
    .resize(markSize, markSize)
    .composite([{ input: corners, blend: 'dest-in' }])
    .png()
    .toBuffer();
  await sharp({ create: { width: pad * 2 + markSize + gap + info.width, height: pad * 2 + markSize, channels: 4, background: bg } })
    .composite([
      { input: mark, left: pad, top: pad },
      { input: data, left: pad + markSize + gap, top: Math.round(pad + (markSize - info.height) / 2) },
    ])
    .png()
    .toFile(`${brand}/${file}`);
}
await Promise.all([
  lockup(DENIM, THREAD, 'logo-dark.png'),
  lockup(CHALK, INK, 'logo-light.png'),
  writeFile(`${brand}/mark.svg`, svg(1024, 1024, icon()) + '\n'),
  png(1024, 1024, icon(), `${brand}/icon-1024.png`),
]);
console.log('icons written');
