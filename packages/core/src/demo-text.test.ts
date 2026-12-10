import { describe, expect, it } from 'vitest';

import { demoCloset, demoFriends, demoScanResult, demoWearLogs, localizeDemo } from './demo';
import { DEMO_TEXTS, demoOriginal, demoText } from './demo-text';
import { LOCALES } from './i18n/locales';
import { demoPublicProfile } from './social';

const TODAY = '2026-12-10';

/** Every name, fabric and one-size label the sample closets can show, as written (in Spanish). */
function sampleTexts(): string[] {
  const garments = [
    ...demoCloset(TODAY),
    ...demoFriends(TODAY).flatMap((f) => f.closet),
    ...Array.from({ length: 40 }, (_, seed) => demoScanResult(seed, TODAY)).flat(),
  ];
  return [...new Set(garments.flatMap((g) => [g.name, g.material, g.size?.system === 'one' ? g.size.value : undefined]).filter((t): t is string => !!t))];
}

describe('the example closets in every language', () => {
  it('has every sample text in all six languages', () => {
    const missing = sampleTexts().filter((t) => !(t in DEMO_TEXTS));
    expect(missing).toEqual([]);
    for (const [es, other] of Object.entries(DEMO_TEXTS)) {
      for (const text of [es, ...Object.values(other)]) expect(text.trim(), es).not.toBe('');
    }
  });

  it('never gives two originals the same translation', () => {
    const seen = new Map<string, string>();
    for (const [es, other] of Object.entries(DEMO_TEXTS)) {
      for (const text of [es, ...Object.values(other)]) {
        expect(seen.get(text) ?? es, text).toBe(es);
        seen.set(text, es);
      }
    }
  });

  it('builds the closet, the friends and the scan in the language asked', () => {
    const de = demoCloset(TODAY, 'de');
    expect(de.map((g) => g.name)).toContain('Weiße Sneaker');
    expect(de.find((g) => g.name === 'Schwarze Cap')?.size?.value).toBe('Einheitsgröße');
    expect(de.find((g) => g.name === 'Weißes Basic-T-Shirt')?.material).toBe('Baumwolle');
    expect(demoFriends(TODAY, 'fr').flatMap((f) => f.closet.map((g) => g.name))).toContain('Santiags');
    for (const g of demoScanResult(3, TODAY, [], 'it')) expect(demoText(demoOriginal(g.name)!, 'it')).toBe(g.name);
    expect(demoPublicProfile('nora.closet', TODAY, 'pt')?.garments.map((g) => g.name)).toContain('Saia midi estampada');
  });

  it('keeps the same pieces and the same history whatever the language', () => {
    const es = demoCloset(TODAY);
    for (const locale of LOCALES) {
      const closet = demoCloset(TODAY, locale);
      expect(closet.map((g) => g.id)).toEqual(es.map((g) => g.id));
      expect(demoWearLogs(closet, TODAY)).toEqual(demoWearLogs(es, TODAY));
      expect(demoFriends(TODAY, locale).map((f) => f.closet.map((g) => g.id))).toEqual(demoFriends(TODAY).map((f) => f.closet.map((g) => g.id)));
    }
  });

  it('renames the sample closet when the language changes, from any language to any other', () => {
    for (const from of LOCALES) {
      for (const to of LOCALES) expect(localizeDemo(demoCloset(TODAY, from), to), `${from} → ${to}`).toEqual(demoCloset(TODAY, to));
    }
  });

  it('leaves alone what the user wrote, and the array itself when nothing changes', () => {
    const closet = demoCloset(TODAY, 'en');
    const mine = closet.map((g, i) => (i === 0 ? { ...g, name: 'My favourite tee', material: 'Bamboo' } : g));
    const de = localizeDemo(mine, 'de');
    expect(de[0]).toMatchObject({ name: 'My favourite tee', material: 'Bamboo' });
    expect(de[1]!.name).toBe(demoCloset(TODAY, 'de')[1]!.name);
    expect(localizeDemo(closet, 'en')).toBe(closet);
  });
});
