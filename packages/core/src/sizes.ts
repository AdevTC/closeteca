import { slotOf } from './taxonomy';
import type { CategoryId, Fit, SizePassportEntry, SizeSpec, SizeSystem, Slot } from './types';

export const LETTER_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'] as const;

/**
 * Approximate tops/dresses equivalence per letter size (EU numeric for women-style sizing,
 * chest cm for menswear). Good enough to compare listings; never shown as a guarantee.
 */
const LETTER_TO_EU: Record<string, number> = { XXS: 32, XS: 34, S: 36, M: 38, L: 40, XL: 42, XXL: 44, '3XL': 46 };
const LETTER_TO_US: Record<string, number> = { XXS: 0, XS: 2, S: 4, M: 6, L: 8, XL: 10, XXL: 12, '3XL': 14 };
const LETTER_TO_UK: Record<string, number> = { XXS: 4, XS: 6, S: 8, M: 10, L: 12, XL: 14, XXL: 16, '3XL': 18 };
const LETTER_TO_IT: Record<string, number> = { XXS: 36, XS: 38, S: 40, M: 42, L: 44, XL: 46, XXL: 48, '3XL': 50 };
const LETTER_TO_FR = LETTER_TO_EU;

/** Waist in inches for jeans by letter size. */
const LETTER_TO_WAIST: Record<string, number> = { XXS: 26, XS: 28, S: 30, M: 32, L: 34, XL: 36, XXL: 38, '3XL': 40 };

/** Converts any supported system to a single comparable index (0 = XXS … 7 = 3XL). */
export function sizeIndex(size: SizeSpec): number | undefined {
  const raw = size.value.trim().toUpperCase();
  const num = Number.parseFloat(raw.replace(',', '.').replace(/^W/, ''));
  const nearest = (table: Record<string, number>, value: number) => {
    let bestIdx: number | undefined;
    let best = Infinity;
    LETTER_SIZES.forEach((letter, idx) => {
      const d = Math.abs((table[letter] ?? Infinity) - value);
      if (d < best) {
        best = d;
        bestIdx = idx;
      }
    });
    return bestIdx;
  };
  switch (size.system) {
    case 'letter': {
      const idx = LETTER_SIZES.indexOf(raw as (typeof LETTER_SIZES)[number]);
      return idx >= 0 ? idx : undefined;
    }
    case 'eu':
      return Number.isFinite(num) ? nearest(LETTER_TO_EU, num) : undefined;
    case 'fr':
      return Number.isFinite(num) ? nearest(LETTER_TO_FR, num) : undefined;
    case 'us':
      return Number.isFinite(num) ? nearest(LETTER_TO_US, num) : undefined;
    case 'uk':
      return Number.isFinite(num) ? nearest(LETTER_TO_UK, num) : undefined;
    case 'it':
      return Number.isFinite(num) ? nearest(LETTER_TO_IT, num) : undefined;
    case 'waist':
      return Number.isFinite(num) ? nearest(LETTER_TO_WAIST, num) : undefined;
    default:
      return undefined;
  }
}

/** Shoe sizes, normalised to EU. */
export function shoeToEu(size: SizeSpec): number | undefined {
  const n = Number.parseFloat(size.value.replace(',', '.'));
  if (!Number.isFinite(n)) return undefined;
  switch (size.system) {
    case 'shoe_eu':
      return n;
    case 'shoe_uk':
      return Math.round((n + 33.5) * 2) / 2;
    case 'shoe_us':
      // Men's US. Women's US is ~1.5 higher; the listing UI asks which one.
      return Math.round((n + 33) * 2) / 2;
    default:
      return undefined;
  }
}

export type FitVerdict = 'fits' | 'close' | 'no' | 'unknown';

/**
 * Would a garment of `size` (from `brand`, category) fit someone with this passport?
 * Brand-specific entries win over generic ones; the user's reported fit nudges the result.
 */
export function fitVerdict(passport: SizePassportEntry[], categoryId: CategoryId, size: SizeSpec | undefined, brand?: string): FitVerdict {
  if (!size) return 'unknown';
  const slot: Slot = slotOf(categoryId);
  const candidates = passport.filter((p) => p.slot === slot);
  if (candidates.length === 0) return 'unknown';
  const match =
    candidates.find((p) => brand && p.brand && p.brand.toLowerCase() === brand.toLowerCase()) ?? candidates.find((p) => !p.brand) ?? candidates[0]!;

  if (slot === 'shoes') {
    const mine = shoeToEu(match.size);
    const theirs = shoeToEu(size);
    if (mine === undefined || theirs === undefined) return 'unknown';
    const d = Math.abs(mine - theirs);
    return d <= 0.25 ? 'fits' : d <= 0.75 ? 'close' : 'no';
  }

  const mine = sizeIndex(match.size);
  const theirs = sizeIndex(size);
  if (mine === undefined || theirs === undefined) return 'unknown';
  const adjusted = mine + fitAdjustment(match.fit);
  const d = Math.abs(adjusted - theirs);
  return d < 0.5 ? 'fits' : d <= 1 ? 'close' : 'no';
}

function fitAdjustment(fit: Fit | undefined): number {
  // "This M fits me large" → my real size is a bit smaller.
  if (fit === 'large') return -0.5;
  if (fit === 'small') return 0.5;
  return 0;
}

/** "Única", "One size", "Taille unique", "Taglia unica", "Einheitsgröße", "Tamanho único", "TU". */
const ONE_SIZE = /^(unica|talla unica|one ?size|os|taille unique|tu|taglia unica|einheitsgrosse|einheitsgroesse|onesize|tamanho unico|unico)$/;

/**
 * A size as a shop writes it ("M", "XXL", "2XL", "W32 L34", "42", "44,5", "Única") → the closet's
 * size, read for the kind of garment: a number is a shoe size on shoes, a waist on jeans and an
 * EU size on anything else. Undefined when it isn't one.
 */
export function sizeFromLabel(label: string, categoryId: CategoryId): SizeSpec | undefined {
  const raw = label.trim().replace(/\s+/g, ' ');
  if (!raw || raw.length > 16) return undefined;
  const flat = raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[.]/g, '');
  if (ONE_SIZE.test(flat)) return { system: 'one', value: raw.charAt(0).toUpperCase() + raw.slice(1) };
  const upper = raw.toUpperCase().replace(/\s/g, '');
  const letter = upper === 'XXXL' ? '3XL' : upper === '2XL' ? 'XXL' : upper === '2XS' ? 'XXS' : upper;
  if ((LETTER_SIZES as readonly string[]).includes(letter)) return { system: 'letter', value: letter };
  if (/^W\d{2}(L\d{2})?$/.test(upper)) return { system: 'waist', value: upper.replace(/^(W\d{2})(L\d{2})$/, '$1 $2') };
  const number = raw.match(/^(\d{2}(?:[.,]5)?)$/)?.[1];
  if (!number) return undefined;
  const value = Number.parseFloat(number.replace(',', '.'));
  const slot = slotOf(categoryId);
  if (slot === 'shoes') return value >= 30 && value <= 50 ? { system: 'shoe_eu', value: number.replace(',', '.') } : undefined;
  if (categoryId === 'jeans' && value >= 24 && value <= 40) return { system: 'waist', value: number };
  return value >= 30 && value <= 60 ? { system: 'eu', value: number } : undefined;
}

export function formatSize(size: SizeSpec | undefined): string {
  if (!size) return '';
  switch (size.system) {
    case 'letter':
    case 'one':
      return size.value;
    case 'waist':
      return size.value.toUpperCase().startsWith('W') ? size.value : `W${size.value}`;
    case 'shoe_eu':
      return `EU ${size.value}`;
    case 'shoe_us':
      return `US ${size.value}`;
    case 'shoe_uk':
      return `UK ${size.value}`;
    default:
      return `${size.system.toUpperCase()} ${size.value}`;
  }
}

export const SIZE_SYSTEMS_BY_SLOT: Record<Slot, SizeSystem[]> = {
  top: ['letter', 'eu', 'us', 'uk', 'it'],
  outer: ['letter', 'eu', 'us', 'uk', 'it'],
  onepiece: ['letter', 'eu', 'us', 'uk', 'it', 'fr'],
  bottom: ['waist', 'letter', 'eu', 'us', 'uk', 'it'],
  shoes: ['shoe_eu', 'shoe_us', 'shoe_uk'],
  accessory: ['one', 'letter'],
};
