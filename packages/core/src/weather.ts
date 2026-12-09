import type { WeatherCondition, WeatherSnapshot } from './types';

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
