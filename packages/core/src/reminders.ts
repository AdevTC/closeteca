/**
 * Reminders the phone shows by itself, without a server: a full laundry basket, and on days with
 * notable weather, the outfit for it. The app re-plans them every time it's used, so they always
 * reflect the latest closet and forecast.
 */

import { addDays } from './demo';
import { feltTemperature } from './outfits';
import type { ISODate, PlannedDay, WeatherSnapshot } from './types';

export type ReminderKind = 'laundry' | 'outfit';
export const REMINDER_KINDS: readonly ReminderKind[] = ['laundry', 'outfit'];
export type ReminderPrefs = Record<ReminderKind, boolean>;
export const DEFAULT_REMINDER_PREFS: ReminderPrefs = { laundry: true, outfit: true };

/** From this many garments in the basket. */
export const LAUNDRY_THRESHOLD = 8;
/** Not more often than this, so a full basket doesn't nag every evening. */
export const LAUNDRY_EVERY_DAYS = 3;
/** Local times, minutes after midnight. */
export const LAUNDRY_AT = 19 * 60;
export const OUTFIT_AT = 7 * 60 + 30;

export type WeatherAlert = 'storm' | 'snow' | 'rain' | 'cold' | 'heat' | 'drop';

/** Weather worth a heads-up, most important first; null for an ordinary day. */
export function weatherAlert(day: WeatherSnapshot, dayBefore?: WeatherSnapshot): WeatherAlert | null {
  if (day.condition === 'storm') return 'storm';
  if (day.condition === 'snow') return 'snow';
  if (day.precipitation >= 60 || (day.condition === 'rain' && day.precipitation >= 40)) return 'rain';
  const felt = feltTemperature(day);
  if (day.tempMax <= 5) return 'cold';
  if (day.tempMax >= 32) return 'heat';
  if (dayBefore && feltTemperature(dayBefore) - felt >= 6) return 'drop';
  return null;
}

/** Laundry reminders already shown, so the next one waits its turn. */
export interface ReminderLog {
  /** The day of the laundry reminder that's scheduled and hasn't fired yet. */
  laundryPending?: ISODate;
  /** The day the last laundry reminder fired. */
  laundryLast?: ISODate;
}

export interface PlannedReminder {
  kind: ReminderKind;
  date: ISODate;
  /** Minutes after local midnight. */
  at: number;
  /** Laundry: garments in the basket. */
  count?: number;
  /** Outfit: what kind of weather. */
  alert?: WeatherAlert;
  weather?: WeatherSnapshot;
}

export interface ReminderInput {
  today: ISODate;
  /** Minutes after local midnight. */
  now: number;
  prefs: ReminderPrefs;
  basket: number;
  forecast: WeatherSnapshot[];
  log: ReminderLog;
}

const firstSlot = (today: ISODate, now: number, at: number): ISODate => (now < at ? today : addDays(today, 1));
const hasPassed = (date: ISODate, at: number, today: ISODate, now: number) => date < today || (date === today && now >= at);

/** What to schedule from now on (at most one of each kind) and the updated log. */
export function planReminders(input: ReminderInput): { reminders: PlannedReminder[]; log: ReminderLog } {
  const { today, now, prefs, forecast } = input;
  const reminders: PlannedReminder[] = [];

  // The pending laundry reminder counts as shown once its time has passed.
  let last = input.log.laundryLast;
  const pending = input.log.laundryPending;
  if (pending && hasPassed(pending, LAUNDRY_AT, today, now) && (!last || pending > last)) last = pending;
  let laundryPending: ISODate | undefined;
  if (prefs.laundry && input.basket >= LAUNDRY_THRESHOLD) {
    let date = firstSlot(today, now, LAUNDRY_AT);
    if (last) {
      const earliest = addDays(last, LAUNDRY_EVERY_DAYS);
      if (date < earliest) date = earliest;
    }
    laundryPending = date;
    reminders.push({ kind: 'laundry', date, at: LAUNDRY_AT, count: input.basket });
  }

  if (prefs.outfit) {
    const date = firstSlot(today, now, OUTFIT_AT);
    const weather = forecast.find((w) => w.date === date);
    const before = forecast.find((w) => w.date === addDays(date, -1));
    const alert = weather ? weatherAlert(weather, before) : null;
    if (weather && alert) reminders.push({ kind: 'outfit', date, at: OUTFIT_AT, alert, weather });
  }

  return { reminders, log: { laundryPending, laundryLast: last } };
}

/** The outfit an outfit reminder announced, so the Today screen shows that same one. */
export interface DayPin {
  date: ISODate;
  garmentIds: string[];
}

/**
 * Pins still worth keeping: today's once its reminder has fired, and the one for the reminder about
 * to be scheduled. A pin whose reminder was cancelled promised nothing, so it goes.
 */
export function keepPins(pins: DayPin[], today: ISODate, now: number, outfitDate?: ISODate): DayPin[] {
  return pins.filter((p) => p.date === outfitDate || (p.date === today && now >= OUTFIT_AT));
}

/**
 * Garments fixed for a day: the planned outfit first, then what a reminder announced. Asking for
 * another outfit that day lets go of both.
 */
export function fixedForDay(date: ISODate, plan: PlannedDay[], pins: DayPin[], shuffledOn?: ISODate | null): string[] | undefined {
  if (shuffledOn === date) return undefined;
  const planned = plan.find((d) => d.date === date)?.garmentIds;
  if (planned?.length) return planned;
  return pins.find((p) => p.date === date)?.garmentIds;
}

/** When a reminder fires, as a local Date. */
export function reminderTime(r: Pick<PlannedReminder, 'date' | 'at'>): Date {
  const [y, m, d] = r.date.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, Math.floor(r.at / 60), r.at % 60);
}
