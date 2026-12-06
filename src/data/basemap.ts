import type { FeatureCollection } from 'geojson';
import type { Locale, LocalizedText } from '../i18n';
import { haversineKm, type LngLat } from '../sim/geo';

export interface City {
  n: LocalizedText;
  lng: number;
  lat: number;
  pop: number;
  rank: number;
}

export interface Basemap {
  land50: FeatureCollection;
  land10: FeatureCollection;
  countries50: FeatureCollection;
  countries10: FeatureCollection;
  coast: FeatureCollection;
  lakes: FeatureCollection;
  rivers: FeatureCollection;
  urban: FeatureCollection;
  roads: FeatureCollection;
}

const base = (): string => `${import.meta.env.BASE_URL}data/basemap/`;

async function getJson<T>(file: string): Promise<T> {
  const res = await fetch(base() + file);
  if (!res.ok) throw new Error(`basemap: failed to load ${file} (${res.status})`);
  return (await res.json()) as T;
}

export async function loadBasemap(): Promise<Basemap> {
  const [land50, land10, countries50, countries10, coast, lakes, rivers, urban, roads] = await Promise.all([
    getJson<FeatureCollection>('land-50m.json'),
    getJson<FeatureCollection>('land-10m.json'),
    getJson<FeatureCollection>('countries-50m.json'),
    getJson<FeatureCollection>('countries-10m.json'),
    getJson<FeatureCollection>('coast-10m.json'),
    getJson<FeatureCollection>('lakes-10m.json'),
    getJson<FeatureCollection>('rivers-10m.json'),
    getJson<FeatureCollection>('urban-10m.json'),
    getJson<FeatureCollection>('roads-10m.json'),
  ]);
  return { land50, land10, countries50, countries10, coast, lakes, rivers, urban, roads };
}

export function loadCities(): Promise<City[]> {
  return getJson<City[]>('cities.json');
}

/** Label density by zoom: <3 → pop ≥ 5M, <5 → ≥ 1M, <7 → ≥ 200k, else all. */
export function citiesForZoom(cities: City[], zoom: number): City[] {
  const min = zoom < 3 ? 5_000_000 : zoom < 5 ? 1_000_000 : zoom < 7 ? 200_000 : 0;
  return cities.filter((c) => c.pop >= min);
}

export function cityName(c: City, locale: Locale): string {
  return c.n[locale] || c.n.en;
}

/** Closest city to `at` by great-circle distance (km), or null when there are no cities. Linear scan: call sparingly. */
export function nearestCity(cities: readonly City[], at: LngLat): { city: City; km: number } | null {
  let best: City | null = null;
  let bestKm = Infinity;
  const p: LngLat = [0, 0];
  for (const c of cities) {
    p[0] = c.lng;
    p[1] = c.lat;
    const km = haversineKm(at, p);
    if (km < bestKm) {
      bestKm = km;
      best = c;
    }
  }
  return best ? { city: best, km: bestKm } : null;
}
