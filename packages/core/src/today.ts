import { outfitForDay } from './outfits';
import { fixedForDay, type DayPin } from './reminders';
import { indexWears } from './stats';
import { computeStyleDNA } from './style';
import type { Garment, ISODate, PlannedDay, WeatherSnapshot, WearLog } from './types';

export interface DayLookInput {
  date: ISODate;
  garments: Garment[];
  wearLogs: WearLog[];
  plan: PlannedDay[];
  pins: DayPin[];
  shuffledOn?: ISODate | null;
  seed?: number;
  weather?: WeatherSnapshot;
}

export interface DayLook {
  /** True when it's what you said you're wearing, false when it's the suggestion. */
  worn: boolean;
  /** Only garments still in the closet, in the outfit's order. */
  garmentIds: string[];
}

/**
 * What the Today screen leads with, for places that show it outside the app (the home-screen
 * widget): what you logged for that day, or else the day's suggestion — the planned outfit, the
 * one a reminder announced, or the engine's pick for the weather.
 */
export function lookForDay(input: DayLookInput): DayLook | null {
  const { date, garments } = input;
  const present = new Set(garments.map((g) => g.id));
  const log = input.wearLogs.find((l) => l.date === date);
  if (log) {
    const garmentIds = log.garmentIds.filter((id) => present.has(id));
    if (garmentIds.length) return { worn: true, garmentIds };
  }
  const ctx = {
    date,
    weather: input.weather,
    seed: input.seed,
    lastWorn: indexWears(input.wearLogs).last,
    preferredStyles: [computeStyleDNA(garments).primary],
  };
  const outfit = outfitForDay(garments, ctx, fixedForDay(date, input.plan, input.pins, input.shuffledOn));
  return outfit ? { worn: false, garmentIds: outfit.garmentIds } : null;
}
