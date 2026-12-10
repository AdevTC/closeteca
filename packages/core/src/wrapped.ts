import { addDays } from './demo';
import { costPerWear } from './stats';
import { computeStyleDNA } from './style';
import { slotOf } from './taxonomy';
import type { ColorFamily, Garment, ISODate, StyleArchetype, WearLog } from './types';

/** Fewer days logged than this and there's no year to tell. */
export const WRAPPED_MIN_DAYS = 7;

/** A garment bought more than this long before the year ended had its chance to be worn. */
const SETTLING_DAYS = 60;

export interface GarmentWears {
  garmentId: string;
  wears: number;
}

/** A year in the closet, from what was logged as worn. Garment ids are all still in the closet. */
export interface Wrapped {
  year: number;
  /** The last day counted: today for the year in progress, 31 December otherwise. */
  through: ISODate;
  /** Days with an outfit logged. */
  daysLogged: number;
  /** Garments put on, counting each garment once per day. */
  wears: number;
  /** Different garments worn at least once. */
  worn: number;
  /** Garments in the closet that year: bought by `through` and still in it. */
  closetSize: number;
  /** Share of that closet worn at least once. */
  closetShare: number;
  /** The three most worn clothes (shoes and accessories go every day), most first. */
  topWorn: GarmentWears[];
  /** The best value: lowest price per wear among garments worn three times or more. */
  bestValue: (GarmentWears & { costPerWear: number }) | null;
  /** The colour worn the most, by wears (clothes only, not shoes or accessories). */
  colour: { family: ColorFamily; share: number } | null;
  longestStreak: { days: number; from: ISODate; to: ISODate } | null;
  /** Days logged in each month, January first. */
  perMonth: number[];
  /** The month (1–12) with the most days logged; the earliest when two tie. */
  busiestMonth: { month: number; days: number } | null;
  /** The exact outfit worn the most, when one was worn at least twice. */
  favouriteOutfit: { garmentIds: string[]; times: number } | null;
  /** The style of what was worn, weighted by wears. */
  style: StyleArchetype;
  /** Garments added that year, and what they cost. */
  added: { count: number; spent: number };
  /** Garments that had their chance and weren't worn at all, most expensive first. */
  forgotten: string[];
}

/** The year to look back on: last year during January, this year (so far) the rest of the time. */
export function wrappedYear(today: ISODate): number {
  const year = Number(today.slice(0, 4));
  return today.slice(5, 7) === '01' ? year - 1 : year;
}

const isClothing = (g: Garment) => !['shoes', 'accessory'].includes(slotOf(g.category));

const dayOf = (g: Garment) => g.purchase?.date ?? g.createdAt.slice(0, 10);

function longestRun(dates: ISODate[]): Wrapped['longestStreak'] {
  let best: Wrapped['longestStreak'] = null;
  let from = '';
  let length = 0;
  let previous = '';
  for (const date of dates) {
    if (previous && addDays(previous, 1) === date) length++;
    else [from, length] = [date, 1];
    if (!best || length > best.days) best = { days: length, from, to: date };
    previous = date;
  }
  return best;
}

/**
 * The year in clothes, or null when too few days were logged to say anything. Counts only what
 * the log says was worn between 1 January and `today` (or the end of that year).
 */
export function closetWrapped(garments: Garment[], logs: WearLog[], year: number, today: ISODate): Wrapped | null {
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;
  const through = today < end ? today : end;
  const byId = new Map(garments.map((g) => [g.id, g]));
  // One log per day; a day logged twice keeps its last version.
  const days = new Map<ISODate, string[]>();
  for (const log of logs) if (log.date >= start && log.date <= through) days.set(log.date, log.garmentIds);
  if (days.size < WRAPPED_MIN_DAYS) return null;
  const dates = [...days.keys()].sort();

  const count = new Map<string, number>();
  // Each outfit as it was first logged, so it keeps the order the person put it in.
  const outfits = new Map<string, { garmentIds: string[]; times: number }>();
  const perMonth: number[] = Array.from({ length: 12 }, () => 0);
  let wears = 0;
  for (const date of dates) {
    const ids = [...new Set(days.get(date)!)].filter((id) => byId.has(id));
    for (const id of ids) count.set(id, (count.get(id) ?? 0) + 1);
    wears += ids.length;
    if (ids.length > 1) {
      const key = [...ids].sort().join('|');
      const seen = outfits.get(key);
      if (seen) seen.times++;
      else outfits.set(key, { garmentIds: ids, times: 1 });
    }
    perMonth[Number(date.slice(5, 7)) - 1]!++;
  }

  const ranked = [...count.entries()].map(([garmentId, n]) => ({ garmentId, wears: n })).sort((a, b) => b.wears - a.wears || a.garmentId.localeCompare(b.garmentId));

  let bestValue: Wrapped['bestValue'] = null;
  for (const r of ranked) {
    if (r.wears < 3) continue;
    const cpw = costPerWear(byId.get(r.garmentId)!, r.wears);
    if (cpw !== undefined && (!bestValue || cpw < bestValue.costPerWear)) bestValue = { ...r, costPerWear: cpw };
  }

  const colours = new Map<ColorFamily, number>();
  let clothes = 0;
  for (const r of ranked) {
    const g = byId.get(r.garmentId)!;
    const family = g.colors[0]?.family;
    if (!family || !isClothing(g)) continue;
    colours.set(family, (colours.get(family) ?? 0) + r.wears);
    clothes += r.wears;
  }
  const [topColour] = [...colours.entries()].sort((a, b) => b[1] - a[1]);

  let busiestMonth: Wrapped['busiestMonth'] = null;
  perMonth.forEach((n, i) => {
    if (n > 0 && (!busiestMonth || n > busiestMonth.days)) busiestMonth = { month: i + 1, days: n };
  });

  let favouriteOutfit: Wrapped['favouriteOutfit'] = null;
  for (const [, outfit] of [...outfits.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (outfit.times >= 2 && (!favouriteOutfit || outfit.times > favouriteOutfit.times)) favouriteOutfit = outfit;
  }

  // The closet that year: everything already in it before the year was over.
  const owned = garments.filter((g) => dayOf(g) <= through);
  const settled = addDays(through, -SETTLING_DAYS);
  const forgotten = owned
    .filter((g) => !count.has(g.id) && dayOf(g) <= settled && g.status !== 'lent' && g.status !== 'stored')
    .sort((a, b) => (b.purchase?.price ?? 0) - (a.purchase?.price ?? 0) || a.name.localeCompare(b.name))
    .map((g) => g.id);
  const added = garments.filter((g) => dayOf(g) >= start && dayOf(g) <= through);

  const wornGarments = ranked.flatMap((r) => Array.from({ length: r.wears }, () => byId.get(r.garmentId)!));
  return {
    year,
    through,
    daysLogged: dates.length,
    wears,
    worn: count.size,
    closetSize: owned.length,
    closetShare: owned.length ? Math.min(1, count.size / owned.length) : 0,
    topWorn: ranked.filter((r) => isClothing(byId.get(r.garmentId)!)).slice(0, 3),
    bestValue,
    colour: topColour ? { family: topColour[0], share: topColour[1] / clothes } : null,
    longestStreak: longestRun(dates),
    perMonth,
    busiestMonth,
    favouriteOutfit,
    style: computeStyleDNA(wornGarments.length ? wornGarments : garments).primary,
    added: { count: added.length, spent: added.reduce((sum, g) => sum + (g.purchase?.price ?? 0), 0) },
    forgotten,
  };
}
