import { slotOf } from './taxonomy';
import type { CategoryId, ColorFamily, Garment, ISODate, WearLog } from './types';

export interface WearIndex {
  count: Map<string, number>;
  last: Map<string, ISODate>;
}

/** One pass over the log → wear counts and last-worn dates per garment. */
export function indexWears(logs: WearLog[]): WearIndex {
  const count = new Map<string, number>();
  const last = new Map<string, ISODate>();
  for (const log of logs) {
    for (const id of log.garmentIds) {
      count.set(id, (count.get(id) ?? 0) + 1);
      const prev = last.get(id);
      if (!prev || prev < log.date) last.set(id, log.date);
    }
  }
  return { count, last };
}

/** Price divided by wears; undefined if no price. Unworn items return the full price. */
export function costPerWear(g: Garment, wears: number): number | undefined {
  const price = g.purchase?.price;
  if (price === undefined) return undefined;
  return price / Math.max(1, wears);
}

export function wardrobeValue(garments: Garment[]): number {
  return garments.reduce((sum, g) => sum + (g.purchase?.price ?? 0), 0);
}

export function daysSince(date: ISODate | undefined, today: ISODate): number | undefined {
  if (!date) return undefined;
  return Math.floor((Date.parse(today) - Date.parse(date)) / 86_400_000);
}

/**
 * Garments not worn for `days` (or never worn and older than `days`).
 * These are candidates for "wear it again" nudges and the "sell it?" flow.
 */
export function forgotten(garments: Garment[], index: WearIndex, today: ISODate, days = 60): Garment[] {
  return garments
    .filter((g) => {
      if (g.status === 'stored' || g.status === 'lent') return false;
      const last = index.last.get(g.id);
      const reference = last ?? g.purchase?.date ?? g.createdAt.slice(0, 10);
      return (daysSince(reference, today) ?? 0) >= days;
    })
    .sort((a, b) => (index.last.get(a.id) ?? '').localeCompare(index.last.get(b.id) ?? ''));
}

export function mostWorn(garments: Garment[], index: WearIndex, limit = 5): Array<{ garment: Garment; wears: number }> {
  return garments
    .map((garment) => ({ garment, wears: index.count.get(garment.id) ?? 0 }))
    .filter((x) => x.wears > 0)
    .sort((a, b) => b.wears - a.wears)
    .slice(0, limit);
}

export function colorDistribution(garments: Garment[]): Array<{ family: ColorFamily; count: number; share: number }> {
  const counts = new Map<ColorFamily, number>();
  for (const g of garments) {
    const family = g.colors[0]?.family;
    if (family) counts.set(family, (counts.get(family) ?? 0) + 1);
  }
  const total = garments.length || 1;
  return [...counts.entries()]
    .map(([family, count]) => ({ family, count, share: count / total }))
    .sort((a, b) => b.count - a.count);
}

export function categoryCounts(garments: Garment[]): Array<{ category: CategoryId; count: number }> {
  const counts = new Map<CategoryId, number>();
  for (const g of garments) counts.set(g.category, (counts.get(g.category) ?? 0) + 1);
  return [...counts.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count);
}

/** Share of the closet worn at least once in the last `days`. */
export function utilisation(garments: Garment[], index: WearIndex, today: ISODate, days = 30): number {
  if (garments.length === 0) return 0;
  const used = garments.filter((g) => {
    const d = daysSince(index.last.get(g.id), today);
    return d !== undefined && d <= days;
  }).length;
  return used / garments.length;
}

/** Consecutive days (ending today or yesterday) with at least one logged outfit. */
export function wearStreak(logs: WearLog[], today: ISODate): number {
  const dates = new Set(logs.map((l) => l.date));
  let streak = 0;
  const cursor = new Date(`${today}T12:00:00Z`);
  if (!dates.has(today)) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (dates.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

/** Garments that can't form a look on their own because their counterpart is missing. */
export function closetGaps(garments: Garment[]): Array<'tops' | 'bottoms' | 'shoes' | 'outerwear'> {
  const slots = new Set(garments.map((g) => slotOf(g.category)));
  const gaps: Array<'tops' | 'bottoms' | 'shoes' | 'outerwear'> = [];
  if (!slots.has('top') && !slots.has('onepiece')) gaps.push('tops');
  if (!slots.has('bottom') && !slots.has('onepiece')) gaps.push('bottoms');
  if (!slots.has('shoes')) gaps.push('shoes');
  if (!slots.has('outer')) gaps.push('outerwear');
  return gaps;
}
