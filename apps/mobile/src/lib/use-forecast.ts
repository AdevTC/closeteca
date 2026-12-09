import { FALLBACK_COORDINATES, fetchForecast, syntheticForecast, type WeatherSnapshot } from '@vaultrobe/core';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

import { localToday } from './format';

let cache: { at: number; data: WeatherSnapshot[] } | null = null;
let inflight: Promise<WeatherSnapshot[]> | null = null;
const TTL = 30 * 60 * 1000;

/** Use the location only if permission was already granted; never prompt on app launch. */
async function coordinates() {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== 'granted') return FALLBACK_COORDINATES;
    const last = await Location.getLastKnownPositionAsync();
    return last ? { latitude: last.coords.latitude, longitude: last.coords.longitude } : FALLBACK_COORDINATES;
  } catch {
    return FALLBACK_COORDINATES;
  }
}

/** The live 7-day forecast, cached for half an hour. Rejects when offline. */
export function loadForecast(): Promise<WeatherSnapshot[]> {
  if (cache && Date.now() - cache.at < TTL) return Promise.resolve(cache.data);
  if (!inflight) {
    inflight = coordinates()
      .then((coords) => fetchForecast(coords))
      .then((data) => {
        cache = { at: Date.now(), data };
        return data;
      })
      .finally(() => (inflight = null));
  }
  return inflight;
}

/** 7-day forecast: live from Open-Meteo, synthetic when offline. Never throws. */
export function useForecast(): WeatherSnapshot[] {
  const [data, setData] = useState<WeatherSnapshot[]>(() => cache?.data ?? syntheticForecast(localToday()));

  useEffect(() => {
    if (cache && Date.now() - cache.at < TTL) return;
    let alive = true;
    loadForecast().then(
      (forecast) => alive && setData(forecast),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, []);

  return data;
}
