import { describe, expect, it } from 'vitest';

import { mainCurrency, moneyStats, periodStart, wearStats } from './insights';
import { retire } from './resale';
import type { Garment, WearLog } from './types';

const TODAY = '2026-12-11';

const garment = (id: string, over: Partial<Garment> = {}): Garment => ({
  id,
  name: `Prenda ${id}`,
  category: 'tshirt',
  brand: 'Zara',
  colors: [{ hex: '#1F2A44', family: 'navy' }],
  pattern: 'solid',
  seasons: ['spring', 'summer', 'autumn', 'winter'],
  formality: 1,
  styles: ['minimal'],
  purchase: { price: 20, currency: 'EUR', date: '2025-06-01' },
  status: 'available',
  wearsSinceWash: 0,
  visibility: 'friends',
  createdAt: '2025-06-01T10:00:00.000Z',
  updatedAt: '2025-06-01T10:00:00.000Z',
  ...over,
});

let n = 0;
const log = (date: string, ...garmentIds: string[]): WearLog => ({ id: `log${n++}`, date, garmentIds });

describe('periodStart', () => {
  it('counts today as the last day of the period', () => {
    expect(periodStart('month', TODAY)).toBe('2026-11-12');
    expect(periodStart('quarter', TODAY)).toBe('2026-09-13');
    expect(periodStart('year', TODAY)).toBe('2025-12-12');
    expect(periodStart('all', TODAY)).toBeUndefined();
  });
});

describe('wearStats', () => {
  const closet = [
    garment('a', { category: 'jeans', brand: 'Levi’s', colors: [{ hex: '#3B5B8C', family: 'denim' }] }),
    garment('b'),
    garment('c', { brand: 'ZARA', colors: [{ hex: '#FFFFFF', family: 'white' }] }),
    garment('d', { category: 'sneakers', brand: undefined, colors: [{ hex: '#FFFFFF', family: 'white' }] }),
    garment('e'),
  ];

  it('counts days, wears and what was worn in the period only', () => {
    const logs = [log('2026-12-10', 'a', 'b', 'd'), log('2026-12-01', 'a', 'c'), log('2026-10-01', 'e'), log('2026-12-12', 'e')];
    const s = wearStats(closet, logs, TODAY, periodStart('month', TODAY));
    expect(s).toMatchObject({ days: 2, wears: 5, owned: 5, worn: 4 });
    expect(s.slots).toEqual([
      { slot: 'top', owned: 3, worn: 2, wears: 2 },
      { slot: 'bottom', owned: 1, worn: 1, wears: 2 },
      { slot: 'shoes', owned: 1, worn: 1, wears: 1 },
    ]);
    // The closet's order: most owned first, then most worn (white and navy own two each).
    expect(s.colours.map((c) => [c.family, c.owned, c.wears])).toEqual([
      ['white', 2, 2],
      ['navy', 2, 1],
      ['denim', 1, 2],
    ]);
    // "Zara" and "ZARA" are one brand; a garment without a brand is in none; a tie goes by name.
    expect(s.brands).toEqual([
      { brand: 'Levi’s', owned: 1, wears: 2 },
      { brand: 'Zara', owned: 3, wears: 2 },
    ]);
  });

  it('leaves out clothes that left the closet and repeated ids', () => {
    const s = wearStats(closet, [log('2026-12-10', 'a', 'a', 'gone'), log('2026-12-09', 'gone')], TODAY);
    expect(s).toMatchObject({ days: 1, wears: 1, worn: 1 });
  });

  it('finds the few garments that make most of what you wear, once there is enough to tell', () => {
    const many = Array.from({ length: 10 }, (_, i) => garment(`g${i}`));
    const logs: WearLog[] = [];
    // g0 and g1 eight times each, g2 to g5 once: 20 wears, 80 % reached with g0, g1 and two more.
    for (let d = 1; d <= 8; d++) logs.push(log(`2026-11-${String(10 + d)}`, 'g0', 'g1'));
    for (let i = 2; i <= 5; i++) logs.push(log(`2026-10-0${i}`, `g${i}`));
    const s = wearStats(many, logs, TODAY);
    expect(s.wears).toBe(20);
    expect(s.core).toEqual({ garments: 2, share: 0.2 });
    expect(wearStats(many, logs.slice(1), TODAY).core).toBeUndefined();
  });
});

describe('moneyStats', () => {
  it('adds up the last twelve months, sold clothes included, in the main currency', () => {
    const closet = [
      garment('a', { purchase: { price: 30, currency: 'EUR', date: '2026-12-02' } }),
      garment('b', { purchase: { price: 19.95, currency: 'EUR', date: '2026-01-15' } }),
      garment('c', { purchase: { price: 100, currency: 'USD', date: '2026-05-01' } }),
      garment('d', { purchase: { price: 50, currency: 'EUR', date: '2025-12-31' } }),
    ];
    const sold = retire(garment('s', { purchase: { price: 40, currency: 'EUR', date: '2026-03-03' } }), { date: '2026-11-20', reason: 'sold', price: 25 });
    const m = moneyStats(closet, [sold], [], TODAY);
    expect(m.currency).toBe('EUR');
    expect(m.months.map((x) => x.month)).toEqual(['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect(m.months[0]).toEqual({ month: '2026-01', spent: 19.95, bought: 1 });
    expect(m.months[2]).toEqual({ month: '2026-03', spent: 40, bought: 1 });
    expect(m.months[11]).toEqual({ month: '2026-12', spent: 30, bought: 1 });
    expect(m).toMatchObject({ spent: 89.95, bought: 3, recovered: 25 });
  });

  it('crosses the year when the twelve months do', () => {
    expect(moneyStats([], [], [], '2026-03-31').months.map((x) => x.month).slice(0, 3)).toEqual(['2025-04', '2025-05', '2025-06']);
  });

  it('ranks what pays off and what costs too much per wear, giving new clothes time', () => {
    const closet = [
      garment('cheap', { purchase: { price: 10, date: '2025-01-01' } }),
      garment('good', { purchase: { price: 90, date: '2025-01-01' } }),
      garment('unworn', { purchase: { price: 120, date: '2025-01-01' } }),
      garment('new', { purchase: { price: 300, date: '2026-12-01' } }),
      garment('twice', { purchase: { price: 40, date: '2025-01-01' } }),
      garment('noprice', { purchase: undefined }),
    ];
    const logs = [
      ...Array.from({ length: 10 }, (_, i) => log(`2026-0${(i % 9) + 1}-1${i % 10}`, 'cheap', 'good')),
      log('2026-11-01', 'twice'),
      log('2026-11-02', 'twice'),
    ];
    const m = moneyStats(closet, [], logs, TODAY);
    expect(m.best.map((v) => [v.garment.id, v.wears, v.costPerWear])).toEqual([
      ['cheap', 10, 1],
      ['good', 10, 9],
    ]);
    expect(m.worst.map((v) => [v.garment.id, v.costPerWear])).toEqual([
      ['unworn', 120],
      ['twice', 20],
    ]);
  });

  it('prices what the clean-out review would ask about', () => {
    const closet = [
      garment('old', { purchase: { price: 45.5, date: '2025-01-01' } }),
      garment('kept', { purchase: { price: 60, date: '2025-01-01' }, keepUntil: '2027-01-01' }),
      garment('worn', { purchase: { price: 10, date: '2025-01-01' } }),
    ];
    const m = moneyStats(closet, [], [log('2026-12-01', 'worn')], TODAY);
    expect(m.idle.garments.map((g) => g.id)).toEqual(['old']);
    expect(m.idle.value).toBe(45.5);
  });

  it('picks the currency most prices use', () => {
    expect(mainCurrency([])).toBe('EUR');
    expect(mainCurrency([garment('a', { purchase: { price: 1, currency: 'GBP' } }), garment('b', { purchase: { price: 1, currency: 'GBP' } }), garment('c')])).toBe('GBP');
  });
});
