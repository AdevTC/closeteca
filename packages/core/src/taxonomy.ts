import type { CategoryId, Formality, Season, Slot, SizeSystem } from './types';

export interface CategoryDef {
  id: CategoryId;
  slot: Slot;
  /** How many wears before it goes to the basket on its own. */
  wearsBeforeWash: number;
  /** 0 = very light (summer), 3 = very warm (winter coat). */
  warmth: 0 | 1 | 2 | 3;
  defaultFormality: Formality;
  defaultSeasons: Season[];
  defaultSizeSystem: SizeSystem;
  /** Whether it usually needs ironing after washing. */
  ironing: boolean;
}

const ALL: Season[] = ['spring', 'summer', 'autumn', 'winter'];

export const CATEGORIES: readonly CategoryDef[] = [
  { id: 'tshirt', slot: 'top', wearsBeforeWash: 1, warmth: 0, defaultFormality: 1, defaultSeasons: ALL, defaultSizeSystem: 'letter', ironing: false },
  { id: 'polo', slot: 'top', wearsBeforeWash: 1, warmth: 0, defaultFormality: 3, defaultSeasons: ['spring', 'summer', 'autumn'], defaultSizeSystem: 'letter', ironing: false },
  { id: 'shirt', slot: 'top', wearsBeforeWash: 1, warmth: 1, defaultFormality: 4, defaultSeasons: ALL, defaultSizeSystem: 'letter', ironing: true },
  { id: 'sweater', slot: 'top', wearsBeforeWash: 4, warmth: 2, defaultFormality: 3, defaultSeasons: ['autumn', 'winter'], defaultSizeSystem: 'letter', ironing: false },
  { id: 'hoodie', slot: 'top', wearsBeforeWash: 3, warmth: 2, defaultFormality: 1, defaultSeasons: ['spring', 'autumn', 'winter'], defaultSizeSystem: 'letter', ironing: false },
  { id: 'jacket', slot: 'outer', wearsBeforeWash: 10, warmth: 2, defaultFormality: 3, defaultSeasons: ['spring', 'autumn'], defaultSizeSystem: 'letter', ironing: false },
  { id: 'coat', slot: 'outer', wearsBeforeWash: 20, warmth: 3, defaultFormality: 4, defaultSeasons: ['autumn', 'winter'], defaultSizeSystem: 'letter', ironing: false },
  { id: 'jeans', slot: 'bottom', wearsBeforeWash: 4, warmth: 1, defaultFormality: 2, defaultSeasons: ALL, defaultSizeSystem: 'waist', ironing: false },
  { id: 'trousers', slot: 'bottom', wearsBeforeWash: 3, warmth: 1, defaultFormality: 4, defaultSeasons: ALL, defaultSizeSystem: 'eu', ironing: true },
  { id: 'shorts', slot: 'bottom', wearsBeforeWash: 2, warmth: 0, defaultFormality: 1, defaultSeasons: ['summer'], defaultSizeSystem: 'letter', ironing: false },
  { id: 'skirt', slot: 'bottom', wearsBeforeWash: 2, warmth: 0, defaultFormality: 3, defaultSeasons: ['spring', 'summer', 'autumn'], defaultSizeSystem: 'eu', ironing: true },
  { id: 'dress', slot: 'onepiece', wearsBeforeWash: 1, warmth: 0, defaultFormality: 4, defaultSeasons: ['spring', 'summer'], defaultSizeSystem: 'eu', ironing: true },
  { id: 'sneakers', slot: 'shoes', wearsBeforeWash: 30, warmth: 1, defaultFormality: 1, defaultSeasons: ALL, defaultSizeSystem: 'shoe_eu', ironing: false },
  { id: 'boots', slot: 'shoes', wearsBeforeWash: 40, warmth: 2, defaultFormality: 3, defaultSeasons: ['autumn', 'winter'], defaultSizeSystem: 'shoe_eu', ironing: false },
  { id: 'dress_shoes', slot: 'shoes', wearsBeforeWash: 40, warmth: 1, defaultFormality: 5, defaultSeasons: ALL, defaultSizeSystem: 'shoe_eu', ironing: false },
  { id: 'sandals', slot: 'shoes', wearsBeforeWash: 30, warmth: 0, defaultFormality: 1, defaultSeasons: ['summer'], defaultSizeSystem: 'shoe_eu', ironing: false },
  { id: 'cap', slot: 'accessory', wearsBeforeWash: 15, warmth: 0, defaultFormality: 1, defaultSeasons: ALL, defaultSizeSystem: 'one', ironing: false },
  { id: 'bag', slot: 'accessory', wearsBeforeWash: 60, warmth: 0, defaultFormality: 3, defaultSeasons: ALL, defaultSizeSystem: 'one', ironing: false },
  { id: 'accessory', slot: 'accessory', wearsBeforeWash: 30, warmth: 0, defaultFormality: 3, defaultSeasons: ALL, defaultSizeSystem: 'one', ironing: false },
] as const;

const BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));

export function category(id: CategoryId): CategoryDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unknown category: ${id}`);
  return def;
}

export function slotOf(id: CategoryId): Slot {
  return category(id).slot;
}

/** Display order of slots in the closet and in outfit flat-lays. */
export const SLOT_ORDER: readonly Slot[] = ['outer', 'top', 'onepiece', 'bottom', 'shoes', 'accessory'];

export function categoriesBySlot(slot: Slot): CategoryDef[] {
  return CATEGORIES.filter((c) => c.slot === slot);
}
