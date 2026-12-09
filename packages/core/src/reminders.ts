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
/** Default local times, minutes after midnight. */
export const LAUNDRY_AT = 19 * 60;
export const OUTFIT_AT = 7 * 60 + 30;

/** When each reminder goes out on this phone, minutes after local midnight. */
export type ReminderTimes = Record<ReminderKind, number>;
export const DEFAULT_REMINDER_TIMES: ReminderTimes = { laundry: LAUNDRY_AT, outfit: OUTFIT_AT };

/** From this time on, the outfit reminder goes out the evening before, with the next day's outfit. */
export const EVE_FROM = 15 * 60;
export const announcesNextDay = (at: number): boolean => at >= EVE_FROM;

const every30 = (from: number, to: number) => Array.from({ length: (to - from) / 30 + 1 }, (_, i) => from + i * 30);

/**
 * The times you can pick. The outfit one is either the same morning or the evening before: at noon
 * the day is half gone, and it's too early to know what tomorrow needs.
 */
export const REMINDER_TIME_OPTIONS: Record<ReminderKind, readonly number[]> = {
  laundry: every30(9 * 60, 23 * 60),
  outfit: [...every30(5 * 60, 11 * 60 + 30), ...every30(18 * 60, 22 * 60 + 30)],
};

/** The nearest time on offer, for whatever was saved. */
function nearestOption(kind: ReminderKind, at: number): number {
  const options = REMINDER_TIME_OPTIONS[kind];
  return options.reduce((best, o) => (Math.abs(o - at) < Math.abs(best - at) ? o : best), options[0]!);
}

/** The saved times, each one on offer; defaults for anything missing. */
export function reminderTimes(saved?: Partial<ReminderTimes> | null): ReminderTimes {
  const times = { ...DEFAULT_REMINDER_TIMES };
  for (const kind of REMINDER_KINDS) {
    const at = saved?.[kind];
    if (typeof at === 'number' && Number.isFinite(at)) times[kind] = nearestOption(kind, at);
  }
  return times;
}

/** The next time on offer, earlier (-1) or later (1); stays put at either end. */
export function stepReminderTime(kind: ReminderKind, at: number, step: 1 | -1): number {
  const options = REMINDER_TIME_OPTIONS[kind];
  const i = options.indexOf(nearestOption(kind, at));
  return options[Math.min(options.length - 1, Math.max(0, i + step))]!;
}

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
  /** When it goes out, with `at`. */
  date: ISODate;
  /** Minutes after local midnight. */
  at: number;
  /** Outfit: the day the outfit is for (the next one, for a reminder the evening before). */
  day?: ISODate;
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
  /** Missing: the default times. */
  times?: ReminderTimes;
}

const firstSlot = (today: ISODate, now: number, at: number): ISODate => (now < at ? today : addDays(today, 1));
const hasPassed = (date: ISODate, at: number, today: ISODate, now: number) => date < today || (date === today && now >= at);

/** What to schedule from now on (at most one of each kind) and the updated log. */
export function planReminders(input: ReminderInput): { reminders: PlannedReminder[]; log: ReminderLog } {
  const { today, now, prefs, forecast } = input;
  const times = input.times ?? DEFAULT_REMINDER_TIMES;
  const reminders: PlannedReminder[] = [];

  // The pending laundry reminder counts as shown once its time has passed.
  let last = input.log.laundryLast;
  const pending = input.log.laundryPending;
  if (pending && hasPassed(pending, times.laundry, today, now) && (!last || pending > last)) last = pending;
  let laundryPending: ISODate | undefined;
  if (prefs.laundry && input.basket >= LAUNDRY_THRESHOLD) {
    let date = firstSlot(today, now, times.laundry);
    if (last) {
      const earliest = addDays(last, LAUNDRY_EVERY_DAYS);
      if (date < earliest) date = earliest;
    }
    laundryPending = date;
    reminders.push({ kind: 'laundry', date, at: times.laundry, count: input.basket });
  }

  if (prefs.outfit) {
    const at = times.outfit;
    const date = firstSlot(today, now, at);
    const day = announcesNextDay(at) ? addDays(date, 1) : date;
    const weather = forecast.find((w) => w.date === day);
    const before = forecast.find((w) => w.date === addDays(day, -1));
    const alert = weather ? weatherAlert(weather, before) : null;
    if (weather && alert) reminders.push({ kind: 'outfit', date, at, day, alert, weather });
  }

  return { reminders, log: { laundryPending, laundryLast: last } };
}

/** The outfit an outfit reminder announced, so the Today screen shows that same one. */
export interface DayPin {
  date: ISODate;
  garmentIds: string[];
}

/**
 * Pins still worth keeping: today's once its reminder has fired (the evening before, or this
 * morning), and the one for the reminder about to be scheduled. A pin whose reminder was cancelled
 * promised nothing, so it goes.
 */
export function keepPins(pins: DayPin[], today: ISODate, now: number, outfitDate?: ISODate, outfitAt = OUTFIT_AT): DayPin[] {
  const firedToday = announcesNextDay(outfitAt) || now >= outfitAt;
  return pins.filter((p) => p.date === outfitDate || (p.date === today && firedToday));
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
