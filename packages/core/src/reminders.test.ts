import { describe, expect, it } from 'vitest';

import { outfitForDay } from './outfits';
import { fixedForDay, keepPins, LAUNDRY_AT, OUTFIT_AT, planReminders, reminderTime, weatherAlert, type ReminderInput } from './reminders';
import { demoCloset } from './demo';
import type { WeatherSnapshot } from './types';

const day = (date: string, over: Partial<WeatherSnapshot> = {}): WeatherSnapshot => ({ date, tempMax: 18, tempMin: 10, precipitation: 10, condition: 'cloudy', ...over });
const base: ReminderInput = {
  today: '2026-12-09',
  now: 12 * 60,
  prefs: { laundry: true, outfit: true },
  basket: 0,
  forecast: [day('2026-12-09'), day('2026-12-10'), day('2026-12-11')],
  log: {},
};

describe('weather alerts', () => {
  it('flags storms, snow, rain, cold, heat and sudden drops; ordinary days pass', () => {
    expect(weatherAlert(day('d', { condition: 'storm' }))).toBe('storm');
    expect(weatherAlert(day('d', { condition: 'snow', tempMax: 1 }))).toBe('snow');
    expect(weatherAlert(day('d', { precipitation: 70 }))).toBe('rain');
    expect(weatherAlert(day('d', { condition: 'rain', precipitation: 45 }))).toBe('rain');
    expect(weatherAlert(day('d', { tempMax: 4, tempMin: -2 }))).toBe('cold');
    expect(weatherAlert(day('d', { tempMax: 35, tempMin: 22 }))).toBe('heat');
    expect(weatherAlert(day('d', { tempMax: 11, tempMin: 4 }), day('c', { tempMax: 20, tempMin: 12 }))).toBe('drop');
    expect(weatherAlert(day('d'), day('c'))).toBeNull();
  });
});

describe('planReminders', () => {
  it('nothing to say on an ordinary day with a light basket', () => {
    expect(planReminders(base).reminders).toEqual([]);
  });

  it('laundry: this evening, or tomorrow once 19:00 has passed', () => {
    const noon = planReminders({ ...base, basket: 9 });
    expect(noon.reminders).toEqual([{ kind: 'laundry', date: '2026-12-09', at: LAUNDRY_AT, count: 9 }]);
    expect(noon.log).toEqual({ laundryPending: '2026-12-09', laundryLast: undefined });
    const night = planReminders({ ...base, basket: 9, now: 20 * 60 });
    expect(night.reminders[0]!.date).toBe('2026-12-10');
  });

  it('laundry: waits three days after the last one fired, and forgets one that was cancelled', () => {
    // Last night's reminder fired; the basket is still full.
    const next = planReminders({ ...base, today: '2026-12-10', basket: 10, log: { laundryPending: '2026-12-09' } });
    expect(next.reminders[0]!.date).toBe('2026-12-12');
    expect(next.log.laundryLast).toBe('2026-12-09');
    // Emptied the basket before it fired: nothing scheduled, nothing counted.
    const emptied = planReminders({ ...base, basket: 2, log: { laundryPending: '2026-12-09' } });
    expect(emptied.reminders).toEqual([]);
    expect(emptied.log).toEqual({ laundryPending: undefined, laundryLast: undefined });
  });

  it('outfit: the next morning with notable weather', () => {
    const rainy = { ...base, forecast: [day('2026-12-09'), day('2026-12-10', { precipitation: 80, condition: 'rain' as const })] };
    expect(planReminders(rainy).reminders).toMatchObject([{ kind: 'outfit', date: '2026-12-10', at: OUTFIT_AT, alert: 'rain' }]);
    // Before 7:30 it's about today.
    const early = { ...base, now: 6 * 60, forecast: [day('2026-12-09', { condition: 'snow', tempMax: 1 })] };
    expect(planReminders(early).reminders).toMatchObject([{ kind: 'outfit', date: '2026-12-09', alert: 'snow' }]);
    expect(planReminders({ ...rainy, prefs: { laundry: true, outfit: false } }).reminders).toEqual([]);
  });

  it('turns a reminder into a local time', () => {
    const at = reminderTime({ date: '2026-12-10', at: OUTFIT_AT });
    expect([at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), at.getMinutes()]).toEqual([2026, 11, 10, 7, 30]);
  });
});

describe('outfitForDay', () => {
  const garments = demoCloset('2026-12-09');
  const ctx = { date: '2026-12-10', seed: 3 };

  it('keeps fixed garments while they are clean, else suggests', () => {
    const suggested = outfitForDay(garments, ctx)!;
    expect(suggested.garmentIds.length).toBeGreaterThan(1);
    const clean = garments.filter((g) => g.status === 'available' || g.status === 'worn');
    const fixed = clean.slice(0, 2).map((g) => g.id);
    expect(outfitForDay(garments, ctx, fixed)!.garmentIds.sort()).toEqual([...fixed].sort());
    const dirty = garments.find((g) => g.status === 'basket');
    if (dirty) expect(outfitForDay(garments, ctx, [...fixed, dirty.id])!.garmentIds).toEqual(suggested.garmentIds);
    expect(outfitForDay(garments, ctx, ['missing'])!.garmentIds).toEqual(suggested.garmentIds);
  });
});

describe('pins and fixed outfits', () => {
  const pins = [
    { date: '2026-12-09', garmentIds: ['a', 'b'] },
    { date: '2026-12-10', garmentIds: ['c', 'd'] },
    { date: '2026-12-11', garmentIds: ['e', 'f'] },
  ];
  it('keeps today’s pin after its reminder fired and the one being scheduled', () => {
    expect(keepPins(pins, '2026-12-09', 12 * 60, '2026-12-10').map((p) => p.date)).toEqual(['2026-12-09', '2026-12-10']);
    expect(keepPins(pins, '2026-12-09', 6 * 60).map((p) => p.date)).toEqual([]);
  });
  it('plan first, then the pin, nothing after asking for another', () => {
    const plan = [{ date: '2026-12-10', garmentIds: ['p', 'q'] }];
    expect(fixedForDay('2026-12-10', plan, pins)).toEqual(['p', 'q']);
    expect(fixedForDay('2026-12-09', plan, pins)).toEqual(['a', 'b']);
    expect(fixedForDay('2026-12-10', plan, pins, '2026-12-10')).toBeUndefined();
    expect(fixedForDay('2026-12-12', plan, pins)).toBeUndefined();
  });
});
