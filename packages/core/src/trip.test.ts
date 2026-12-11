import { afterEach, describe, expect, it, vi } from 'vitest';

import { demoCloset } from './demo';
import { slotOf } from './taxonomy';
import { mergeTrip, mergeWeekPlan, packTrip, parseTrip, tripDates, tripToRow, withoutTripDays, withTripDays, type Trip, type TripDay } from './trip';
import type { Garment, PlannedDay, WeatherSnapshot } from './types';
import { distinctPlaces, fetchTripWeather, mergePlaces, parsePlaces, parseTripWeather, placeSearchUrl, placeUrl, rainChance, sameDayLastYear, searchPlaces, tripWeatherRequests } from './weather';

const today = '2026-12-10';
const closet = demoCloset(today);
const byId = new Map(closet.map((g) => [g.id, g]));

function days(count: number, weather: Omit<WeatherSnapshot, 'date'>, start = '2027-01-08'): TripDay[] {
  return tripDates(start, count).map((date) => ({ date, weather: { date, ...weather } }));
}

const mild = { tempMin: 9, tempMax: 16, precipitation: 10, condition: 'cloudy' as const };
const slots = (ids: string[]) => ids.map((id) => slotOf(byId.get(id)!.category));
const packedIn = (pack: { garmentId: string }[], slot: string) => pack.filter((p) => slotOf(byId.get(p.garmentId)!.category) === slot).length;

describe('tripDates', () => {
  it('lists consecutive days and keeps trips between one day and two weeks', () => {
    expect(tripDates('2027-02-27', 3)).toEqual(['2027-02-27', '2027-02-28', '2027-03-01']);
    expect(tripDates(today, 0)).toEqual([today]);
    expect(tripDates(today, 40)).toHaveLength(14);
  });
});

describe('packTrip', () => {
  it('dresses every day with a complete look', () => {
    const trip = packTrip(closet, days(5, mild));
    expect(trip.days.map((d) => d.date)).toEqual(tripDates('2027-01-08', 5));
    for (const day of trip.days) {
      const s = slots(day.garmentIds);
      expect(s.includes('onepiece') || (s.includes('top') && s.includes('bottom'))).toBe(true);
    }
  });

  it('packs a small suitcase: trousers, shoes and coats come back day after day', () => {
    const trip = packTrip(closet, days(6, mild));
    const outfitPieces = trip.days.reduce((n, d) => n + d.garmentIds.length, 0);
    expect(trip.pack.reduce((n, p) => n + p.days, 0)).toBe(outfitPieces);
    expect(trip.pack.length).toBeLessThan(outfitPieces * 0.7);
    expect(packedIn(trip.pack, 'bottom')).toBeLessThanOrEqual(2);
    expect(packedIn(trip.pack, 'shoes')).toBeLessThanOrEqual(2);
    expect(packedIn(trip.pack, 'outer')).toBeLessThanOrEqual(2);
    expect(trip.washOn).toEqual([]);
  });

  it('lists the suitcase by slot, outerwear first and the most worn first', () => {
    const { pack } = packTrip(closet, days(6, mild));
    const order = ['outer', 'top', 'onepiece', 'bottom', 'shoes', 'accessory'];
    const ranks = pack.map((p) => order.indexOf(slotOf(byId.get(p.garmentId)!.category)));
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    for (let i = 1; i < pack.length; i++) if (ranks[i] === ranks[i - 1]) expect(pack[i]!.days).toBeLessThanOrEqual(pack[i - 1]!.days);
  });

  it('dresses for the destination: a coat in the cold, no coat or boots in the heat', () => {
    const cold = packTrip(closet, days(4, { tempMin: -2, tempMax: 4, precipitation: 20, condition: 'snow' }));
    for (const day of cold.days) expect(slots(day.garmentIds)).toContain('outer');
    const hot = packTrip(closet, days(4, { tempMin: 24, tempMax: 33, precipitation: 0, condition: 'clear' }));
    const hotCategories = hot.pack.map((p) => byId.get(p.garmentId)!.category);
    expect(hotCategories).not.toContain('coat');
    expect(hotCategories).not.toContain('boots');
  });

  it("packs what's in the laundry today but not what's lent", () => {
    const lent = closet.find((g) => g.status === 'lent')!;
    const dirty = closet.filter((g) => slotOf(g.category) === 'top').map((g) => ({ ...g, status: 'basket' as const }));
    const others = closet.filter((g) => slotOf(g.category) !== 'top');
    const trip = packTrip([...dirty, ...others], days(3, mild));
    expect(trip.days.every((d) => d.garmentIds.length > 0)).toBe(true);
    expect(packTrip(closet, days(14, mild)).pack.map((p) => p.garmentId)).not.toContain(lent.id);
  });

  it('washes the suitcase on long trips instead of packing more than seven tops', () => {
    const trip = packTrip(closet, days(14, mild));
    expect(trip.days.every((d) => d.garmentIds.length > 0)).toBe(true);
    expect(packedIn(trip.pack, 'top') + packedIn(trip.pack, 'onepiece')).toBeLessThanOrEqual(7);
    expect(trip.washOn.length).toBeGreaterThan(0);
    expect(trip.washOn.every((d) => d >= '2027-01-08' && d < '2027-01-21')).toBe(true);
  });

  it('packs more only when the closet has no other way to dress a day', () => {
    const few: Garment[] = closet.filter((g) => g.category === 'tshirt').slice(0, 2);
    const jeans = closet.find((g) => g.category === 'jeans')!;
    const trip = packTrip([...few, jeans], days(5, mild));
    expect(trip.days.every((d) => d.garmentIds.length === 2)).toBe(true);
    expect(trip.washOn.length).toBeGreaterThan(0);
  });

  it('is the same suitcase every time for the same trip', () => {
    expect(packTrip(closet, days(5, mild), { seed: 3 })).toEqual(packTrip(closet, days(5, mild), { seed: 3 }));
  });

  it('leaves the days empty when the closet has nothing to wear', () => {
    const trip = packTrip([], days(2, mild));
    expect(trip.days.map((d) => d.garmentIds)).toEqual([[], []]);
    expect(trip.pack).toEqual([]);
  });
});

describe('trip days in the plan', () => {
  const week: PlannedDay[] = tripDates(today, 7).map((date) => ({ date, garmentIds: ['home'] }));
  const trip: PlannedDay[] = [
    { date: '2026-12-12', garmentIds: ['a'] },
    { date: '2026-12-13', garmentIds: [] },
    { date: '2026-12-20', garmentIds: ['b'] },
  ];

  it('puts the trip in the plan locked, over what was planned for those days', () => {
    const plan = withTripDays(week, trip, 'work');
    expect(plan.find((d) => d.date === '2026-12-12')).toEqual({ date: '2026-12-12', garmentIds: ['a'], occasion: 'work', locked: true });
    expect(plan.some((d) => d.date === '2026-12-13')).toBe(false);
    expect(plan.map((d) => d.date)).toEqual([...plan.map((d) => d.date)].sort());
  });

  it('keeps the trip when the week is planned again', () => {
    const plan = mergeWeekPlan(withTripDays([], trip), week, today);
    expect(plan.filter((d) => d.date === '2026-12-12')).toEqual([{ date: '2026-12-12', garmentIds: ['a'], occasion: undefined, locked: true }]);
    expect(plan.find((d) => d.date === '2026-12-20')?.garmentIds).toEqual(['b']);
    expect(plan.find((d) => d.date === '2026-12-11')?.garmentIds).toEqual(['home']);
  });

  it("drops a trip's days when it's cancelled, and leaves the rest of the plan", () => {
    const plan = withoutTripDays(withTripDays(week, trip), ['2026-12-12', '2026-12-13', '2026-12-20']);
    expect(plan.map((d) => d.date)).toEqual(week.map((d) => d.date).filter((d) => d !== '2026-12-12' && d !== '2026-12-13'));
  });
});

describe('trip weather', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('searches places in the app language', () => {
    expect(placeSearchUrl(' São Paulo ', 'es')).toBe('https://geocoding-api.open-meteo.com/v1/search?name=S%C3%A3o%20Paulo&count=6&language=es&format=json');
  });

  it('reads the places the geocoder finds, skipping incomplete ones', () => {
    const json = {
      results: [
        { name: 'París', admin1: 'Isla de Francia', country: 'Francia', latitude: 48.85, longitude: 2.35 },
        { name: 'Paris', admin1: '', country: 'Estados Unidos', latitude: 33.66, longitude: -95.56 },
        { name: 'Sin posición' },
      ],
    };
    expect(parsePlaces(json)).toEqual([
      { name: 'París', region: 'Isla de Francia', country: 'Francia', latitude: 48.85, longitude: 2.35 },
      { name: 'Paris', region: undefined, country: 'Estados Unidos', latitude: 33.66, longitude: -95.56 },
    ]);
    expect(parsePlaces({ generationtime_ms: 0.4 })).toEqual([]);
  });

  /** A geocoder answer: [id, name, country, population]. */
  const answer = (...rows: [number, string, string, number][]) => ({
    results: rows.map(([id, name, country, population]) => ({ id, name, country, population, latitude: 1, longitude: 2 })),
  });
  const villages = answer([1, 'Lisboa', 'Mosambik', 0], [2, 'Lisboa', 'Mosambik', 0], [3, 'Lisboa', 'Kolumbien', 0]);

  it('finds a place typed by its local name in another language, before villages of the same name', () => {
    const found = mergePlaces(villages, [answer([2267057, 'Lisboa', 'Portugal', 517802], [1, 'Lisboa', 'Moçambique', 0])]);
    expect(found.map((f) => [f.place.name, f.place.country, f.foreign])).toEqual([
      ['Lisboa', 'Portugal', true],
      ['Lisboa', 'Mosambik', false],
      ['Lisboa', 'Mosambik', false],
      ['Lisboa', 'Kolumbien', false],
    ]);
  });

  it('keeps the geocoder order in the app language and its names on a tie', () => {
    const valencia = answer([10, 'Valencia', 'España', 824340], [11, 'Valencia', 'Venezuela', 1619470]);
    const found = mergePlaces(valencia, [answer([11, 'Valencia', 'Venezuela', 1619470], [12, 'Valence', 'France', 0])]);
    expect(found.map((f) => f.place.country)).toEqual(['España', 'Venezuela', 'France']);
    expect(mergePlaces(answer(...Array.from({ length: 9 }, (_, i): [number, string, string, number] => [i, 'X', 'Y', 0])), []).length).toBe(6);
  });

  it('asks in every language at once and names what it found in the app language', async () => {
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(url);
      const lang = new URL(url).searchParams.get('language');
      if (url.startsWith('https://geocoding-api.open-meteo.com/v1/get')) return Response.json({ id: 2761369, name: 'Viena', admin1: 'Viena', country: 'Austria', latitude: 48.2, longitude: 16.37 });
      if (lang === 'de') return Response.json(answer([2761369, 'Wien', 'Österreich', 1691468]));
      if (lang === 'fr') return new Response('busy', { status: 503 });
      return Response.json(answer([4414672, 'Wien', 'Estados Unidos', 0]));
    });
    const places = await searchPlaces('Wien', 'es');
    expect(places.map((p) => `${p.name}, ${p.country}`)).toEqual(['Viena, Austria', 'Wien, Estados Unidos']);
    expect(asked.filter((u) => u.includes('/search')).map((u) => new URL(u).searchParams.get('language'))).toEqual(['es', 'en', 'fr', 'it', 'de', 'pt']);
    expect(asked).toContain(placeUrl(2761369, 'es'));
  });

  it('shows a place once even when the geocoder has it twice', () => {
    const wiene = { name: 'Wiene', region: 'Overijssel', country: 'Holanda', latitude: 52.3, longitude: 6.5 };
    const vienna = { name: 'Viena', region: 'Viena', country: 'Austria', latitude: 48.2, longitude: 16.4 };
    expect(distinctPlaces([vienna, wiene, { ...wiene, latitude: 52.31 }, { ...wiene, country: 'Bélgica' }])).toEqual([vienna, wiene, { ...wiene, country: 'Bélgica' }]);
    expect(distinctPlaces(Array.from({ length: 9 }, (_, i) => ({ ...wiene, name: `Wiene ${i}` })))).toHaveLength(6);
  });

  it('fails only when the app language search fails', async () => {
    vi.stubGlobal('fetch', async () => new Response('down', { status: 500 }));
    await expect(searchPlaces('Wien', 'es')).rejects.toThrow('500');
    expect(await searchPlaces('W', 'es')).toEqual([]);
  });

  it('uses the forecast for the next 16 days and last year for later dates', () => {
    const dates = tripDates('2026-12-24', 3);
    const [forecast, typical] = tripWeatherRequests({ latitude: 48.8566, longitude: 2.3522 }, dates, today);
    expect(forecast).toMatchObject({ typical: false, dates: ['2026-12-24', '2026-12-25'] });
    expect(forecast!.url).toContain('api.open-meteo.com/v1/forecast?latitude=48.9&longitude=2.4');
    expect(forecast!.url).toContain('start_date=2026-12-24&end_date=2026-12-25');
    expect(typical).toMatchObject({ typical: true, dates: ['2026-12-26'] });
    expect(typical!.url).toContain('archive-api.open-meteo.com/v1/archive?');
    expect(typical!.url).toContain('start_date=2025-12-26&end_date=2025-12-26');
    expect(tripWeatherRequests({ latitude: 0, longitude: 0 }, tripDates(today, 3), today)).toHaveLength(1);
  });

  it('turns both answers into trip days', () => {
    const dates = ['2027-02-28', '2027-03-01'];
    const forecast = { daily: { time: dates, weather_code: [61, 0], temperature_2m_max: [8.6, 12.2], temperature_2m_min: [1.4, null], precipitation_probability_max: [80, 5] } };
    expect(parseTripWeather(forecast, { url: '', typical: false, dates })).toEqual([
      { date: '2027-02-28', tempMax: 9, tempMin: 1, precipitation: 80, condition: 'rain', typical: false },
    ]);
    const archive = { daily: { time: ['2027-02-28'], weather_code: [3], temperature_2m_max: [10], temperature_2m_min: [2], precipitation_sum: [0.6] } };
    expect(parseTripWeather(archive, { url: '', typical: true, dates: ['2028-02-29'] })).toEqual([
      { date: '2028-02-29', tempMax: 10, tempMin: 2, precipitation: 55, condition: 'cloudy', typical: true },
    ]);
    expect(parseTripWeather({}, { url: '', typical: true, dates })).toEqual([]);
  });

  describe('fetching', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("fills the forecast days that come back empty with last year's weather", async () => {
      const urls: string[] = [];
      vi.stubGlobal('fetch', async (url: string) => {
        urls.push(url);
        const daily = url.includes('archive')
          ? { time: ['2025-12-25'], weather_code: [3], temperature_2m_max: [7], temperature_2m_min: [2], precipitation_sum: [0] }
          : { time: ['2026-12-24', '2026-12-25'], weather_code: [2, null], temperature_2m_max: [9, null], temperature_2m_min: [4, null], precipitation_probability_max: [20, null] };
        return new Response(JSON.stringify({ daily }));
      });
      const days = await fetchTripWeather({ latitude: 51.5, longitude: -0.1 }, ['2026-12-24', '2026-12-25'], today);
      expect(days.map((d) => [d.date, d.tempMax, d.typical])).toEqual([
        ['2026-12-24', 9, false],
        ['2026-12-25', 7, true],
      ]);
      expect(urls[1]).toContain('start_date=2025-12-25&end_date=2025-12-25');
    });

    it('rejects when offline', async () => {
      vi.stubGlobal('fetch', async () => {
        throw new TypeError('Network request failed');
      });
      await expect(fetchTripWeather({ latitude: 0, longitude: 0 }, [today], today)).rejects.toThrow();
    });
  });

  it('dates a year back, 29 February included', () => {
    expect(sameDayLastYear('2027-07-15')).toBe('2026-07-15');
    expect(sameDayLastYear('2028-02-29')).toBe('2027-02-28');
  });

  it('dresses for rain when last year it rained that day', () => {
    expect([0, 0.1, 0.5, 2, 12].map(rainChance)).toEqual([5, 30, 55, 80, 80]);
  });
});

describe('the trip on every phone', () => {
  const lisbon = { name: 'Lisboa', region: 'Lisboa', country: 'Portugal', latitude: 38.72, longitude: -9.14 };
  const weather = tripDates('2027-01-08', 3).map((date) => ({ date, tempMin: 9, tempMax: 16, precipitation: 10, condition: 'cloudy' as const, typical: false }));
  const plan = packTrip(closet, weather.map((w) => ({ date: w.date, weather: w })), { occasion: 'travel' });
  const trip: Trip = { place: lisbon, startDate: '2027-01-08', occasion: 'travel', weather, plan, packed: [plan.pack[0]!.garmentId] };
  /** As it comes back from the server: JSON, keys in whatever order. */
  const stored = (t: unknown) => JSON.parse(JSON.stringify(t)) as unknown;

  it('travels as one row and reads back the same', () => {
    const row = tripToRow(trip, 'u1');
    expect(row.owner_id).toBe('u1');
    expect(parseTrip(stored(row.trip))).toEqual(trip);
    expect(tripToRow(null, 'u1').trip).toBeNull();
  });

  it('refuses what is not a trip it can read, and drops unknown fields', () => {
    for (const broken of [null, 'trip', [], { ...trip, place: { name: 'X' } }, { ...trip, startDate: '8/1/2027' }, { ...trip, occasion: 'gala' }, { ...trip, occasion: 'toString' }, { ...trip, packed: [1] }, { ...trip, weather: [{ ...weather[0], condition: 'hail' }] }, { ...trip, plan: { ...plan, days: Array(20).fill(plan.days[0]) } }]) {
      expect(parseTrip(stored(broken))).toBeUndefined();
    }
    expect(parseTrip(stored({ ...trip, colour: 'blue', place: { ...lisbon, population: 545000 } }))).toEqual(trip);
  });

  it('merges a pull: unsent changes win, a missing row uploads, a cleared one clears', () => {
    const packedMore = { ...trip, packed: [...trip.packed, plan.pack[1]!.garmentId] };
    expect(mergeTrip(packedMore, { trip: stored(trip) }, true)).toEqual({ trip: packedMore, upload: false });
    expect(mergeTrip(trip, undefined, false)).toEqual({ trip, upload: true });
    expect(mergeTrip(null, undefined, false)).toEqual({ trip: null, upload: false });
    expect(mergeTrip(trip, { trip: null }, false)).toEqual({ trip: null, upload: false });
    expect(mergeTrip(trip, { trip: stored(packedMore) }, false).trip).toEqual(packedMore);
    expect(mergeTrip(null, { trip: stored(trip) }, false).trip).toEqual(trip);
    expect(mergeTrip(trip, { trip: { version: 99 } }, false)).toEqual({ trip, upload: false });
  });

  it('keeps the same object when the server has the same trip', () => {
    const reordered = stored({ packed: trip.packed, plan: trip.plan, weather: trip.weather, occasion: trip.occasion, startDate: trip.startDate, place: trip.place });
    expect(mergeTrip(trip, { trip: reordered }, false).trip).toBe(trip);
  });
});
