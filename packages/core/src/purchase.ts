import { colorHarmony } from './colors';
import { addDays } from './demo';
import { generateOutfits, seasonOf } from './outfits';
import { closetGaps } from './stats';
import { category, slotOf } from './taxonomy';
import type { Garment, ISODate, Slot, StyleArchetype, WearLog } from './types';

// "Should I buy it?": a garment you don't own yet, weighed against the closet you have. How much
// of it it goes with, whether you already have it, whether it fills a hole, and how often you'd
// really wear it, judging by how you wear that kind of thing now.

export type PurchaseVerdict = 'go' | 'think' | 'skip';

export type Gap = ReturnType<typeof closetGaps>[number];

export interface SlotMatch {
  slot: Slot;
  /** Garments of that slot it goes with. */
  count: number;
  total: number;
}

export interface PurchaseCheck {
  verdict: PurchaseVerdict;
  /** The slots it's worn with, and how many of each it goes with. */
  matches: SlotMatch[];
  /** Share of all those garments it goes with, 0..1. */
  matchShare: number;
  /** What you already have that's the same kind and colour. */
  similar: string[];
  /** A hole in the closet it would fill. */
  fillsGap: Gap | null;
  /** Up to three looks with it, from what you have. */
  outfits: string[][];
  /** How many times a year you'd wear it, going by that kind of garment; null without enough history. */
  wearsPerYear: number | null;
  /** Its price over that first year of wears. */
  costPerWear: number | undefined;
}

/** What each slot is worn with. */
const PARTNERS: Record<Slot, Slot[]> = {
  top: ['bottom', 'shoes', 'outer'],
  bottom: ['top', 'shoes', 'outer'],
  onepiece: ['shoes', 'outer'],
  outer: ['top', 'bottom', 'onepiece'],
  shoes: ['top', 'bottom', 'onepiece'],
  accessory: ['top', 'bottom', 'onepiece'],
};

const GAP_OF: Partial<Record<Slot, Gap>> = { top: 'tops', onepiece: 'tops', bottom: 'bottoms', shoes: 'shoes', outer: 'outerwear' };

/** Days of history the wear estimate needs, and how far back it looks. */
export const PURCHASE_MIN_DAYS = 14;
const HISTORY_DAYS = 90;

/** Colours that sit well together, formality not too far apart and a season in common. */
export function goesWith(a: Garment, b: Garment): boolean {
  const ca = a.colors[0];
  const cb = b.colors[0];
  if (ca && cb && colorHarmony(ca, cb) < 0.6) return false;
  if (Math.abs(a.formality - b.formality) > 2) return false;
  return a.seasons.length === 0 || b.seasons.length === 0 || a.seasons.some((s) => b.seasons.includes(s));
}

/** Denim is the cloth, not a print: plain jeans are plain. */
const print = (g: Garment) => (g.pattern === 'denim' ? 'solid' : g.pattern);

/** Same kind of garment, main colour and print: you'd mostly be buying it again. */
export function isSimilar(a: Garment, b: Garment): boolean {
  return a.category === b.category && !!a.colors[0] && a.colors[0].family === b.colors[0]?.family && print(a) === print(b);
}

/** Today, or the first day ahead in one of its seasons, to dress it in its own weather. */
function dayInSeason(g: Garment, today: ISODate): ISODate {
  for (let d = today, i = 0; i < 12; i++, d = addDays(d, 30)) if (g.seasons.length === 0 || g.seasons.includes(seasonOf(d))) return d;
  return today;
}

/**
 * How often you'd wear it: the wears that garments of its kind (its category, else its slot) got
 * per logged day lately, shared with it too, over a year.
 */
export function wearsPerYear(candidate: Garment, closet: Garment[], logs: WearLog[], today: ISODate): number | null {
  const since = addDays(today, -HISTORY_DAYS);
  const recent = logs.filter((l) => l.date > since && l.date <= today && l.garmentIds.length > 0);
  if (recent.length < PURCHASE_MIN_DAYS) return null;
  const sameCategory = closet.filter((g) => g.category === candidate.category);
  const peers = sameCategory.length > 0 ? sameCategory : closet.filter((g) => slotOf(g.category) === slotOf(candidate.category));
  if (peers.length === 0) return null;
  const ids = new Set(peers.map((g) => g.id));
  const wears = recent.reduce((sum, l) => sum + l.garmentIds.filter((id) => ids.has(id)).length, 0);
  return Math.round((wears / recent.length / (peers.length + 1)) * 365);
}

export function checkPurchase(
  candidate: Garment,
  closet: Garment[],
  logs: WearLog[],
  today: ISODate,
  opts: { seed?: number; preferredStyles?: StyleArchetype[] } = {},
): PurchaseCheck {
  const owned = closet.filter((g) => g.id !== candidate.id);
  const slot = slotOf(candidate.category);
  const matches = PARTNERS[slot]
    .map((s) => {
      const of = owned.filter((g) => slotOf(g.category) === s);
      return { slot: s, count: of.filter((g) => goesWith(candidate, g)).length, total: of.length };
    })
    .filter((m) => m.total > 0);
  const total = matches.reduce((n, m) => n + m.total, 0);
  const matchShare = total ? matches.reduce((n, m) => n + m.count, 0) / total : 0;

  const similar = owned.filter((g) => isSimilar(candidate, g)).map((g) => g.id);
  const gap = GAP_OF[slot];
  const fillsGap = gap && closetGaps(owned).includes(gap) ? gap : null;

  // Every piece counts as clean for the examples: they show what it goes with, not today's laundry.
  const usable = owned.map((g) => (g.status === 'lent' || g.status === 'tailor' ? g : { ...g, status: 'available' as const, wearsSinceWash: 0 }));
  const example = { ...candidate, status: 'available' as const, wearsSinceWash: 0 };
  const outfits = generateOutfits([...usable, example], { date: dayInSeason(candidate, today), seed: opts.seed, preferredStyles: opts.preferredStyles, include: [candidate.id] }, 3)
    .map((o) => o.garmentIds)
    .filter((ids) => ids.includes(candidate.id) && ids.length > 1);

  const perYear = wearsPerYear(candidate, owned, logs, today);
  const price = candidate.purchase?.price;
  const costPerWear = price === undefined || perYear === null ? undefined : price / Math.max(1, perYear);

  let verdict: PurchaseVerdict = 'think';
  if (similar.length >= 2) verdict = 'skip';
  else if (fillsGap || (matchShare >= 0.5 && similar.length === 0 && outfits.length > 0)) verdict = 'go';

  return { verdict, matches, matchShare, similar, fillsGap, outfits, wearsPerYear: perYear, costPerWear };
}

/** A garment to weigh before buying it, from what you pick: kind, colour and price. */
export function candidateGarment(input: { category: Garment['category']; color: Garment['colors'][number]; price?: number; name?: string; brand?: string; imageUri?: string }, now: string): Garment {
  const def = category(input.category);
  return {
    id: 'candidate',
    name: input.name ?? '',
    category: input.category,
    brand: input.brand,
    colors: [input.color],
    pattern: 'solid',
    seasons: def.defaultSeasons,
    formality: def.defaultFormality,
    styles: [],
    fit: 'true',
    purchase: input.price === undefined ? undefined : { price: input.price, currency: 'EUR' },
    status: 'available',
    wearsSinceWash: 0,
    visibility: 'private',
    imageUri: input.imageUri,
    createdAt: now,
    updatedAt: now,
  };
}
