import { describe, expect, it } from 'vitest';

import { MESSAGES } from './i18n/messages';
import {
  conditionFor,
  exitCandidates,
  exitSummary,
  idleDays,
  keepFor,
  listingDraft,
  parsePrice,
  retire,
  suggestedPrice,
  unretire,
  type Translate,
} from './resale';
import { indexWears } from './stats';
import type { Garment, Locale, WearLog } from './types';

const TODAY = '2026-12-11';

const garment = (id: string, over: Partial<Garment> = {}): Garment => ({
  id,
  name: 'Jersey de punto crudo',
  category: 'sweater',
  brand: 'Massimo Dutti',
  colors: [{ hex: '#EFE6D2', family: 'cream' }],
  pattern: 'knit',
  material: 'Lana merino',
  seasons: ['autumn', 'winter'],
  formality: 2,
  styles: ['classic'],
  size: { system: 'letter', value: 'M' },
  purchase: { price: 59.95, currency: 'EUR', date: '2025-10-02', store: 'Massimo Dutti' },
  status: 'available',
  wearsSinceWash: 0,
  visibility: 'friends',
  createdAt: '2025-10-02T10:00:00.000Z',
  updatedAt: '2025-10-02T10:00:00.000Z',
  ...over,
});

/** The app's translation, without i18next: looks the key up and fills in {{values}}. */
function translator(locale: Locale): Translate {
  return (key, vars = {}) => {
    const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], MESSAGES[locale]);
    if (typeof value !== 'string') throw new Error(`missing ${key}`);
    return value.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(vars[name]));
  };
}

const log = (date: string, ...garmentIds: string[]): WearLog => ({ id: date, date, garmentIds });

describe('clean-out review', () => {
  const worn = garment('worn');
  const forgotten = garment('forgotten');
  const never = garment('never', { purchase: undefined, createdAt: '2026-03-01T09:00:00.000Z' });
  const recent = garment('recent', { purchase: { price: 20, date: '2026-11-01' }, createdAt: '2026-11-01T09:00:00.000Z' });
  const index = indexWears([log('2026-12-01', 'worn'), log('2026-04-10', 'forgotten')]);

  it('counts idle days from the last wear, or from when you got it', () => {
    expect(idleDays(worn, index, TODAY)).toBe(10);
    expect(idleDays(forgotten, index, TODAY)).toBe(245);
    expect(idleDays(never, index, TODAY)).toBe(285);
  });

  it('asks about six months without wearing, the longest forgotten first', () => {
    expect(exitCandidates([worn, forgotten, never, recent], index, TODAY).map((g) => g.id)).toEqual(['never', 'forgotten']);
  });

  it('leaves out what is stored, lent, at the tailor, kept for now or already gone', () => {
    const away = [
      garment('stored', { status: 'stored' }),
      garment('lent', { status: 'lent', lentTo: 'Lucía' }),
      garment('tailor', { status: 'tailor' }),
      garment('kept', keepFor('2026-10-01')),
      garment('gone', { retired: { date: '2026-11-01', reason: 'donated' } }),
    ];
    expect(exitCandidates(away, index, TODAY)).toEqual([]);
    // Six months after "keep it", it's asked about again.
    expect(keepFor('2026-10-01').keepUntil).toBe('2027-03-30');
    expect(exitCandidates([garment('kept', keepFor('2026-06-01'))], index, TODAY).map((g) => g.id)).toEqual(['kept']);
  });
});

describe('leaving the closet', () => {
  it('keeps the reason and, for a sale, the price; a lent garment is no longer lent', () => {
    const lent = garment('a', { status: 'lent', lentTo: 'Lucía', keepUntil: '2027-01-01' });
    const sold = retire(lent, { date: TODAY, reason: 'sold', price: 24.999 });
    expect(sold.retired).toEqual({ date: TODAY, reason: 'sold', price: 25 });
    expect([sold.status, sold.lentTo, sold.keepUntil]).toEqual(['available', undefined, undefined]);
    expect(retire(garment('b'), { date: TODAY, reason: 'donated', price: 10 }).retired).toEqual({ date: TODAY, reason: 'donated' });
    expect(unretire(sold).retired).toBeUndefined();
  });

  it('sums up what left and what the sales brought in, per currency', () => {
    const summary = exitSummary([
      retire(garment('a'), { date: TODAY, reason: 'sold', price: 20.5 }),
      retire(garment('b'), { date: TODAY, reason: 'sold', price: 9.5 }),
      retire(garment('c', { purchase: { price: 40, currency: 'GBP' } }), { date: TODAY, reason: 'sold', price: 15 }),
      retire(garment('d'), { date: TODAY, reason: 'sold' }),
      retire(garment('e'), { date: TODAY, reason: 'gifted' }),
      garment('still here'),
    ]);
    expect(summary.count).toBe(5);
    expect(summary.byReason).toEqual({ sold: 4, donated: 0, gifted: 1, recycled: 0 });
    expect(summary.earned).toEqual({ EUR: 30, GBP: 15 });
  });
});

describe('selling it', () => {
  it('reads a typed price with a comma or a point', () => {
    expect(['25', ' 24,90 ', '24.9', '', 'abc', '-3'].map(parsePrice)).toEqual([25, 24.9, 24.9, undefined, undefined, undefined]);
  });

  it('describes the condition from how often it was worn', () => {
    expect([0, 1, 5, 6].map(conditionFor)).toEqual(['new', 'like_new', 'like_new', 'good']);
  });

  it('suggests a second-hand price from what you paid, the condition and the years', () => {
    // 59.95 € a year ago, worn 3 times: 45 % × 0.85 ≈ 22.93 → 19–26 €.
    expect(suggestedPrice(garment('a'), 3, TODAY)).toEqual({ low: 19, high: 26, currency: 'EUR' });
    // Never worn, bought this year: 60 %.
    expect(suggestedPrice(garment('b', { purchase: { price: 100, date: '2026-06-01' } }), 0, TODAY)).toEqual({ low: 51, high: 69, currency: 'EUR' });
    // Old and worn a lot: never under 15 %.
    expect(suggestedPrice(garment('c', { purchase: { price: 100, date: '2016-01-01' } }), 40, TODAY)).toEqual({ low: 13, high: 17, currency: 'EUR' });
    // A cheap T-shirt still asks at least 1–2.
    expect(suggestedPrice(garment('d', { purchase: { price: 3, date: '2026-01-01' } }), 30, TODAY)).toEqual({ low: 1, high: 2, currency: 'EUR' });
    expect(suggestedPrice(garment('e', { purchase: undefined }), 0, TODAY)).toBeUndefined();
    expect(suggestedPrice(garment('f', { purchase: { price: 0 } }), 0, TODAY)).toBeUndefined();
    // Described as in good condition rather than like new: 30 % × 0.85 ≈ 15.29 → 13–18 €.
    expect(suggestedPrice(garment('a'), 3, TODAY, 'good')).toEqual({ low: 13, high: 18, currency: 'EUR' });
  });

  it('writes the ad without repeating the brand or the shop', () => {
    const ad = listingDraft(garment('a', { fit: 'small' }), 3, TODAY, translator('es'));
    expect(ad.title).toBe('Jersey de punto crudo Massimo Dutti talla M');
    expect(ad.description).toBe(['Como nueva, apenas usada.', 'Marca: Massimo Dutti', 'Talla: M (talla pequeño)', 'Color: Crudo', 'Tejido: Lana merino'].join('\n'));
    expect(ad.condition).toBe('like_new');
    expect(ad.price?.high).toBe(26);
  });

  it('keeps the brand out of a title that already has it, and names a different shop', () => {
    const g = garment('a', {
      name: 'Camisa Oxford Uniqlo',
      brand: 'UNIQLO',
      size: undefined,
      material: undefined,
      colors: [{ hex: '#A9C4E8', family: 'blue' }, { hex: '#9AB6DE', family: 'blue' }, { hex: '#FFFFFF', family: 'white' }],
      purchase: { price: 29.9, date: '2026-05-01', store: 'Zalando' },
    });
    const ad = listingDraft(g, 0, TODAY, translator('en'));
    expect(ad.title).toBe('Camisa Oxford Uniqlo');
    expect(ad.description).toBe(['New, never worn.', 'Brand: UNIQLO', 'Colour: Blue, White', 'Shop: Zalando'].join('\n'));
  });

  it('lets you choose the condition, and speaks every language', () => {
    expect(listingDraft(garment('a'), 0, TODAY, translator('es'), 'good').description.split('\n')[0]).toBe('En buen estado.');
    for (const locale of ['en', 'fr', 'it', 'de', 'pt'] as const) {
      const ad = listingDraft(garment('a', { fit: 'large' }), 8, TODAY, translator(locale));
      expect(ad.description.split('\n')).toHaveLength(5);
      expect(ad.title).toContain('M');
    }
  });
});
