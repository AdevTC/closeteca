import { describe, expect, it } from 'vitest';

import play from '../../../apps/mobile/store/google-play.json';
import appStore from '../../../apps/mobile/store.config.json';
import { FEATURES } from './features';
import { LOCALES } from './i18n/locales';
import { legalUrl } from './legal';
import { FREE_GARMENT_LIMIT } from './plans';
import type { Locale } from './types';

// The store listing (apps/mobile/store.config.json for the App Store via EAS Metadata, and
// apps/mobile/store/google-play.json for Play Console) in the six languages the app speaks.

const APPLE: Record<Locale, string> = { es: 'es-ES', en: 'en-US', fr: 'fr-FR', it: 'it', de: 'de-DE', pt: 'pt-PT' };
const PLAY: Record<Locale, string> = { es: 'es-ES', en: 'en-US', fr: 'fr-FR', it: 'it-IT', de: 'de-DE', pt: 'pt-PT' };

interface AppleInfo {
  title: string;
  subtitle: string;
  promoText: string;
  description: string;
  keywords: string[];
  marketingUrl: string;
  supportUrl: string;
  privacyPolicyUrl: string;
}
interface PlayListing {
  title: string;
  shortDescription: string;
  fullDescription: string;
}

const apple = (locale: Locale) => (appStore.apple.info as Record<string, AppleInfo>)[APPLE[locale]]!;
const google = (locale: Locale) => (play as Record<string, PlayListing>)[PLAY[locale]]!;
const texts = (locale: Locale) => {
  const a = apple(locale);
  const p = google(locale);
  return [a.title, a.subtitle, a.promoText, a.description, ...a.keywords, p.title, p.shortDescription, p.fullDescription];
};

describe('the store listing', () => {
  it('is in every language the app speaks, and only those', () => {
    expect(Object.keys(appStore.apple.info).sort()).toEqual(LOCALES.map((l) => APPLE[l]).sort());
    expect(Object.keys(play).sort()).toEqual(LOCALES.map((l) => PLAY[l]).sort());
  });

  it.each(LOCALES)('fits the App Store in %s', (locale) => {
    const a = apple(locale);
    expect(a.title.length).toBeGreaterThanOrEqual(2);
    expect(a.title.length).toBeLessThanOrEqual(30);
    expect(a.subtitle.length).toBeLessThanOrEqual(30);
    expect(a.promoText.length).toBeLessThanOrEqual(170);
    expect(a.description.length).toBeLessThanOrEqual(4000);
    // Apple counts the keywords as one comma-separated field of 100 characters, and the words of
    // the name are already searched, so repeating them wastes room.
    expect(a.keywords.join(',').length).toBeLessThanOrEqual(100);
    expect(new Set(a.keywords.map((k) => k.toLowerCase())).size).toBe(a.keywords.length);
    const named = a.title.toLowerCase().split(/[^\p{L}-]+/u);
    expect(a.keywords.filter((k) => named.includes(k.toLowerCase()))).toEqual([]);
    expect(a.privacyPolicyUrl).toBe(legalUrl('privacy', locale));
  });

  it.each(LOCALES)('fits Google Play in %s', (locale) => {
    const p = google(locale);
    expect(p.title.length).toBeLessThanOrEqual(30);
    expect(p.shortDescription.length).toBeLessThanOrEqual(80);
    expect(p.fullDescription.length).toBeLessThanOrEqual(4000);
    expect(p.title).toBe(apple(locale).title);
  });

  it.each(LOCALES)('names the app and the real free plan in %s', (locale) => {
    expect(apple(locale).title.startsWith('Closeteca')).toBe(true);
    for (const text of [apple(locale).description, google(locale).fullDescription]) expect(text).toContain(String(FREE_GARMENT_LIMIT));
  });

  it('only promises what this version does', () => {
    // Selling and the Pro plan are hidden until payments are in (see features.ts).
    const selling = /(?<!\p{L})(sell|vend|verkauf)\p{L}*/iu;
    const pro = /(?<!\p{L})Pro(?!\p{L})/u;
    expect(['Vende tu ropa', 'Verkaufe es', 'Closeteca Pro'].map((s) => selling.test(s) || pro.test(s))).toEqual([true, true, true]);
    for (const locale of LOCALES) {
      for (const text of texts(locale)) {
        if (!FEATURES.marketplace) expect(text, locale).not.toMatch(selling);
        if (!FEATURES.subscriptions) expect(text, locale).not.toMatch(pro);
      }
    }
    // The App Store has no Android widget.
    for (const locale of LOCALES) expect(apple(locale).description.toLowerCase()).not.toContain('widget');
  });

  it('keeps French typography: a no-break space before ? ! : ; and inside « »', () => {
    for (const text of texts('fr')) expect(text).not.toMatch(/ [?!:;»]|« /u);
  });
});
