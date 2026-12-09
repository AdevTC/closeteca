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

/** Closest named family for an arbitrary hex (used when the AI returns a raw color). */
export function nearestFamily(hex: string): ColorFamily {
  const [r, g, b] = hexToRgb(hex);
  let best: ColorFamily = 'grey';
  let bestDist = Infinity;
  for (const f of COLOR_FAMILIES) {
    if (f.id === 'multi') continue;
    const [fr, fg, fb] = hexToRgb(f.hex);
    // Weighted euclidean ("redmean") distance: cheap and perceptually decent.
    const rm = (r + fr) / 2;
    const d = Math.sqrt((2 + rm / 256) * (r - fr) ** 2 + 4 * (g - fg) ** 2 + (2 + (255 - rm) / 256) * (b - fb) ** 2);
    if (d < bestDist) {
      bestDist = d;
      best = f.id;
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
