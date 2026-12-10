import { describe, expect, it } from 'vitest';

import app from '../../../apps/mobile/app.json';
import nativeDe from '../../../apps/mobile/locales/de.json';
import nativeEn from '../../../apps/mobile/locales/en.json';
import nativeEs from '../../../apps/mobile/locales/es.json';
import nativeFr from '../../../apps/mobile/locales/fr.json';
import nativeIt from '../../../apps/mobile/locales/it.json';
import nativePt from '../../../apps/mobile/locales/pt.json';

import { LOCALE_NAMES, LOCALE_TAGS, LOCALES, MESSAGES, midSentence, pickLocale, toLocale, type Locale } from './index';

/** Every string in a dictionary, by its dotted key. */
function flatten(o: object, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'string') out.set(`${prefix}${k}`, v);
    else for (const [kk, vv] of flatten(v as object, `${prefix}${k}.`)) out.set(kk, vv);
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
const tags = (s: string) => [...s.matchAll(/<\/?(\w+)>/g)].map((m) => m[0]).sort();

const spanish = flatten(MESSAGES.es);

describe('i18n', () => {
  it.each(LOCALES)('%s has exactly the keys Spanish has', (locale) => {
    expect([...flatten(MESSAGES[locale]).keys()].sort()).toEqual([...spanish.keys()].sort());
  });

  it.each(LOCALES)('%s fills in the same values and links as Spanish', (locale) => {
    for (const [key, text] of flatten(MESSAGES[locale])) {
      const original = spanish.get(key)!;
      // A singular may spell its one out ("un’altra volta") instead of printing the count.
      const expected = placeholders(original).filter((p) => !(key.endsWith('_one') && p === 'count' && !text.includes('{{count}}')));
      expect(placeholders(text), `${locale} ${key}`).toEqual(expected);
      expect(tags(text), `${locale} ${key}`).toEqual(tags(original));
      expect(text.trim(), `${locale} ${key}`).not.toBe('');
    }
  });

  it('keeps French punctuation on the same line as its word', () => {
    for (const [key, text] of flatten(MESSAGES.fr)) {
      expect(text, key).not.toMatch(/ [?!:;]|« | »/);
    }
  });

  it('counts zero as plural in Portuguese, as in Portugal', () => {
    expect(new Intl.PluralRules(LOCALE_TAGS.pt).select(0)).toBe('other');
    expect(new Intl.PluralRules(LOCALE_TAGS.pt).select(1)).toBe('one');
  });

  it('gives the phone its own strings (permissions, widget) in every language', () => {
    expect(Object.keys(app.expo.locales).sort()).toEqual([...LOCALES].sort());
    const localization = (app.expo.plugins as unknown[]).find((p): p is [string, { supportedLocales: Record<string, string[]> }] => Array.isArray(p) && p[0] === 'expo-localization');
    expect(localization?.[1].supportedLocales).toEqual({ ios: [...LOCALES], android: [...LOCALES] });
    const files: Record<Locale, Record<string, Record<string, string>>> = { es: nativeEs, en: nativeEn, fr: nativeFr, it: nativeIt, de: nativeDe, pt: nativePt };
    const native = (locale: Locale) => Object.entries(files[locale]).flatMap(([platform, strings]) => Object.keys(strings).map((k) => `${platform}.${k}`)).sort();
    for (const locale of LOCALES) expect(native(locale), locale).toEqual(native('es'));
  });

  it('names every language in its own words', () => {
    expect(Object.keys(LOCALE_NAMES).sort()).toEqual([...LOCALES].sort());
    expect(Object.keys(LOCALE_TAGS).sort()).toEqual([...LOCALES].sort());
  });
});

describe('picking a language', () => {
  it('reads the language out of any device code', () => {
    expect(toLocale('fr-CA')).toBe('fr');
    expect(toLocale('pt_BR')).toBe('pt');
    expect(toLocale('DE')).toBe('de');
    expect(toLocale('nl-NL')).toBeUndefined();
    expect(toLocale(null)).toBeUndefined();
  });

  it('uses the first language we speak and English for the rest', () => {
    expect(pickLocale(['nl-NL', 'it-IT', 'en-US'])).toBe('it');
    expect(pickLocale(['ja-JP'])).toBe('en');
    expect(pickLocale([])).toBe('en');
  });

  it('lowercases nouns mid-sentence, except in German', () => {
    expect(midSentence('Camiseta', 'es')).toBe('camiseta');
    expect(midSentence('Blu navy', 'it')).toBe('blu navy');
    expect(midSentence('Marineblau', 'de')).toBe('Marineblau');
  });
});
