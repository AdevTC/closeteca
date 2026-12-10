import type { ColorFamily, GarmentColor } from './types';

export interface ColorFamilyDef {
  id: ColorFamily;
  hex: string;
  /** Neutrals combine with anything. */
  neutral: boolean;
}

export const COLOR_FAMILIES: readonly ColorFamilyDef[] = [
  { id: 'black', hex: '#1C1C1E', neutral: true },
  { id: 'white', hex: '#F5F5F2', neutral: true },
  { id: 'grey', hex: '#8E9096', neutral: true },
  { id: 'navy', hex: '#1F2A4D', neutral: true },
  { id: 'denim', hex: '#3E5F8A', neutral: true },
  { id: 'beige', hex: '#D6C3A1', neutral: true },
  { id: 'cream', hex: '#EFE6D2', neutral: true },
  { id: 'brown', hex: '#6B4A33', neutral: true },
  { id: 'olive', hex: '#6B6B3A', neutral: false },
  { id: 'blue', hex: '#3C7BD9', neutral: false },
  { id: 'green', hex: '#2F8F5B', neutral: false },
  { id: 'red', hex: '#C73A3A', neutral: false },
  { id: 'burgundy', hex: '#6E1F2F', neutral: false },
  { id: 'pink', hex: '#E89BB5', neutral: false },
  { id: 'purple', hex: '#7A4FB8', neutral: false },
  { id: 'yellow', hex: '#E8C547', neutral: false },
  { id: 'orange', hex: '#E07B39', neutral: false },
  { id: 'multi', hex: '#9A7FD1', neutral: false },
] as const;

const FAMILY = new Map(COLOR_FAMILIES.map((f) => [f.id, f]));

export function familyDef(id: ColorFamily): ColorFamilyDef {
  return FAMILY.get(id) ?? COLOR_FAMILIES[2]!;
}

export interface HSL {
  h: number;
  s: number;
  l: number;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = Number.parseInt(full.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const to = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

export function hexToHsl(hex: string): HSL {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: h * 60, s, l };
}

/** Lighten (amount > 0) or darken (amount < 0) a hex color by mixing with white/black. */
export function shade(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const target = amount > 0 ? 255 : 0;
  const t = Math.min(1, Math.abs(amount));
  return rgbToHex(r + (target - r) * t, g + (target - g) * t, b + (target - b) * t);
}

/** Relative luminance (WCAG). */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** OKLab (Björn Ottosson, 2020): lightness 0..1 and two colour axes, perceptually even. */
export function hexToOklab(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/**
 * More shades of each family besides its swatch, so a dark bottle green or a pure navy lands where
 * a person would put it.
 */
const SHADES: Partial<Record<ColorFamily, string[]>> = {
  grey: ['#D3D3D3', '#36454F', '#5A5A5A'],
  navy: ['#000080', '#191970', '#2C3E50'],
  denim: ['#4682B4', '#5B7DB1'],
  beige: ['#D2B48C', '#F5DEB3', '#C8AD7F'],
  cream: ['#FFFDD0', '#F3E5AB'],
  brown: ['#8B4513', '#5C4033', '#3B2A20'],
  olive: ['#556B2F', '#808000'],
  blue: ['#87CEEB', '#1E90FF', '#4169E1', '#ADD8E6'],
  green: ['#1B4D3E', '#228B22', '#90EE90', '#0B3D2E'],
  red: ['#FF0000', '#B22222'],
  burgundy: ['#800020', '#4A0E1A'],
  pink: ['#FFC0CB', '#FF69B4', '#F4C2C2'],
  purple: ['#4B0082', '#800080', '#C8A2C8', '#2E1A47'],
  yellow: ['#FFD700', '#FFF176'],
  orange: ['#FF8C00', '#E2725B', '#CC5500'],
};

const TINTED = COLOR_FAMILIES.filter((f) => !['multi', 'black', 'white'].includes(f.id)).flatMap((f) =>
  [f.hex, ...(SHADES[f.id] ?? [])].map((hex) => ({ id: f.id, lab: hexToOklab(hex) })),
);

/**
 * Closest named family for an arbitrary hex (used when the AI returns a raw color). Colours with
 * barely any hue are black, grey or white by lightness alone; the rest go to the nearest shade, in
 * OKLab, where a change of hue or of saturation counts for more than one of lightness: a dark green
 * is still green, not navy.
 */
export function nearestFamily(hex: string): ColorFamily {
  const [L, a, b] = hexToOklab(hex);
  const C = Math.hypot(a, b);
  // Very pale colours read as tinted with less: a whisper of warmth is cream, not grey.
  if (C < (L > 0.85 ? 0.012 : 0.035)) return L < 0.33 ? 'black' : L > 0.94 ? 'white' : 'grey';
  let best: ColorFamily = 'grey';
  let bestDist = Infinity;
  for (const shade of TINTED) {
    const [L2, a2, b2] = shade.lab;
    const dC = C - Math.hypot(a2, b2);
    const dH2 = Math.max(0, (a - a2) ** 2 + (b - b2) ** 2 - dC * dC);
    const d = (L - L2) ** 2 + (1.5 * dC) ** 2 + 4 * dH2;
    if (d < bestDist) {
      bestDist = d;
      best = shade.id;
    }
  }
  return best;
}

function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * How well two colors sit together, 0..1.
 * Neutrals pair with everything; otherwise reward monochrome, analogous and complementary
 * relationships and penalise clashing near-complements of two saturated colors.
 */
export function colorHarmony(a: GarmentColor, b: GarmentColor): number {
  const fa = familyDef(a.family);
  const fb = familyDef(b.family);
  if (fa.neutral && fb.neutral) return a.family === b.family && a.family !== 'denim' ? 0.7 : 0.9;
  if (fa.neutral || fb.neutral) return 0.95;
  if (a.family === 'multi' || b.family === 'multi') return 0.45;
  const ha = hexToHsl(a.hex);
  const hb = hexToHsl(b.hex);
  const dh = hueDistance(ha.h, hb.h);
  if (dh < 20) return 0.8; // monochrome
  if (dh < 50) return 0.75; // analogous
  if (dh > 150) return 0.7; // complementary
  // Triadic-ish distances read as busy when both are saturated.
  const saturation = (ha.s + hb.s) / 2;
  return saturation > 0.5 ? 0.3 : 0.55;
}

/** Average pairwise harmony of the primary colors of a set of garments. */
export function paletteHarmony(colors: GarmentColor[]): number {
  if (colors.length < 2) return 1;
  let total = 0;
  let pairs = 0;
  for (let i = 0; i < colors.length; i++) {
    for (let j = i + 1; j < colors.length; j++) {
      total += colorHarmony(colors[i]!, colors[j]!);
      pairs++;
    }
  }
  // More than one statement color in a look is penalised a little extra.
  const statements = colors.filter((c) => !familyDef(c.family).neutral).length;
  const penalty = statements > 2 ? 0.15 : 0;
  return Math.max(0, total / pairs - penalty);
}
