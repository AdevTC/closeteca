import { FALLBACK_COORDINATES, fetchForecast, syntheticForecast, type WeatherSnapshot } from '@vaultrobe/core';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

import { localToday } from './format';

let cache: { at: number; data: WeatherSnapshot[] } | null = null;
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

/** 7-day forecast: live from Open-Meteo, synthetic when offline. Never throws. */
export function useForecast(): WeatherSnapshot[] {
  const [data, setData] = useState<WeatherSnapshot[]>(() => cache?.data ?? syntheticForecast(localToday()));

  useEffect(() => {
    if (cache && Date.now() - cache.at < TTL) return;
    const controller = new AbortController();
    coordinates()
      .then((coords) => fetchForecast(coords, controller.signal))
      .then((forecast) => {
        cache = { at: Date.now(), data: forecast };
        setData(forecast);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return data;
}
