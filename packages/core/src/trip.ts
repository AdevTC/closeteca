import { addDays } from './demo';
import { wearsBeforeWash } from './laundry';
import { generateOutfits, type OutfitContext, type ScoredOutfit } from './outfits';
import { SLOT_ORDER, slotOf } from './taxonomy';
import type { Garment, GarmentStatus, ISODate, Occasion, PlannedDay, Slot, WeatherCondition, WeatherSnapshot } from './types';
import type { Place, TripWeatherDay } from './weather';

/** Longest trip the suitcase plans for: past two weeks it is a move, not a trip. */
export const TRIP_MAX_DAYS = 14;

/** Garments that can't go in the suitcase. The laundry is done by departure, and stored clothes can come out of the box. */
const AWAY: readonly GarmentStatus[] = ['lent', 'tailor'];

/** Tops and dresses packed before a wash at the destination makes more sense than more clothes. */
const MAIN_PIECES_BEFORE_WASH = 7;

/** How much reusing something already in the suitcase is worth against a slightly better look. */
const REUSE_BONUS = 0.12;

export interface TripDay {
  date: ISODate;
  weather?: WeatherSnapshot;
}

export interface PackItem {
  garmentId: string;
  /** Days of the trip it's worn. */
  days: number;
}

export interface TripPlan {
  /** One outfit per day of the trip, in order. Empty garmentIds: nothing could be put together. */
  days: PlannedDay[];
  /** What goes in the suitcase, by slot (outerwear first) and most-worn first within a slot. */
  pack: PackItem[];
  /** Evenings when the clothes in the suitcase need a wash to keep going. */
  washOn: ISODate[];
}

/** A planned trip. It syncs with the account, so every phone signed in sees the same suitcase. */
export interface Trip {
  place: Place;
  startDate: ISODate;
  occasion: Occasion;
  weather: TripWeatherDay[];
  plan: TripPlan;
  /** Garments already in the suitcase. */
  packed: string[];
}

/** The trip's dates, from the first day. */
export function tripDates(startDate: ISODate, days: number): ISODate[] {
  const count = Math.min(Math.max(Math.round(days), 1), TRIP_MAX_DAYS);
  return Array.from({ length: count }, (_, i) => addDays(startDate, i));
}

const isMain = (slot: Slot): slot is 'top' | 'onepiece' => slot === 'top' || slot === 'onepiece';

/** At most how many different pieces of each kind go in the suitcase, per trip length. */
function limits(dayCount: number): Record<Exclude<Slot, 'top' | 'onepiece'>, number> & { main: number } {
  return {
    main: Math.min(dayCount, MAIN_PIECES_BEFORE_WASH),
    bottom: Math.max(1, Math.ceil(dayCount / 3)),
    shoes: dayCount <= 3 ? 1 : 2,
    outer: dayCount <= 4 ? 1 : 2,
    accessory: 1,
  };
}

/**
 * Outfits for every day of a trip with the destination's weather, and the suitcase they come from.
 * Trousers, shoes and coats are worn again and again; tops rotate until there are seven of them,
 * then the suitcase gets a wash. Only if the closet can't dress a day that way does it pack more.
 */
export function packTrip(garments: Garment[], days: TripDay[], base: Omit<OutfitContext, 'date' | 'weather' | 'exclude' | 'lastWorn'> = {}): TripPlan {
  // Everything leaves clean: whatever is in the basket today will be washed by departure.
  const ready = garments.filter((g) => !AWAY.includes(g.status)).map((g) => ({ ...g, status: 'available' as const, wearsSinceWash: 0 }));
  const byId = new Map(ready.map((g) => [g.id, g]));
  const slot = (id: string) => slotOf(byId.get(id)!.category);
  const max = limits(days.length);

  const wears = new Map<string, number>();
  const worn = new Map<string, number>();
  const lastWorn = new Map<string, ISODate>();
  const plan: PlannedDay[] = [];
  const washOn: ISODate[] = [];

  /** caps: 'all' keeps the suitcase small, 'main' only limits tops, 'none' packs whatever works. */
  const choose = (day: TripDay, index: number, caps: 'all' | 'main' | 'none'): ScoredOutfit | undefined => {
    const packed = { main: 0, bottom: 0, shoes: 0, outer: 0, accessory: 0 };
    for (const id of worn.keys()) {
      const s = slot(id);
      packed[isMain(s) ? 'main' : s]++;
    }
    const exclude = new Set<string>();
    for (const g of ready) {
      if ((wears.get(g.id) ?? 0) >= wearsBeforeWash(g)) exclude.add(g.id);
      if (caps === 'none' || worn.has(g.id)) continue;
      const s = slotOf(g.category);
      const key = isMain(s) ? 'main' : s;
      if ((caps === 'all' || key === 'main') && packed[key] >= max[key]) exclude.add(g.id);
    }
    const candidates = generateOutfits(ready, { ...base, ...day, exclude, lastWorn, seed: (base.seed ?? 7) + index * 101 }, 6);
    let best: ScoredOutfit | undefined;
    let bestScore = -Infinity;
    for (const c of candidates) {
      const reused = c.garmentIds.filter((id) => worn.has(id) && !isMain(slot(id))).length;
      const score = c.score + REUSE_BONUS * (reused / c.garmentIds.length);
      if (score > bestScore) [best, bestScore] = [c, score];
    }
    return best;
  };

  days.forEach((day, index) => {
    let outfit = choose(day, index, 'all') ?? choose(day, index, 'main');
    if (!outfit && index > 0 && worn.size > 0) {
      // Out of clean tops in the suitcase: wash it the evening before rather than pack more.
      for (const id of worn.keys()) wears.set(id, 0);
      washOn.push(days[index - 1]!.date);
      outfit = choose(day, index, 'all') ?? choose(day, index, 'main');
    }
    outfit ??= choose(day, index, 'none');
    if (!outfit) {
      plan.push({ date: day.date, garmentIds: [] });
      return;
    }
    for (const id of outfit.garmentIds) {
      wears.set(id, (wears.get(id) ?? 0) + 1);
      worn.set(id, (worn.get(id) ?? 0) + 1);
      // Freshness only rotates tops; trousers and shoes are meant to repeat.
      if (isMain(slot(id))) lastWorn.set(id, day.date);
    }
    plan.push({ date: day.date, garmentIds: outfit.garmentIds });
  });

  const pack = [...worn.entries()]
    .map(([garmentId, count]) => ({ garmentId, days: count }))
    .sort((a, b) => SLOT_ORDER.indexOf(slot(a.garmentId)) - SLOT_ORDER.indexOf(slot(b.garmentId)) || b.days - a.days);
  return { days: plan, pack, washOn };
}

const byDate = (a: PlannedDay, b: PlannedDay) => a.date.localeCompare(b.date);

/** The plan with the trip in it: its days replace what was planned for those dates and stay locked. */
export function withTripDays(plan: PlannedDay[], trip: PlannedDay[], occasion?: Occasion): PlannedDay[] {
  const dates = new Set(trip.map((d) => d.date));
  const days = trip.filter((d) => d.garmentIds.length > 0).map((d) => ({ date: d.date, garmentIds: d.garmentIds, occasion, locked: true }));
  return [...plan.filter((d) => !dates.has(d.date)), ...days].sort(byDate);
}

/** The plan without a trip's locked days, for when the trip is cancelled. */
export function withoutTripDays(plan: PlannedDay[], dates: ISODate[]): PlannedDay[] {
  const trip = new Set(dates);
  return plan.filter((d) => !(d.locked && trip.has(d.date)));
}

/** Replanning the week: the new days go around locked ones (a trip) that haven't happened yet. */
export function mergeWeekPlan(plan: PlannedDay[], week: PlannedDay[], today: ISODate): PlannedDay[] {
  const locked = plan.filter((d) => d.locked && d.date >= today);
  const taken = new Set(locked.map((d) => d.date));
  return [...locked, ...week.filter((d) => !taken.has(d.date))].sort(byDate);
}

// ------------------------------------------------------------------------------------- sync

/** The trip as the server keeps it: one row per person, `trip` null once it has been cleared. */
export interface TripRow {
  owner_id?: string;
  trip: unknown;
  updated_at?: string;
}

export const tripToRow = (trip: Trip | null, ownerId: string): Required<Omit<TripRow, 'updated_at'>> => ({ owner_id: ownerId, trip });

const OCCASIONS = new Set<string>(
  Object.keys({ everyday: 1, work: 1, date: 1, party: 1, sport: 1, travel: 1, formal: 1 } satisfies Record<Occasion, 1>),
);
const CONDITIONS = new Set<string>(Object.keys({ clear: 1, cloudy: 1, fog: 1, rain: 1, snow: 1, storm: 1 } satisfies Record<WeatherCondition, 1>));

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isDate = (v: unknown): v is ISODate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const text = (v: unknown) => (typeof v === 'string' ? v : undefined);
const occasion = (v: unknown) => (typeof v === 'string' && OCCASIONS.has(v) ? (v as Occasion) : undefined);

/** Reads a list, or undefined if any item can't be read (or it's longer than a trip can be). */
function list<T>(v: unknown, read: (item: unknown) => T | undefined, max: number): T[] | undefined {
  if (!Array.isArray(v) || v.length > max) return undefined;
  const out: T[] = [];
  for (const item of v) {
    const value = read(item);
    if (value === undefined) return undefined;
    out.push(value);
  }
  return out;
}

function readWeather(v: unknown): TripWeatherDay | undefined {
  if (!isObject(v) || !isDate(v.date) || !isNumber(v.tempMax) || !isNumber(v.tempMin) || !isNumber(v.precipitation)) return undefined;
  if (typeof v.condition !== 'string' || !CONDITIONS.has(v.condition)) return undefined;
  return { date: v.date, tempMax: v.tempMax, tempMin: v.tempMin, precipitation: v.precipitation, condition: v.condition as WeatherCondition, typical: v.typical === true };
}

function readDay(v: unknown): PlannedDay | undefined {
  if (!isObject(v) || !isDate(v.date) || !isIds(v.garmentIds)) return undefined;
  const when = occasion(v.occasion);
  return { date: v.date, garmentIds: v.garmentIds, ...(when ? { occasion: when } : {}), ...(v.locked === true ? { locked: true } : {}) };
}

const readPack = (v: unknown): PackItem | undefined =>
  isObject(v) && typeof v.garmentId === 'string' && isNumber(v.days) ? { garmentId: v.garmentId, days: v.days } : undefined;

/**
 * A trip that came from the server, written by this or another phone (maybe an older or newer
 * build). Undefined when it isn't one this build can read; unknown fields are left out.
 */
export function parseTrip(value: unknown): Trip | undefined {
  if (!isObject(value) || !isObject(value.place) || !isObject(value.plan)) return undefined;
  const { place, plan } = value;
  if (typeof place.name !== 'string' || !isNumber(place.latitude) || !isNumber(place.longitude)) return undefined;
  const when = occasion(value.occasion);
  if (!isDate(value.startDate) || !when || !isIds(value.packed)) return undefined;
  const weather = list(value.weather, readWeather, TRIP_MAX_DAYS);
  const days = list(plan.days, readDay, TRIP_MAX_DAYS);
  const pack = list(plan.pack, readPack, 500);
  const washOn = list(plan.washOn, (d) => (isDate(d) ? d : undefined), TRIP_MAX_DAYS);
  if (!weather || !days || !pack || !washOn) return undefined;
  const region = text(place.region);
  const country = text(place.country);
  return {
    place: { name: place.name, ...(region ? { region } : {}), ...(country ? { country } : {}), latitude: place.latitude, longitude: place.longitude },
    startDate: value.startDate,
    occasion: when,
    weather,
    plan: { days, pack, washOn },
    packed: value.packed,
  };
}

/** The same trip, whatever order its fields were written in. */
const sameTrip = (a: Trip, b: Trip) => JSON.stringify(parseTrip(a)) === JSON.stringify(parseTrip(b));

/**
 * The trip after a pull, and whether this phone's one should go up.
 * - an unsent change here wins;
 * - no row on the server: the trip was planned before trips synced, so it goes up;
 * - a cleared row clears it here too;
 * - a trip this build can't read leaves this phone's alone.
 * The same trip keeps its object, so nothing redraws.
 */
export function mergeTrip(local: Trip | null, row: TripRow | undefined, pending: boolean): { trip: Trip | null; upload: boolean } {
  if (pending) return { trip: local, upload: false };
  if (!row) return { trip: local, upload: local !== null };
  if (row.trip === null) return { trip: null, upload: false };
  const remote = parseTrip(row.trip);
  if (!remote) return { trip: local, upload: false };
  return { trip: local && sameTrip(local, remote) ? local : remote, upload: false };
}
