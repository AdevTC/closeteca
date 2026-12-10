// The languages the app speaks, for the Edge Functions (Deno can't import @closeteca/core, so this
// mirrors packages/core/src/i18n/locales.ts; backend-parity.test.ts checks they agree).

export const LOCALES = ['es', 'en', 'fr', 'it', 'de', 'pt'] as const;
export type Locale = (typeof LOCALES)[number];

/** Full tags, as the app uses them for dates and plurals. Portuguese is Portugal's. */
export const LOCALE_TAGS: Record<Locale, string> = {
  es: 'es-ES',
  en: 'en-GB',
  fr: 'fr-FR',
  it: 'it-IT',
  de: 'de-DE',
  pt: 'pt-PT',
};

/** How Claude is told which language to write in. */
export const LANGUAGE: Record<Locale, string> = {
  es: 'Spanish (Spain)',
  en: 'English',
  fr: 'French (France)',
  it: 'Italian',
  de: 'German',
  pt: 'European Portuguese (Portugal)',
};

/**
 * The language a request asked for. Versions of the app from before a language existed send
 * nothing ("es" was the default then); a code we don't speak gets English.
 */
export function requestLocale(code: unknown): Locale {
  if (code === undefined || code === null) return 'es';
  const language = typeof code === 'string' ? code.slice(0, 2).toLowerCase() : '';
  return LOCALES.find((l) => l === language) ?? 'en';
}

/** The Accept-Language a shop sees: the reader's language first, then English. */
export function acceptLanguage(locale: Locale): string {
  return locale === 'en' ? 'en-GB,en;q=0.9' : `${LOCALE_TAGS[locale]},${locale};q=0.9,en;q=0.6`;
}
