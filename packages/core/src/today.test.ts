import { describe, expect, it } from 'vitest';

import { demoCloset } from './demo';
import { outfitForDay } from './outfits';
import { indexWears } from './stats';
import { computeStyleDNA } from './style';
import { lookForDay, type DayLookInput } from './today';
import type { WeatherSnapshot } from './types';

const today = '2026-12-10';
const garments = demoCloset(today);
const weather: WeatherSnapshot = { date: today, tempMin: 6, tempMax: 13, precipitation: 10, condition: 'cloudy' };
const base: DayLookInput = { date: today, garments, wearLogs: [], plan: [], pins: [], seed: 3, weather };

describe('lookForDay', () => {
  it("is the Today screen's suggestion when nothing is logged", () => {
    const expected = outfitForDay(garments, { date: today, weather, seed: 3, lastWorn: indexWears([]).last, preferredStyles: [computeStyleDNA(garments).primary] });
    expect(lookForDay(base)).toEqual({ worn: false, garmentIds: expected!.garmentIds });
  });

  it('shows what you logged for the day, without garments you have since removed', () => {
    const [a, b] = garments;
    const look = lookForDay({ ...base, wearLogs: [{ id: 'w1', date: today, garmentIds: [a!.id, 'gone', b!.id] }] });
    expect(look).toEqual({ worn: true, garmentIds: [a!.id, b!.id] });
  });

  it('prefers the planned outfit, then the one a reminder announced, until you shuffle', () => {
    const planned = lookForDay(base)!.garmentIds;
    const other = lookForDay({ ...base, seed: 99 })!.garmentIds;
    expect(other).not.toEqual(planned);
    expect(lookForDay({ ...base, seed: 99, plan: [{ date: today, garmentIds: planned }] })!.garmentIds).toEqual(planned);
    expect(lookForDay({ ...base, seed: 99, pins: [{ date: today, garmentIds: planned }] })!.garmentIds).toEqual(planned);
    expect(lookForDay({ ...base, seed: 99, pins: [{ date: today, garmentIds: planned }], shuffledOn: today })!.garmentIds).toEqual(other);
  });

  it('has nothing to show for an empty closet', () => {
    expect(lookForDay({ ...base, garments: [] })).toBeNull();
  });
});
