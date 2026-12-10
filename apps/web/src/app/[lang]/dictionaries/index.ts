import { LOCALE_NAMES, LOCALE_TAGS, LOCALES, type Locale } from '@closeteca/core';

import { de } from './de';
import { en } from './en';
import { es, type Dictionary } from './es';
import { fr } from './fr';
import { it } from './it';
import { pt } from './pt';

// The landing speaks the app's six languages, under /es, /en, /fr, /it, /de and /pt.
export { LOCALE_NAMES, LOCALE_TAGS, LOCALES, type Dictionary, type Locale };

/** For a visitor whose browser sends no language at all. */
export const DEFAULT_LOCALE: Locale = 'es';
/** For one whose browser asks only for languages we don't speak. */
export const FALLBACK_LOCALE: Locale = 'en';

export const hasLocale = (value: string): value is Locale => (LOCALES as readonly string[]).includes(value);

const DICTIONARIES: Record<Locale, Dictionary> = { es, en, fr, it, de, pt };

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}

/** Open Graph wants "es_ES", not "es-ES". */
export const ogLocale = (locale: Locale) => LOCALE_TAGS[locale].replace('-', '_');

/** The legal texts exist in Spanish and English only (a lawyer reviews each language). */
export const legalLocale = (locale: Locale): 'es' | 'en' => (locale === 'es' ? 'es' : 'en');
