import { describe, expect, it } from 'vitest';

import { demoCloset } from './demo';
import { coverGarment, earliestDiaryMonth, monthGrid, monthOf, monthSummary, sameOutfitDays, shiftMonth, withDayWorn } from './diary';
import type { WearLog } from './types';

const log = (date: string, garmentIds: string[], id = `l_${date}`): WearLog => ({ id, date, garmentIds });

describe('months', () => {
  it('moves across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-03', -14)).toBe('2025-01');
    expect(shiftMonth('2026-05', 0)).toBe('2026-05');
    expect(monthOf('2026-12-10')).toBe('2026-12');
  });

  it('lays a month out in weeks from Monday', () => {
    // 1 December 2026 is a Tuesday.
    const weeks = monthGrid('2026-12');
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(weeks[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });

  it('handles months that start on a Monday or end on a Sunday, and leap years', () => {
    // February 2027 starts on a Monday and ends on a Sunday: exactly four weeks.
    expect(monthGrid('2027-02')).toHaveLength(4);
    expect(monthGrid('2027-02')[0]![0]).toBe('2027-02-01');
    expect(monthGrid('2028-02').flat().filter(Boolean)).toHaveLength(29);
    // March 2026 starts on a Sunday: six rows.
    expect(monthGrid('2026-03')).toHaveLength(6);
  });

  it('opens a year back, or further if something older was logged', () => {
    expect(earliestDiaryMonth([], '2026-12-10')).toBe('2025-12');
    expect(earliestDiaryMonth([log('2026-11-02', ['a'])], '2026-12-10')).toBe('2025-12');
    expect(earliestDiaryMonth([log('2024-06-30', ['a']), log('2026-11-02', ['a'])], '2026-12-10')).toBe('2024-06');
  });
});

describe('withDayWorn', () => {
  const logs = [log('2026-12-01', ['a', 'b']), log('2026-12-02', ['c'])];

  it('logs a day that had nothing', () => {
    expect(withDayWorn(logs, '2026-11-30', ['a', 'c'], 'new')).toContainEqual({ id: 'new', date: '2026-11-30', garmentIds: ['a', 'c'], outfitId: undefined });
  });

  it('replaces a day and keeps its id, without repeating a garment', () => {
    const next = withDayWorn(logs, '2026-12-01', ['c', 'c', 'd'], 'new');
    expect(next).toHaveLength(2);
    expect(next.find((l) => l.date === '2026-12-01')).toEqual({ id: 'l_2026-12-01', date: '2026-12-01', garmentIds: ['c', 'd'], outfitId: undefined });
  });

  it('removes a day when nothing is left', () => {
    expect(withDayWorn(logs, '2026-12-02', [], 'new')).toEqual([logs[0]]);
    expect(withDayWorn(logs, '2026-12-05', [], 'new')).toEqual(logs);
  });
});

describe('sameOutfitDays', () => {
  const logs = [
    log('2026-11-03', ['b', 'a']),
    log('2026-11-10', ['a', 'b', 'c']),
    log('2026-11-20', ['a', 'b']),
    log('2026-12-01', ['a', 'b']),
    log('2026-12-02', ['a']),
    log('2026-12-03', ['a']),
  ];

  it('finds the other days with exactly the same pieces, latest first', () => {
    expect(sameOutfitDays(logs, '2026-12-01')).toEqual(['2026-11-20', '2026-11-03']);
    expect(sameOutfitDays(logs, '2026-11-10')).toEqual([]);
  });

  it('says nothing about a single piece or a day without a log', () => {
    expect(sameOutfitDays(logs, '2026-12-02')).toEqual([]);
    expect(sameOutfitDays(logs, '2026-12-25')).toEqual([]);
  });
});

describe('monthSummary', () => {
  it('counts the days and the different garments of that month only', () => {
    const logs = [log('2026-11-30', ['x']), log('2026-12-01', ['a', 'b']), log('2026-12-02', ['a', 'c']), log('2027-01-01', ['z'])];
    expect(monthSummary(logs, '2026-12')).toEqual({ days: 2, garments: 3 });
    expect(monthSummary(logs, '2026-10')).toEqual({ days: 0, garments: 0 });
  });
});

describe('coverGarment', () => {
  it('shows the dress, else the top, else the coat', () => {
    const closet = demoCloset('2026-12-10');
    const of = (category: string) => closet.find((g) => g.category === category)!;
    expect(coverGarment([of('sneakers'), of('jeans'), of('coat'), of('tshirt')])?.category).toBe('tshirt');
    expect(coverGarment([of('sneakers'), of('jeans'), of('coat')])?.category).toBe('coat');
    expect(coverGarment([of('cap'), of('sneakers')])?.category).toBe('sneakers');
    expect(coverGarment([])).toBeUndefined();
  });
});
