import type { Locale } from '../types';

/** The languages the app speaks, in the order the language picker shows them. */
export const LOCALES: readonly Locale[] = ['es', 'en', 'fr', 'it', 'de', 'pt'];

/** Each language in its own words, for the picker. */
export const LOCALE_NAMES: Record<Locale, string> = {
  es: 'Español',
  en: 'English',
  fr: 'Français',
  it: 'Italiano',
  de: 'Deutsch',
  pt: 'Português',
};

/**
 * The full tag for dates, numbers and plurals. Portuguese is Portugal's: there, as in Spain, prices
 * are in euros and "0 peças" is plural (Brazil's rules would make it singular).
 */
export const LOCALE_TAGS: Record<Locale, string> = {
  es: 'es-ES',
  en: 'en-GB',
  fr: 'fr-FR',
  it: 'it-IT',
  de: 'de-DE',
  pt: 'pt-PT',
};

/** "fr", "fr-CA" or "pt_BR" → the language we speak, if we speak it. */
export function toLocale(code: string | null | undefined): Locale | undefined {
  const language = code?.slice(0, 2).toLowerCase();
  return LOCALES.find((l) => l === language);
}

/** The first of someone's languages we speak, or English for everyone else. */
export function pickLocale(codes: readonly (string | null | undefined)[]): Locale {
  for (const code of codes) {
    const locale = toLocale(code);
    if (locale) return locale;
  }
  return 'en';
}

/** A noun as it reads mid-sentence: "camiseta", "t-shirt", but German nouns keep their capital. */
export function midSentence(noun: string, locale: Locale): string {
  return locale === 'de' ? noun : noun.toLocaleLowerCase(LOCALE_TAGS[locale]);
}
