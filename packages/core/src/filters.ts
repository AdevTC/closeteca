import { costPerWear, type WearIndex } from './stats';
import { slotOf } from './taxonomy';
import { sizeIndex } from './sizes';
import type { CategoryId, ColorFamily, Garment, GarmentStatus, Season, Slot } from './types';

export type SortKey = 'recent' | 'oldest' | 'priceDesc' | 'priceAsc' | 'mostWorn' | 'leastWorn' | 'costPerWear' | 'size';

export interface GarmentFilter {
  query?: string;
  slots?: Slot[];
  categories?: CategoryId[];
  colors?: ColorFamily[];
  statuses?: GarmentStatus[];
  seasons?: Season[];
  sizes?: string[];
  brands?: string[];
  priceMin?: number;
  priceMax?: number;
  /** Bought or added before this many months ago. */
  olderThanMonths?: number;
  /** Bought or added within the last N months. */
  newerThanMonths?: number;
  favoritesOnly?: boolean;
}

function normalise(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

function acquiredAt(g: Garment): string {
  return g.purchase?.date ?? g.createdAt.slice(0, 10);
}

function monthsAgo(months: number, today: Date): string {
  const d = new Date(today);
  d.setMonth(d.getMonth() - months);
  return d.toISOString().slice(0, 10);
}

export function filterGarments(garments: Garment[], f: GarmentFilter, today = new Date()): Garment[] {
  const q = f.query ? normalise(f.query.trim()) : '';
  return garments.filter((g) => {
    if (q) {
      const haystack = normalise([g.name, g.brand, g.material, g.notes, g.purchase?.store].filter(Boolean).join(' '));
      if (!haystack.includes(q)) return false;
    }
    if (f.slots?.length && !f.slots.includes(slotOf(g.category))) return false;
    if (f.categories?.length && !f.categories.includes(g.category)) return false;
    if (f.colors?.length && !g.colors.some((c) => f.colors!.includes(c.family))) return false;
    if (f.statuses?.length && !f.statuses.includes(g.status)) return false;
    if (f.seasons?.length && !g.seasons.some((s) => f.seasons!.includes(s))) return false;
    if (f.sizes?.length && !(g.size && f.sizes.includes(g.size.value.toUpperCase()))) return false;
    if (f.brands?.length && !(g.brand && f.brands.includes(g.brand))) return false;
    const price = g.purchase?.price;
    if (f.priceMin !== undefined && (price === undefined || price < f.priceMin)) return false;
    if (f.priceMax !== undefined && (price === undefined || price > f.priceMax)) return false;
    if (f.olderThanMonths !== undefined && acquiredAt(g) > monthsAgo(f.olderThanMonths, today)) return false;
    if (f.newerThanMonths !== undefined && acquiredAt(g) < monthsAgo(f.newerThanMonths, today)) return false;
    if (f.favoritesOnly && !g.favorite) return false;
    return true;
  });
}

export function sortGarments(garments: Garment[], key: SortKey, wears?: WearIndex): Garment[] {
  const count = (g: Garment) => wears?.count.get(g.id) ?? 0;
  const list = [...garments];
  switch (key) {
    case 'recent':
      return list.sort((a, b) => acquiredAt(b).localeCompare(acquiredAt(a)));
    case 'oldest':
      return list.sort((a, b) => acquiredAt(a).localeCompare(acquiredAt(b)));
    case 'priceDesc':
      return list.sort((a, b) => (b.purchase?.price ?? -1) - (a.purchase?.price ?? -1));
    case 'priceAsc':
      return list.sort((a, b) => (a.purchase?.price ?? Infinity) - (b.purchase?.price ?? Infinity));
    case 'mostWorn':
      return list.sort((a, b) => count(b) - count(a));
    case 'leastWorn':
      return list.sort((a, b) => count(a) - count(b));
    case 'costPerWear':
      return list.sort((a, b) => (costPerWear(a, count(a)) ?? Infinity) - (costPerWear(b, count(b)) ?? Infinity));
    case 'size':
      return list.sort((a, b) => (a.size ? sizeIndex(a.size) ?? 99 : 99) - (b.size ? sizeIndex(b.size) ?? 99 : 99));
  }
}

/** Number of active criteria, for the filter button badge. */
export function activeFilterCount(f: GarmentFilter): number {
  let n = 0;
  if (f.query?.trim()) n++;
  for (const k of ['slots', 'categories', 'colors', 'statuses', 'seasons', 'sizes', 'brands'] as const) if (f[k]?.length) n++;
  if (f.priceMin !== undefined || f.priceMax !== undefined) n++;
  if (f.olderThanMonths !== undefined || f.newerThanMonths !== undefined) n++;
  if (f.favoritesOnly) n++;
  return n;
}

/** Distinct values present in the closet, to build filter chips that never lead to empty results. */
export function facetValues(garments: Garment[]) {
  const sizes = new Set<string>();
  const brands = new Set<string>();
  const colors = new Set<ColorFamily>();
  let maxPrice = 0;
  for (const g of garments) {
    if (g.size) sizes.add(g.size.value.toUpperCase());
    if (g.brand) brands.add(g.brand);
    for (const c of g.colors) colors.add(c.family);
    maxPrice = Math.max(maxPrice, g.purchase?.price ?? 0);
  }
  return { sizes: [...sizes].sort(), brands: [...brands].sort(), colors: [...colors], maxPrice };
}
