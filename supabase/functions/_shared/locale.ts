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

/** Fabrics the AI may still write in English, and how each language writes them. */
export const FABRICS = ['cotton', 'denim', 'wool', 'linen', 'leather', 'knit', 'synthetic', 'silk', 'polyester', 'cashmere', 'suede', 'nylon', 'viscose', 'fleece'] as const;
export type Fabric = (typeof FABRICS)[number];

export const FABRIC_NAMES: Record<Exclude<Locale, 'en'>, Record<Fabric, string>> = {
  es: { cotton: 'algodón', denim: 'vaquero', wool: 'lana', linen: 'lino', leather: 'cuero', knit: 'punto', synthetic: 'sintético', silk: 'seda', polyester: 'poliéster', cashmere: 'cachemir', suede: 'ante', nylon: 'nailon', viscose: 'viscosa', fleece: 'forro polar' },
  fr: { cotton: 'coton', denim: 'denim', wool: 'laine', linen: 'lin', leather: 'cuir', knit: 'maille', synthetic: 'synthétique', silk: 'soie', polyester: 'polyester', cashmere: 'cachemire', suede: 'daim', nylon: 'nylon', viscose: 'viscose', fleece: 'polaire' },
  it: { cotton: 'cotone', denim: 'denim', wool: 'lana', linen: 'lino', leather: 'pelle', knit: 'maglia', synthetic: 'sintetico', silk: 'seta', polyester: 'poliestere', cashmere: 'cashmere', suede: 'scamosciato', nylon: 'nylon', viscose: 'viscosa', fleece: 'pile' },
  de: { cotton: 'Baumwolle', denim: 'Denim', wool: 'Wolle', linen: 'Leinen', leather: 'Leder', knit: 'Strick', synthetic: 'Synthetik', silk: 'Seide', polyester: 'Polyester', cashmere: 'Kaschmir', suede: 'Wildleder', nylon: 'Nylon', viscose: 'Viskose', fleece: 'Fleece' },
  pt: { cotton: 'algodão', denim: 'ganga', wool: 'lã', linen: 'linho', leather: 'pele', knit: 'malha', synthetic: 'sintético', silk: 'seda', polyester: 'poliéster', cashmere: 'caxemira', suede: 'camurça', nylon: 'nylon', viscose: 'viscose', fleece: 'polar' },
};

/**
 * The line a garment prompt ends with. Claude writes fabrics in the language of the examples it
 * sees, and with English ones it answered "cotton" in a Spanish closet: so the examples go in the
 * reader's language.
 */
export function writeIn(locale: Locale, what: string): string {
  if (locale === 'en') return `Write ${what} in English.`;
  const f = FABRIC_NAMES[locale];
  return `Write ${what} in ${LANGUAGE[locale]}, fabrics too (${f.cotton}, ${f.denim}, ${f.wool}, ${f.linen}, ${f.leather}, ${f.knit}…), never in English.`;
}

/** A material that still came back as one English word ("Cotton", "100% cotton"), in the reader's language. */
export function localMaterial(material: string | null, locale: Locale): string | null {
  const text = material?.trim() || null;
  if (!text || locale === 'en') return text;
  const m = text.match(/^(\d+\s*%\s*)?([A-Za-z]+)$/);
  const fabric = m && FABRICS.find((f) => f === m[2]!.toLowerCase());
  return fabric ? `${m[1] ?? ''}${FABRIC_NAMES[locale][fabric]}` : text;
}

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
