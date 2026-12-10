import { describe, expect, it } from 'vitest';

import { addDays, demoCloset } from './demo';
import type { Garment, WearLog } from './types';
import { closetWrapped, wrappedYear, WRAPPED_MIN_DAYS } from './wrapped';

const today = '2026-12-10';

function garment(id: string, category: Garment['category'], family: Garment['colors'][number]['family'], price: number | undefined, bought: string, extra: Partial<Garment> = {}): Garment {
  const base = demoCloset(today)[0]!;
  return {
    ...base,
    id,
    name: id,
    category,
    colors: [{ hex: '#000000', family }],
    styles: ['minimal'],
    status: 'available',
    purchase: price === undefined ? undefined : { price, currency: 'EUR', date: bought },
    createdAt: `${bought}T10:00:00.000Z`,
    ...extra,
  };
}

const closet = [
  garment('tee', 'tshirt', 'white', 20, '2025-03-01'),
  garment('shirt', 'shirt', 'navy', 60, '2025-03-01'),
  garment('jeans', 'jeans', 'denim', 90, '2024-01-10'),
  garment('sneakers', 'sneakers', 'black', 140, '2024-01-10'),
  garment('cap', 'cap', 'red', 30, '2026-02-01'),
  garment('coat', 'coat', 'brown', 300, '2026-10-01'),
  garment('suit', 'trousers', 'grey', 250, '2023-05-01'),
  garment('lent', 'jacket', 'olive', 120, '2023-05-01', { status: 'lent' }),
  garment('new', 'sweater', 'green', 70, '2026-12-01'),
];

/** One log per day from `from`, cycling through the outfits given. */
function logs(from: string, count: number, outfits: string[][]): WearLog[] {
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(from, i);
    return { id: `l_${date}`, date, garmentIds: outfits[i % outfits.length]! };
  });
}

const year = [
  ...logs('2026-03-02', 4, [['tee', 'jeans', 'sneakers']]),
  ...logs('2026-11-01', 9, [['shirt', 'jeans', 'sneakers'], ['tee', 'jeans', 'sneakers', 'cap'], ['sneakers', 'shirt', 'jeans']]),
  { id: 'old', date: '2025-12-31', garmentIds: ['suit'] },
];

describe('closetWrapped', () => {
  it('needs a week of logged days in that year', () => {
    expect(closetWrapped(closet, logs('2026-11-01', WRAPPED_MIN_DAYS - 1, [['tee', 'jeans']]), 2026, today)).toBeNull();
    expect(closetWrapped(closet, logs('2025-11-01', 20, [['tee', 'jeans']]), 2026, today)).toBeNull();
    expect(closetWrapped(closet, logs('2026-11-01', WRAPPED_MIN_DAYS, [['tee', 'jeans']]), 2026, today)).not.toBeNull();
  });

  it('counts the days, the wears and the most worn garments of that year only', () => {
    const w = closetWrapped(closet, year, 2026, today)!;
    expect(w.year).toBe(2026);
    expect(w.through).toBe(today);
    expect(w.daysLogged).toBe(13);
    expect(w.wears).toBe(4 * 3 + 9 * 3 + 3);
    // Clothes only: the sneakers went out every day too.
    expect(w.topWorn).toEqual([
      { garmentId: 'jeans', wears: 13 },
      { garmentId: 'tee', wears: 7 },
      { garmentId: 'shirt', wears: 6 },
    ]);
    expect(w.worn).toBe(5);
    // The closet that year is everything bought by today; the suit was only worn last year.
    expect(w.closetSize).toBe(9);
    expect(w.closetShare).toBeCloseTo(5 / 9);
  });

  it('counts a garment once a day and ignores garments no longer in the closet', () => {
    const w = closetWrapped(closet, logs('2026-11-01', 7, [['tee', 'tee', 'gone', 'jeans']]), 2026, today)!;
    expect(w.wears).toBe(14);
    expect(w.topWorn.map((t) => t.garmentId)).toEqual(['jeans', 'tee']);
  });

  it('keeps the last version of a day logged twice', () => {
    const twice = [...logs('2026-11-01', 7, [['tee', 'jeans']]), { id: 'again', date: '2026-11-01', garmentIds: ['shirt', 'jeans'] }];
    const w = closetWrapped(closet, twice, 2026, today)!;
    expect(w.daysLogged).toBe(7);
    expect(w.topWorn.find((t) => t.garmentId === 'shirt')?.wears).toBe(1);
  });

  it('finds the best value among garments worn three times or more', () => {
    const w = closetWrapped(closet, year, 2026, today)!;
    // Tee: 20 € over 7 wears; jeans 90/13; sneakers 140/13; shirt 60/6.
    expect(w.bestValue).toEqual({ garmentId: 'tee', wears: 7, costPerWear: 20 / 7 });
    const unpriced = closet.map((g) => ({ ...g, purchase: undefined }));
    expect(closetWrapped(unpriced, year, 2026, today)!.bestValue).toBeNull();
  });

  it('picks the colour worn the most, leaving out shoes and accessories', () => {
    const w = closetWrapped(closet, year, 2026, today)!;
    expect(w.colour).toEqual({ family: 'denim', share: 13 / (13 + 7 + 6) });
  });

  it('finds the longest run of logged days and the busiest month', () => {
    const w = closetWrapped(closet, [...year, ...logs('2026-01-30', 3, [['tee', 'jeans']])], 2026, today)!;
    expect(w.longestStreak).toEqual({ days: 9, from: '2026-11-01', to: '2026-11-09' });
    expect(w.busiestMonth).toEqual({ month: 11, days: 9 });
    const shortRuns = closetWrapped(closet, logs('2026-01-30', 7, [['tee', 'jeans']]), 2026, today)!;
    expect(shortRuns.longestStreak).toEqual({ days: 7, from: '2026-01-30', to: '2026-02-05' });
    expect(shortRuns.busiestMonth).toEqual({ month: 2, days: 5 });
    expect(shortRuns.perMonth).toEqual([2, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('finds the outfit repeated the most, whatever order it was logged in, as it was first logged', () => {
    // Shirt, jeans and sneakers, logged in two orders, three times each; the tee outfit only four.
    const w = closetWrapped(closet, year, 2026, today)!;
    expect(w.favouriteOutfit).toEqual({ garmentIds: ['shirt', 'jeans', 'sneakers'], times: 6 });
    const jeansFirst = closetWrapped(closet, logs('2026-11-01', 8, [['jeans', 'sneakers', 'shirt'], ['tee', 'jeans'], ['shirt', 'jeans', 'sneakers'], ['cap', 'tee', 'jeans']]), 2026, today)!;
    expect(jeansFirst.favouriteOutfit).toEqual({ garmentIds: ['jeans', 'sneakers', 'shirt'], times: 4 });
    expect(closetWrapped(closet, logs('2026-11-01', 7, [['tee']]), 2026, today)!.favouriteOutfit).toBeNull();
  });

  it('lists what had its chance and stayed in the closet, most expensive first', () => {
    const w = closetWrapped(closet, year, 2026, today)!;
    // The coat came in October (over 60 days ago); the sweater only ten days ago; the jacket is lent.
    expect(w.forgotten).toEqual(['coat', 'suit']);
  });

  it('adds up what came into the closet that year', () => {
    const w = closetWrapped(closet, year, 2026, today)!;
    expect(w.added).toEqual({ count: 3, spent: 30 + 300 + 70 });
  });

  it('tells a finished year up to 31 December', () => {
    const w = closetWrapped(closet, logs('2025-12-20', 15, [['tee', 'jeans']]), 2025, '2026-01-15')!;
    expect(w.through).toBe('2025-12-31');
    expect(w.daysLogged).toBe(12);
  });

  it('describes the style of what was worn', () => {
    const sporty = closet.map((g) => (g.id === 'tee' || g.id === 'jeans' ? { ...g, styles: ['sporty' as const], formality: 1 as const } : g));
    expect(closetWrapped(sporty, logs('2026-11-01', 7, [['tee', 'jeans']]), 2026, today)!.style).toBe('sporty');
  });
});

describe('wrappedYear', () => {
  it('looks back on last year during January and on this year after', () => {
    expect(wrappedYear('2027-01-20')).toBe(2026);
    expect(wrappedYear('2026-02-01')).toBe(2026);
    expect(wrappedYear('2026-12-10')).toBe(2026);
  });
});
