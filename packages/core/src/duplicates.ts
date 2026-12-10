import { hexToRgb } from './colors';
import { MESSAGES } from './i18n/messages';
import { categoryNouns } from './links';
import { rgbToLab, signatureSimilarity } from './signature';
import type { CategoryId, Garment } from './types';

// "Do I already have this?": compares a new garment (from a scan) with the closet. With pictures
// on both sides, their colour signatures weigh most; without them, colour, pattern, name and brand
// still tell a re-scan of the same shirt from a different one.

export type DuplicateConfidence = 'likely' | 'possible';

export interface DuplicateMatch {
  garment: Garment;
  score: number;
  /**
   * Likely: leave it out unless you say otherwise. Possible: just ask. Name, colour and pattern
   * are only a description, so "likely" also needs a picture or a brand on both sides.
   */
  confidence: DuplicateConfidence;
}

export const DUPLICATE_LIKELY = 0.82;
export const DUPLICATE_POSSIBLE = 0.68;

/** Colour difference (CIE76) at which two colours stop counting as the same. */
const COLOR_APART = 30;

export type Comparable = Pick<Garment, 'category' | 'colors' | 'pattern' | 'name' | 'brand' | 'imageSignature'>;

function deltaE(hexA: string, hexB: string): number {
  const [l1, a1, b1] = rgbToLab(...hexToRgb(hexA));
  const [l2, a2, b2] = rgbToLab(...hexToRgb(hexB));
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

function colorSimilarity(a: Comparable, b: Comparable): number {
  const [mainA, secondA] = a.colors;
  const [mainB, secondB] = b.colors;
  if (!mainA || !mainB) return 0.5;
  let sim = Math.max(0, 1 - deltaE(mainA.hex, mainB.hex) / COLOR_APART);
  if (secondA && secondB) sim = (2 * sim + Math.max(0, 1 - deltaE(secondA.hex, secondB.hex) / COLOR_APART)) / 3;
  else if (secondA || secondB) sim *= 0.85;
  return sim;
}

/** Little words that say nothing about which garment it is, in every language the app speaks. */
const STOPWORDS = new Set([
  ...['de', 'del', 'la', 'el', 'los', 'las', 'con', 'y', 'en', 'a', 'al', 'un', 'una'],
  ...['the', 'with', 'and', 'of', 'in'],
  ...['le', 'les', 'du', 'des', 'et', 'avec', 'une', 'au', 'aux'],
  ...['il', 'lo', 'gli', 'di', 'da', 'con', 'e', 'in', 'uno', 'della', 'dello'],
  ...['der', 'die', 'das', 'den', 'dem', 'und', 'mit', 'aus', 'ein', 'eine'],
  ...['o', 'os', 'as', 'do', 'da', 'dos', 'das', 'com', 'e', 'em', 'um', 'uma'],
]);

function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/ß/g, 'ss');
}

function words(name: string): Set<string> {
  return new Set(plain(name).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOPWORDS.has(w)));
}

/**
 * Shared words in the two names. Any word that just names the category, in any language ("Camiseta",
 * "T-shirt", "Maglietta"), is left out: every T-shirt has it, so it says nothing about which one.
 */
function nameSimilarity(a: string, b: string, category: CategoryId): number {
  const generic = new Set([...categoryNouns(category), ...Object.values(MESSAGES).flatMap((m) => [...words(m.category[category])])]);
  const x = new Set([...words(a)].filter((w) => !generic.has(w)));
  const y = new Set([...words(b)].filter((w) => !generic.has(w)));
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const w of x) if (y.has(w)) shared++;
  return shared / (x.size + y.size - shared);
}

/** "Levi's" and "LEVIS" are the same brand. */
function brandKey(brand: string | undefined): string {
  return brand ? plain(brand).replace(/[^a-z0-9]/g, '') : '';
}

/** How likely two garments are the same one, 0..1. Different categories are never the same. */
export function duplicateScore(a: Comparable, b: Comparable): number {
  if (a.category !== b.category) return 0;
  const color = colorSimilarity(a, b);
  const pattern = a.pattern === b.pattern ? 1 : 0;
  const name = nameSimilarity(a.name, b.name, a.category);
  const image = a.imageSignature && b.imageSignature ? signatureSimilarity(a.imageSignature, b.imageSignature) : undefined;
  // Plenty of people own two plain navy T-shirts: colour and pattern alone never get there.
  let score = image === undefined ? 0.45 * color + 0.15 * pattern + 0.4 * name : 0.5 * image + 0.2 * color + 0.05 * pattern + 0.25 * name;
  const brandA = brandKey(a.brand);
  const brandB = brandKey(b.brand);
  // A known brand on both sides settles a lot: the same one adds, a different one rules most out.
  if (brandA && brandB) score = brandA === brandB ? score * 0.8 + 0.2 : score * 0.6;
  return score;
}

/** The closet garment a new one most probably already is, if any is close enough. */
export function findDuplicate(candidate: Comparable & { id?: string }, closet: readonly Garment[]): DuplicateMatch | undefined {
  let best: { garment: Garment; score: number } | undefined;
  for (const garment of closet) {
    if (garment.id === candidate.id) continue;
    const score = duplicateScore(candidate, garment);
    if (!best || score > best.score) best = { garment, score };
  }
  if (!best || best.score < DUPLICATE_POSSIBLE) return undefined;
  const { garment } = best;
  const evidence = !!(candidate.imageSignature && garment.imageSignature) || !!(brandKey(candidate.brand) && brandKey(garment.brand));
  return { ...best, confidence: evidence && best.score >= DUPLICATE_LIKELY ? 'likely' : 'possible' };
}
