import { paletteHarmony } from './colors';
import { isWearable, wearsBeforeWash } from './laundry';
import { category, slotOf, SLOT_ORDER } from './taxonomy';
import type { Garment, ISODate, Occasion, PlannedDay, Season, Slot, StyleArchetype, WeatherSnapshot } from './types';

export interface OutfitContext {
  date: ISODate;
  weather?: WeatherSnapshot;
  occasion?: Occasion;
  /** Same seed → same suggestions. "Shuffle" just bumps the seed. */
  seed?: number;
  /** garmentId → last date it was worn. */
  lastWorn?: Map<string, ISODate>;
  preferredStyles?: StyleArchetype[];
  /** Garments that must not be used (already planned, etc). */
  exclude?: Set<string>;
  /** Garments that must appear (e.g. "style this new jacket"). */
  include?: string[];
}

export type OutfitReasonKey = 'harmony' | 'weather' | 'rain' | 'fresh' | 'formality' | 'style';

export interface OutfitReason {
  key: OutfitReasonKey;
  /** 0..1 contribution, already weighted. */
  weight: number;
}

export interface ScoredOutfit {
  garmentIds: string[];
  score: number;
  reasons: OutfitReason[];
}

const OCCASION_FORMALITY: Record<Occasion, number> = {
  everyday: 2,
  work: 3.5,
  date: 3.5,
  party: 3,
  sport: 1,
  travel: 2,
  formal: 4.8,
};

const WEIGHTS = { harmony: 0.3, formality: 0.25, weather: 0.2, fresh: 0.15, style: 0.1 } as const;

/** mulberry32 — tiny deterministic PRNG. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seasonOf(date: ISODate): Season {
  const month = Number(date.slice(5, 7));
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}

/** "Feels like" for clothing purposes: daytime matters more than the night low. */
export function feltTemperature(w: WeatherSnapshot): number {
  return w.tempMin * 0.35 + w.tempMax * 0.65;
}

/** Desired warmth level (0..3) of the overall look for a given temperature. */
export function targetWarmth(temp: number): number {
  if (temp >= 25) return 0;
  if (temp >= 18) return 0.8;
  if (temp >= 11) return 1.7;
  return 2.6;
}

function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

function pick<T>(items: T[], random: () => number): T | undefined {
  if (items.length === 0) return undefined;
  return items[Math.floor(random() * items.length)];
}

interface Pool {
  top: Garment[];
  bottom: Garment[];
  onepiece: Garment[];
  outer: Garment[];
  shoes: Garment[];
  accessory: Garment[];
}

function buildPool(garments: Garment[], ctx: OutfitContext): Pool {
  const season = seasonOf(ctx.date);
  const temp = ctx.weather ? feltTemperature(ctx.weather) : undefined;
  const pool: Pool = { top: [], bottom: [], onepiece: [], outer: [], shoes: [], accessory: [] };
  for (const g of garments) {
    if (!isWearable(g) || ctx.exclude?.has(g.id)) continue;
    const def = category(g.category);
    // Season gate only when we have no weather; real temperature beats the calendar.
    if (temp === undefined && g.seasons.length > 0 && !g.seasons.includes(season)) continue;
    if (temp !== undefined) {
      if (temp < 14 && (g.category === 'shorts' || g.category === 'sandals')) continue;
      if (temp > 24 && (def.warmth >= 2 || g.category === 'boots')) continue;
    }
    if (ctx.occasion === 'sport' && def.defaultFormality > 2 && def.slot !== 'accessory') continue;
    pool[def.slot].push(g);
  }
  return pool;
}

export function scoreOutfit(items: Garment[], ctx: OutfitContext): ScoredOutfit {
  const reasons: OutfitReason[] = [];

  const harmony = paletteHarmony(items.filter((g) => slotOf(g.category) !== 'accessory').map((g) => g.colors[0]!).filter(Boolean));
  reasons.push({ key: 'harmony', weight: harmony * WEIGHTS.harmony });

  const target = OCCASION_FORMALITY[ctx.occasion ?? 'everyday'];
  const formalities = items.map((g) => g.formality);
  const avg = formalities.reduce((a, b) => a + b, 0) / formalities.length;
  const spread = Math.max(...formalities) - Math.min(...formalities);
  const formality = Math.max(0, 1 - Math.abs(avg - target) / 4 - (spread > 2 ? 0.25 : 0));
  reasons.push({ key: 'formality', weight: formality * WEIGHTS.formality });

  let weather = 0.7;
  if (ctx.weather) {
    const temp = feltTemperature(ctx.weather);
    const clothes = items.filter((g) => ['top', 'onepiece', 'outer'].includes(slotOf(g.category)));
    const warmth = clothes.reduce((sum, g) => sum + category(g.category).warmth, 0) / Math.max(1, clothes.length) + (clothes.some((g) => slotOf(g.category) === 'outer') ? 0.6 : 0);
    weather = Math.max(0, 1 - Math.abs(warmth - targetWarmth(temp)) / 2.5);
    if (ctx.weather.precipitation >= 50) {
      const shoes = items.find((g) => slotOf(g.category) === 'shoes');
      const rainProof = shoes && (shoes.category === 'boots' || shoes.category === 'sneakers');
      const suede = shoes?.category === 'sandals';
      weather = weather * 0.8 + (rainProof ? 0.2 : 0) - (suede ? 0.3 : 0);
      reasons.push({ key: 'rain', weight: rainProof ? 0.05 : 0 });
    }
  }
  reasons.push({ key: 'weather', weight: weather * WEIGHTS.weather });

  let fresh = 1;
  if (ctx.lastWorn) {
    const values = items.map((g) => {
      const last = ctx.lastWorn!.get(g.id);
      if (!last) return 1;
      const days = daysBetween(last, ctx.date);
      // Shoes and outerwear get repeated constantly; don't punish them as hard.
      const tolerance = ['shoes', 'outer', 'accessory'].includes(slotOf(g.category)) ? 2 : 7;
      return Math.min(1, Math.max(0, days) / tolerance);
    });
    fresh = values.reduce((a, b) => a + b, 0) / values.length;
  }
  reasons.push({ key: 'fresh', weight: fresh * WEIGHTS.fresh });

  let style = 0.5;
  if (ctx.preferredStyles && ctx.preferredStyles.length > 0) {
    const prefs = new Set(ctx.preferredStyles);
    style = items.filter((g) => g.styles.some((s) => prefs.has(s))).length / items.length;
  }
  reasons.push({ key: 'style', weight: style * WEIGHTS.style });

  const score = reasons.reduce((a, r) => a + r.weight, 0);
  reasons.sort((a, b) => b.weight - a.weight);
  return { garmentIds: sortBySlot(items).map((g) => g.id), score, reasons };
}

function sortBySlot(items: Garment[]): Garment[] {
  return [...items].sort((a, b) => SLOT_ORDER.indexOf(slotOf(a.category)) - SLOT_ORDER.indexOf(slotOf(b.category)));
}

/**
 * What the closet lacks for any complete look (a top and a bottom, or a one-piece), counting every
 * garment it has, clean or not. Empty when those pieces exist and are only unavailable right now
 * (laundry, lent, out of season), which is a different message.
 */
export function missingForOutfit(garments: Pick<Garment, 'category'>[]): ('top' | 'bottom')[] {
  const slots = new Set(garments.map((g) => slotOf(g.category)));
  if (slots.has('onepiece')) return [];
  return (['top', 'bottom'] as const).filter((slot) => !slots.has(slot));
}

/**
 * Generate up to `count` diverse outfits from wearable garments.
 * Returns an empty array when the closet can't form a complete look (no clean bottoms, etc).
 */
export function generateOutfits(garments: Garment[], ctx: OutfitContext, count = 3): ScoredOutfit[] {
  const random = rng(ctx.seed ?? 1);
  const pool = buildPool(garments, ctx);
  const byId = new Map(garments.map((g) => [g.id, g]));
  const forced = (ctx.include ?? []).map((id) => byId.get(id)).filter((g): g is Garment => !!g);
  const forcedSlot = new Map<Slot, Garment>(forced.map((g) => [slotOf(g.category), g]));

  const temp = ctx.weather ? feltTemperature(ctx.weather) : undefined;
  const wantsOuter = temp !== undefined ? temp < 17 : seasonOf(ctx.date) === 'winter' || seasonOf(ctx.date) === 'autumn';

  const seen = new Set<string>();
  const candidates: ScoredOutfit[] = [];
  const attempts = 260;
  for (let i = 0; i < attempts; i++) {
    const items: Garment[] = [];
    const useOnepiece = !forcedSlot.has('top') && !forcedSlot.has('bottom') && pool.onepiece.length > 0 && (forcedSlot.has('onepiece') || random() < 0.25);
    if (useOnepiece) {
      const dress = forcedSlot.get('onepiece') ?? pick(pool.onepiece, random);
      if (!dress) continue;
      items.push(dress);
    } else {
      const top = forcedSlot.get('top') ?? pick(pool.top, random);
      const bottom = forcedSlot.get('bottom') ?? pick(pool.bottom, random);
      if (!top || !bottom) continue;
      items.push(top, bottom);
    }
    const shoes = forcedSlot.get('shoes') ?? pick(pool.shoes, random);
    if (shoes) items.push(shoes);
    const outer = forcedSlot.get('outer') ?? (wantsOuter && random() < 0.85 ? pick(pool.outer, random) : undefined);
    if (outer) items.push(outer);
    const accessory = forcedSlot.get('accessory') ?? (random() < 0.2 ? pick(pool.accessory, random) : undefined);
    if (accessory) items.push(accessory);

    const key = items.map((g) => g.id).sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    const scored = scoreOutfit(items, ctx);
    // Small seeded jitter so "shuffle" explores near-equal options.
    scored.score += random() * 0.03;
    candidates.push(scored);
  }

  candidates.sort((a, b) => b.score - a.score);

  // Diversity: avoid suggesting two looks built on the same main piece. A forced piece is in all of
  // them, so then it's whatever goes with it that has to change: its top, else its bottom.
  const forcedIds = new Set(forced.map((g) => g.id));
  const result: ScoredOutfit[] = [];
  const usedMain = new Set<string>();
  for (const c of candidates) {
    const free = c.garmentIds.map((id) => byId.get(id)).filter((g): g is Garment => !!g && !forcedIds.has(g.id));
    const main = (free.find((g) => ['top', 'onepiece'].includes(slotOf(g.category))) ?? free.find((g) => slotOf(g.category) === 'bottom'))?.id;
    if (main && usedMain.has(main) && candidates.length > count * 3) continue;
    if (main) usedMain.add(main);
    result.push(c);
    if (result.length >= count) break;
  }
  return result;
}

export interface PlanDayInput {
  date: ISODate;
  weather?: WeatherSnapshot;
  occasion?: Occasion;
}

/**
 * Plan a week. Simulates the laundry: a t-shirt worn on Monday is in the basket for the rest of
 * the week; jeans can come back after a rest day until they hit their wash threshold.
 */
export function planWeek(garments: Garment[], days: PlanDayInput[], base: Omit<OutfitContext, 'date' | 'weather' | 'occasion'> = {}): PlannedDay[] {
  const virtualWears = new Map(garments.map((g) => [g.id, g.wearsSinceWash]));
  const lastUsed = new Map<string, ISODate>(base.lastWorn ?? []);
  const plan: PlannedDay[] = [];

  days.forEach((day, index) => {
    const exclude = new Set(base.exclude ?? []);
    for (const g of garments) {
      const wears = virtualWears.get(g.id) ?? 0;
      if (wears >= wearsBeforeWash(g)) exclude.add(g.id);
      const last = lastUsed.get(g.id);
      const slot = slotOf(g.category);
      // Give main pieces a rest day between wears within the plan.
      if (last && ['top', 'bottom', 'onepiece'].includes(slot) && daysBetween(last, day.date) < 2) exclude.add(g.id);
    }
    const [best] = generateOutfits(garments, { ...base, ...day, exclude, lastWorn: lastUsed, seed: (base.seed ?? 7) + index * 101 }, 1);
    if (!best) {
      plan.push({ date: day.date, garmentIds: [], occasion: day.occasion });
      return;
    }
    for (const id of best.garmentIds) {
      virtualWears.set(id, (virtualWears.get(id) ?? 0) + 1);
      lastUsed.set(id, day.date);
    }
    plan.push({ date: day.date, garmentIds: best.garmentIds, occasion: day.occasion });
  });
  return plan;
}

/**
 * The outfit for one day: the garments fixed for it (the planned day, or what a reminder already
 * announced) while they're all in the closet and clean; otherwise a fresh suggestion.
 */
export function outfitForDay(garments: Garment[], ctx: OutfitContext, fixed?: string[]): ScoredOutfit | undefined {
  if (fixed?.length) {
    const byId = new Map(garments.map((g) => [g.id, g]));
    const items = fixed.map((id) => byId.get(id));
    if (items.every((g): g is Garment => !!g && isWearable(g))) return scoreOutfit(items as Garment[], ctx);
  }
  return generateOutfits(garments, ctx, 1)[0];
}
