import { LOCALES } from './i18n/locales';
import type { ISODate, WeatherCondition, WeatherSnapshot } from './types';

/** The weather and the place search come from Open-Meteo (CC BY 4.0): the app credits it. */
export const WEATHER_CREDIT_URL = 'https://open-meteo.com';

/** WMO weather interpretation codes → our coarse conditions. */
export function conditionFromWmo(code: number): WeatherCondition {
  if (code === 0 || code === 1) return 'clear';
  if (code === 2 || code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'cloudy';
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** Madrid, used when location permission is denied. */
export const FALLBACK_COORDINATES: Coordinates = { latitude: 40.4168, longitude: -3.7038 };

/**
 * 7-day forecast from Open-Meteo (free, no API key, CORS-enabled).
 * Works in React Native, browsers and Deno.
 */
/**
 * The Open-Meteo request. Coordinates go to one decimal (about 10 km): plenty for a forecast, and
 * a third party never learns where you live.
 */
export function forecastUrl(coords: Coordinates): string {
  return (
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${coords.latitude.toFixed(1)}&longitude=${coords.longitude.toFixed(1)}` +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&timezone=auto&forecast_days=7'
  );
}

export async function fetchForecast(coords: Coordinates, signal?: AbortSignal): Promise<WeatherSnapshot[]> {
  const res = await fetch(forecastUrl(coords), { signal });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const json = (await res.json()) as {
    daily: {
      time: string[];
      weather_code: number[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      precipitation_probability_max: Array<number | null>;
    };
  };
  const d = json.daily;
  return d.time.map((date, i) => ({
    date,
    tempMax: Math.round(d.temperature_2m_max[i] ?? 0),
    tempMin: Math.round(d.temperature_2m_min[i] ?? 0),
    precipitation: d.precipitation_probability_max[i] ?? 0,
    condition: conditionFromWmo(d.weather_code[i] ?? 3),
  }));
}

/** Deterministic plausible forecast for demo mode / offline. */
export function syntheticForecast(startDate: string, days = 7): WeatherSnapshot[] {
  const base = new Date(`${startDate}T12:00:00Z`);
  const month = base.getUTCMonth();
  const seasonal = [10, 12, 15, 17, 21, 26, 30, 30, 25, 19, 13, 10][month] ?? 18;
  const conditions: WeatherCondition[] = ['clear', 'cloudy', 'clear', 'rain', 'cloudy', 'clear', 'cloudy'];
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() + i);
    const wobble = Math.round(Math.sin(i * 1.7 + month) * 3);
    const condition = conditions[(i + month) % conditions.length]!;
    return {
      date: d.toISOString().slice(0, 10),
      tempMax: seasonal + wobble,
      tempMin: seasonal + wobble - 8,
      precipitation: condition === 'rain' ? 70 : condition === 'cloudy' ? 25 : 5,
      condition,
    };
  });
}

/** A place to travel to, as the geocoder names it. */
export interface Place {
  name: string;
  /** Region and country, to tell apart places with the same name. */
  region?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

/** A day's weather at the destination; typical when it's last year's weather on that date, not a forecast. */
export interface TripWeatherDay extends WeatherSnapshot {
  typical: boolean;
}

/** Days the forecast reaches, today included. Further out, a trip gets last year's weather. */
export const FORECAST_HORIZON = 16;

/** Open-Meteo's geocoder: free, no key, place names in the app's language. */
export function placeSearchUrl(query: string, language: string): string {
  return `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=6&language=${language}&format=json`;
}

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

/** One place by its geocoder id, named in `language`. */
export const placeUrl = (id: number, language: string) => `https://geocoding-api.open-meteo.com/v1/get?id=${id}&language=${language}`;

/** A place the geocoder found, with what it takes to put results from several languages together. */
export interface FoundPlace {
  id?: number;
  population: number;
  place: Place;
  /** Found only by its name in another language: its name here is in that language. */
  foreign: boolean;
}

function readPlace(r: unknown, foreign = false): FoundPlace | undefined {
  if (typeof r !== 'object' || r === null) return undefined;
  const row = r as Record<string, unknown>;
  const name = text(row.name);
  if (!name || typeof row.latitude !== 'number' || typeof row.longitude !== 'number') return undefined;
  return {
    id: typeof row.id === 'number' ? row.id : undefined,
    population: typeof row.population === 'number' ? row.population : 0,
    place: { name, region: text(row.admin1), country: text(row.country), latitude: row.latitude, longitude: row.longitude },
    foreign,
  };
}

function readPlaces(json: unknown, foreign = false): FoundPlace[] {
  const results = (json as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return [];
  return results.flatMap((r: unknown) => readPlace(r, foreign) ?? []);
}

export const parsePlaces = (json: unknown): Place[] => readPlaces(json).map((f) => f.place);

/** How many places the search offers. */
export const PLACE_RESULTS = 6;

/**
 * Puts together what the geocoder found in each language. Places are often typed by their local
 * name ("Lisboa", "Wien"), which the geocoder only knows in that language. The app's language
 * comes first, in the geocoder's own order; places found only in another language slot in by
 * population, so Lisbon beats five villages called Lisboa, and a tie goes to the app's language.
 */
export function mergePlaces(own: unknown, others: unknown[], max = PLACE_RESULTS): FoundPlace[] {
  const mine = readPlaces(own);
  const seen = new Set(mine.flatMap((f) => (f.id === undefined ? [] : [f.id])));
  const extra: FoundPlace[] = [];
  for (const json of others) {
    for (const found of readPlaces(json, true)) {
      if (found.id === undefined || seen.has(found.id)) continue;
      seen.add(found.id);
      extra.push(found);
    }
  }
  extra.sort((a, b) => b.population - a.population);
  const out: FoundPlace[] = [];
  let i = 0;
  let j = 0;
  while (out.length < max && (i < mine.length || j < extra.length)) {
    if (j < extra.length && (i >= mine.length || extra[j]!.population > mine[i]!.population)) out.push(extra[j++]!);
    else out.push(mine[i++]!);
  }
  return out;
}

/**
 * Places matching what was typed, named in `language`; nothing for fewer than two letters. It
 * asks in every language the app speaks at once, then names the places found in another one in
 * this one. Only the app's own language failing is an error.
 */
export async function searchPlaces(query: string, language: string, signal?: AbortSignal, languages: readonly string[] = LOCALES): Promise<Place[]> {
  if (query.trim().length < 2) return [];
  const get = async (url: string): Promise<unknown> => {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`Open-Meteo geocoding ${res.status}`);
    return res.json();
  };
  const [own, ...rest] = await Promise.allSettled([language, ...languages.filter((l) => l !== language)].map((l) => get(placeSearchUrl(query, l))));
  if (own!.status === 'rejected') throw own!.reason;
  // A few spare: the geocoder has places that look the same (two "Wiene, Overijssel").
  const found = mergePlaces(
    own!.value,
    rest.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])),
    PLACE_RESULTS + 3,
  );
  const named = await Promise.all(
    found.map((f) =>
      f.foreign && f.id !== undefined
        ? get(placeUrl(f.id, language)).then(
            (json) => readPlace(json)?.place ?? f.place,
            () => f.place,
          )
        : f.place,
    ),
  );
  return distinctPlaces(named);
}

/** Drops places that would read the same in the list (same name, region and country). */
export function distinctPlaces(places: Place[], max = PLACE_RESULTS): Place[] {
  const seen = new Set<string>();
  return places
    .filter((p) => {
      const label = [p.name, p.region, p.country].join('|').toLocaleLowerCase();
      if (seen.has(label)) return false;
      seen.add(label);
      return true;
    })
    .slice(0, max);
}

/** The same date a year earlier; 29 February becomes the 28th. */
export function sameDayLastYear(date: ISODate): ISODate {
  const rest = date.slice(4) === '-02-29' ? '-02-28' : date.slice(4);
  return `${Number(date.slice(0, 4)) - 1}${rest}`;
}

function plusDays(date: ISODate, days: number): ISODate {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface TripWeatherRequest {
  url: string;
  typical: boolean;
  /** The trip dates this request answers. */
  dates: ISODate[];
}

/**
 * What to ask Open-Meteo for a trip: the forecast for the days it reaches, and last year's weather
 * on the same dates for the rest. Coordinates to one decimal, like the home forecast.
 */
const where = (c: Coordinates) => `latitude=${c.latitude.toFixed(1)}&longitude=${c.longitude.toFixed(1)}`;
const DAILY = 'weather_code,temperature_2m_max,temperature_2m_min';

/** Last year's weather on these dates (consecutive or not: the request spans first to last). */
export function typicalWeatherRequest(coords: Coordinates, dates: ISODate[]): TripWeatherRequest {
  return {
    typical: true,
    dates,
    url: `https://archive-api.open-meteo.com/v1/archive?${where(coords)}&daily=${DAILY},precipitation_sum&timezone=auto&start_date=${sameDayLastYear(dates[0]!)}&end_date=${sameDayLastYear(dates[dates.length - 1]!)}`,
  };
}

export function tripWeatherRequests(coords: Coordinates, dates: ISODate[], today: ISODate): TripWeatherRequest[] {
  const horizon = plusDays(today, FORECAST_HORIZON - 1);
  const ahead = dates.filter((d) => d <= horizon);
  const later = dates.filter((d) => d > horizon);
  const requests: TripWeatherRequest[] = [];
  if (ahead.length > 0) {
    requests.push({
      typical: false,
      dates: ahead,
      url: `https://api.open-meteo.com/v1/forecast?${where(coords)}&daily=${DAILY},precipitation_probability_max&timezone=auto&start_date=${ahead[0]}&end_date=${ahead[ahead.length - 1]}`,
    });
  }
  if (later.length > 0) requests.push(typicalWeatherRequest(coords, later));
  return requests;
}

/** A chance of rain to dress for, from the rain a day actually had (what past weather records). */
export function rainChance(millimetres: number): number {
  if (millimetres >= 2) return 80;
  if (millimetres >= 0.5) return 55;
  if (millimetres >= 0.1) return 30;
  return 5;
}

type Series = Array<number | null> | undefined;

/** Each trip date the response covers; dates it lacks are left out. */
export function parseTripWeather(json: unknown, request: TripWeatherRequest): TripWeatherDay[] {
  const d = (json as { daily?: Record<string, Series | string[]> } | null)?.daily;
  const time = d?.time as string[] | undefined;
  if (!d || !time) return [];
  const series = (key: string) => d[key] as Series;
  const index = new Map(time.map((t, i) => [t, i]));
  return request.dates.flatMap((date) => {
    const i = index.get(request.typical ? sameDayLastYear(date) : date);
    const max = i === undefined ? null : series('temperature_2m_max')?.[i];
    const min = i === undefined ? null : series('temperature_2m_min')?.[i];
    if (i === undefined || max == null || min == null) return [];
    const precipitation = request.typical ? rainChance(series('precipitation_sum')?.[i] ?? 0) : (series('precipitation_probability_max')?.[i] ?? 0);
    return [{ date, tempMax: Math.round(max), tempMin: Math.round(min), precipitation, condition: conditionFromWmo(series('weather_code')?.[i] ?? 3), typical: request.typical }];
  });
}

/**
 * The destination's weather for each trip date it can find, in date order. The forecast's last day
 * often comes back empty; last year's weather fills in any day it leaves out. Rejects when offline.
 */
export async function fetchTripWeather(coords: Coordinates, dates: ISODate[], today: ISODate, signal?: AbortSignal): Promise<TripWeatherDay[]> {
  const load = async (request: TripWeatherRequest) => {
    const res = await fetch(request.url, { signal });
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    return parseTripWeather(await res.json(), request);
  };
  const requests = tripWeatherRequests(coords, dates, today);
  const found = (await Promise.all(requests.map(load))).flat();
  const have = new Set(found.map((d) => d.date));
  const missing = requests.filter((r) => !r.typical).flatMap((r) => r.dates.filter((d) => !have.has(d)));
  if (missing.length > 0) found.push(...(await load(typicalWeatherRequest(coords, missing)).catch(() => [])));
  return found.sort((a, b) => a.date.localeCompare(b.date));
}
