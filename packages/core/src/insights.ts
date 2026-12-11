import { addDays } from './demo';
import { exitCandidates } from './resale';
import { costPerWear, indexWears, type WearIndex } from './stats';
import { SLOT_ORDER, slotOf } from './taxonomy';
import type { ColorFamily, Garment, ISODate, Slot, WearLog } from './types';

/** The closet's numbers: what you wear, what you spend and what pays off. */

export type StatsPeriod = 'month' | 'quarter' | 'year' | 'all';
export const STATS_PERIODS: readonly StatsPeriod[] = ['month', 'quarter', 'year', 'all'];
const PERIOD_DAYS: Record<Exclude<StatsPeriod, 'all'>, number> = { month: 30, quarter: 90, year: 365 };

/** First day of a period that ends today; undefined for all time. */
export function periodStart(period: StatsPeriod, today: ISODate): ISODate | undefined {
  return period === 'all' ? undefined : addDays(today, 1 - PERIOD_DAYS[period]);
}

/** Share of the wears the "core" of the closet covers (the 80/20 rule). */
export const CORE_SHARE = 0.8;
/** Below this many wears the core says more about chance than about habits. */
export const CORE_MIN_WEARS = 20;

export interface WearStats {
  /** Days with something logged. */
  days: number;
  /** Garment-wears: a day with three garments counts three. */
  wears: number;
  owned: number;
  /** Garments of the closet worn at least once. */
  worn: number;
  /** The fewest garments that add up to 80 % of the wears, and their share of the closet. */
  core?: { garments: number; share: number };
  slots: Array<{ slot: Slot; owned: number; worn: number; wears: number }>;
  /** By main colour; the closet's order (most owned first). */
  colours: Array<{ family: ColorFamily; owned: number; wears: number }>;
  /** The brands worn most, with how many of their garments you own. */
  brands: Array<{ brand: string; owned: number; wears: number }>;
}

/**
 * What you wore from `from` (inclusive, or since the start) to today, among the garments still in
 * the closet: the diary keeps days with clothes that have left, but they no longer count here.
 */
export function wearStats(garments: Garment[], logs: WearLog[], today: ISODate, from?: ISODate, brandLimit = 5): WearStats {
  const owned = new Map(garments.map((g) => [g.id, g]));
  const count = new Map<string, number>();
  const days = new Set<ISODate>();
  let wears = 0;
  for (const log of logs) {
    if (log.date > today || (from && log.date < from)) continue;
    let any = false;
    for (const id of new Set(log.garmentIds)) {
      if (!owned.has(id)) continue;
      count.set(id, (count.get(id) ?? 0) + 1);
      wears++;
      any = true;
    }
    if (any) days.add(log.date);
  }

  let core: WearStats['core'];
  if (wears >= CORE_MIN_WEARS) {
    const sorted = [...count.values()].sort((a, b) => b - a);
    let sum = 0;
    let n = 0;
    while (n < sorted.length && sum < wears * CORE_SHARE) sum += sorted[n++] ?? 0;
    core = { garments: n, share: n / garments.length };
  }

  const slots = new Map<Slot, { slot: Slot; owned: number; worn: number; wears: number }>();
  const colours = new Map<ColorFamily, { family: ColorFamily; owned: number; wears: number }>();
  const brands = new Map<string, { brand: string; owned: number; wears: number }>();
  for (const g of garments) {
    const n = count.get(g.id) ?? 0;
    const slot = slotOf(g.category);
    const s = slots.get(slot) ?? { slot, owned: 0, worn: 0, wears: 0 };
    s.owned++;
    if (n > 0) s.worn++;
    s.wears += n;
    slots.set(slot, s);

    const family = g.colors[0]?.family;
    if (family) {
      const c = colours.get(family) ?? { family, owned: 0, wears: 0 };
      c.owned++;
      c.wears += n;
      colours.set(family, c);
    }

    const brand = g.brand?.trim();
    if (brand) {
      // "Zara" and "ZARA" are one brand; the first spelling met is the one shown.
      const key = brand.toLocaleLowerCase();
      const b = brands.get(key) ?? { brand, owned: 0, wears: 0 };
      b.owned++;
      b.wears += n;
      brands.set(key, b);
    }
  }

  return {
    days: days.size,
    wears,
    owned: garments.length,
    worn: count.size,
    core,
    slots: SLOT_ORDER.map((slot) => slots.get(slot)).filter((s): s is NonNullable<typeof s> => !!s),
    colours: [...colours.values()].sort((a, b) => b.owned - a.owned || b.wears - a.wears || a.family.localeCompare(b.family)),
    brands: [...brands.values()]
      .filter((b) => b.wears > 0)
      .sort((a, b) => b.wears - a.wears || a.brand.localeCompare(b.brand))
      .slice(0, brandLimit),
  };
}

/** A garment and what each wear has cost so far. */
export interface WearValue {
  garment: Garment;
  wears: number;
  costPerWear: number;
}

export interface MoneyStats {
  /** The currency most prices are in; prices in any other one are left out of the sums. */
  currency: string;
  /** The last twelve calendar months, oldest first, this one last. */
  months: Array<{ month: string; spent: number; bought: number }>;
  spent: number;
  bought: number;
  /** What the clothes sold in those months brought back. */
  recovered: number;
  /** The best cost per wear among garments worn a few times. */
  best: WearValue[];
  /** The worst, leaving out what arrived this month (it has not had its chance yet). */
  worst: WearValue[];
  /** What the clean-out review would ask about, and what it cost. */
  idle: { garments: Garment[]; value: number };
}

/** Wears before a cost per wear says something about a garment. */
export const VALUE_MIN_WEARS = 3;
/** Days a new garment gets before it can be one that "costs too much per wear". */
export const VALUE_GRACE_DAYS = 30;

const round2 = (n: number) => Math.round(n * 100) / 100;
const acquired = (g: Garment) => g.purchase?.date ?? g.createdAt.slice(0, 10);

/** The currency most priced garments use, EUR when none says. */
export function mainCurrency(garments: Garment[]): string {
  const counts = new Map<string, number>();
  for (const g of garments) {
    if (g.purchase?.price === undefined) continue;
    const c = g.purchase.currency ?? 'EUR';
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? 'EUR';
}

/**
 * Money in and out of the closet. Spending counts what has since left too (it was bought all the
 * same); cost per wear and the idle clothes only look at what is still in the closet.
 */
export function moneyStats(garments: Garment[], retired: Garment[], logs: WearLog[], today: ISODate, limit = 3, index: WearIndex = indexWears(logs)): MoneyStats {
  const everything = [...garments, ...retired];
  const currency = mainCurrency(everything);
  const price = (g: Garment) => (g.purchase?.price !== undefined && (g.purchase.currency ?? 'EUR') === currency ? g.purchase.price : undefined);

  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 - (11 - i), 1));
    return { month: d.toISOString().slice(0, 7), spent: 0, bought: 0 };
  });
  const byMonth = new Map(months.map((m) => [m.month, m]));
  for (const g of everything) {
    const p = price(g);
    const date = g.purchase?.date;
    const m = date && date <= today ? byMonth.get(date.slice(0, 7)) : undefined;
    if (p === undefined || !m) continue;
    m.spent = round2(m.spent + p);
    m.bought++;
  }
  const first = `${months[0]?.month}-01`;
  let recovered = 0;
  for (const g of retired) {
    const r = g.retired;
    if (r?.reason !== 'sold' || r.price === undefined || r.date < first || r.date > today) continue;
    if ((g.purchase?.currency ?? 'EUR') === currency) recovered = round2(recovered + r.price);
  }

  const values: WearValue[] = garments.flatMap((garment) => {
    const p = price(garment);
    if (p === undefined) return [];
    const wears = index.count.get(garment.id) ?? 0;
    return [{ garment, wears, costPerWear: costPerWear(garment, wears) ?? p }];
  });
  const best = values
    .filter((v) => v.wears >= VALUE_MIN_WEARS)
    .sort((a, b) => a.costPerWear - b.costPerWear || b.wears - a.wears || a.garment.name.localeCompare(b.garment.name))
    .slice(0, limit);
  const shown = new Set(best.map((v) => v.garment.id));
  const settled = addDays(today, -VALUE_GRACE_DAYS);
  const worst = values
    .filter((v) => !shown.has(v.garment.id) && acquired(v.garment) <= settled && v.costPerWear > 0)
    .sort((a, b) => b.costPerWear - a.costPerWear || a.wears - b.wears || a.garment.name.localeCompare(b.garment.name))
    .slice(0, limit);

  const idle = exitCandidates(garments, index, today);
  return {
    currency,
    months,
    spent: round2(months.reduce((s, m) => s + m.spent, 0)),
    bought: months.reduce((s, m) => s + m.bought, 0),
    recovered,
    best,
    worst,
    idle: { garments: idle, value: round2(idle.reduce((s, g) => s + (price(g) ?? 0), 0)) },
  };
}
