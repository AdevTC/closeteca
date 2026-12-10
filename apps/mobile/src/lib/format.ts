import { LOCALE_TAGS, type ISODate, type Locale } from '@closeteca/core';

/** A varying seed for "show me another" style shuffles. */
export const timeSeed = (mod: number) => Date.now() % mod;

/** Today's date in the device's local time zone (not UTC). */
export function localToday(now = new Date()): ISODate {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const intlLocale = (locale: Locale) => LOCALE_TAGS[locale];

export function formatMoney(value: number | undefined, locale: Locale, currency = 'EUR'): string {
  if (value === undefined) return '';
  return new Intl.NumberFormat(intlLocale(locale), {
    style: 'currency',
    currency,
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

/** 0.29 → "29 %" in Spanish, "29%" in English. */
export function formatPercent(share: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale(locale), { style: 'percent', maximumFractionDigits: 0 }).format(share);
}

export function formatDate(date: ISODate | undefined, locale: Locale, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
  if (!date) return '';
  return new Intl.DateTimeFormat(intlLocale(locale), opts).format(new Date(`${date}T12:00:00`));
}

export function weekdayShort(date: ISODate, locale: Locale): string {
  const s = formatDate(date, locale, { weekday: 'short' }).replace('.', '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function longToday(locale: Locale, now = new Date()): string {
  const s = new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "Miércoles 10" / "Wednesday 10": the day, short enough for the home-screen widget. */
export function weekdayAndDay(locale: Locale, now = new Date()): string {
  const s = new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'long', day: 'numeric' }).format(now).replace(',', '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "9 dic, 14:05" for a timestamp. */
export function formatDateTime(iso: string | undefined, locale: Locale): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

/** "14:05" for a timestamp. */
export function formatTime(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

/** The local calendar day of a timestamp. */
export const localDay = (iso: string): ISODate => localToday(new Date(iso));

/** "7:30", "19:00" from minutes after midnight. */
export function formatClock(minutes: number, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60));
}
