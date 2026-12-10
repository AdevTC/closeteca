import { addDays } from './demo';
import { slotOf } from './taxonomy';
import type { Garment, ISODate, Slot, WearLog } from './types';

/** A calendar month, 'YYYY-MM'. */
export type YearMonth = string;

/** How far back the diary goes when nothing older was logged. */
export const DIARY_MONTHS_BACK = 12;

export const monthOf = (date: ISODate): YearMonth => date.slice(0, 7);

export function shiftMonth(month: YearMonth, delta: number): YearMonth {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const index = y * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** The month's days in weeks that start on Monday; days of the months around it are null. */
export function monthGrid(month: YearMonth): Array<Array<ISODate | null>> {
  const first = `${month}-01`;
  const offset = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const days: Array<ISODate | null> = Array.from({ length: offset }, () => null);
  for (let d = first; monthOf(d) === month; d = addDays(d, 1)) days.push(d);
  while (days.length % 7) days.push(null);
  return Array.from({ length: days.length / 7 }, (_, w) => days.slice(w * 7, w * 7 + 7));
}

/** The oldest month the diary opens: the first one logged, or a year back if that's earlier. */
export function earliestDiaryMonth(logs: WearLog[], today: ISODate): YearMonth {
  const back = shiftMonth(monthOf(today), -DIARY_MONTHS_BACK);
  const first = logs.reduce<ISODate | null>((min, l) => (!min || l.date < min ? l.date : min), null);
  return first && monthOf(first) < back ? monthOf(first) : back;
}

/**
 * The log with that day's outfit set to `garmentIds`, replacing what was there; an empty list
 * removes the day. Keeps the day's id so a sync upserts the same row.
 */
export function withDayWorn(logs: WearLog[], date: ISODate, garmentIds: string[], newId: string): WearLog[] {
  const previous = logs.find((l) => l.date === date);
  const rest = logs.filter((l) => l.date !== date);
  const ids = [...new Set(garmentIds)];
  if (ids.length === 0) return rest;
  return [...rest, { id: previous?.id ?? newId, date, garmentIds: ids, outfitId: previous?.outfitId }];
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/** Other days you wore exactly this outfit (two pieces or more), most recent first. */
export function sameOutfitDays(logs: WearLog[], date: ISODate): ISODate[] {
  const day = logs.find((l) => l.date === date);
  if (!day || new Set(day.garmentIds).size < 2) return [];
  const ids = [...new Set(day.garmentIds)];
  return logs
    .filter((l) => l.date !== date && sameSet([...new Set(l.garmentIds)], ids))
    .map((l) => l.date)
    .sort((a, b) => b.localeCompare(a));
}

/** Days logged in the month and how many different garments they used. */
export function monthSummary(logs: WearLog[], month: YearMonth): { days: number; garments: number } {
  const inMonth = logs.filter((l) => monthOf(l.date) === month && l.garmentIds.length > 0);
  return { days: inMonth.length, garments: new Set(inMonth.flatMap((l) => l.garmentIds)).size };
}

const COVER_ORDER: Slot[] = ['onepiece', 'top', 'outer', 'bottom', 'shoes', 'accessory'];

/** The piece that stands for an outfit in a small space: the dress, else the top, else the coat… */
export function coverGarment(garments: Garment[]): Garment | undefined {
  return [...garments].sort((a, b) => COVER_ORDER.indexOf(slotOf(a.category)) - COVER_ORDER.indexOf(slotOf(b.category)))[0];
}
