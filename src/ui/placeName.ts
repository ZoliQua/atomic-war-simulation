import { cityName, nearestCity, type City } from '../data/basemap';
import { fmtNumber, getLocale, loc, t } from '../i18n';
import type { LngLat } from '../sim/geo';
import type { Warhead } from '../sim/types';

/** Within this distance the nearest city's name stands alone; beyond it the distance is added. */
const NEAR_KM = 25;
/** Beyond this distance (open sea, empty land) a city name would mislead: coordinates are shown instead. */
const MAX_KM = 250;

type Nearest = ReturnType<typeof nearestCity>;
/** Nearest-city lookups per warhead, valid for one cities array (the scan is linear, so it runs once per warhead). */
const cache = new WeakMap<Warhead, { cities: readonly City[]; r: Nearest }>();

function nearestFor(w: Warhead, cities: readonly City[]): Nearest {
  const hit = cache.get(w);
  if (hit && hit.cities === cities) return hit.r;
  const r = nearestCity(cities, w.to);
  cache.set(w, { cities, r });
  return r;
}

const fixed2 = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

/** `48.25° N, 16.50° E`, localized digits and hemisphere letters. */
export function fmtCoords(at: LngLat): string {
  return t('place.coords', {
    lat: fmtNumber(Math.abs(at[1]), fixed2),
    ns: t(at[1] < 0 ? 'place.s' : 'place.n'),
    lng: fmtNumber(Math.abs(at[0]), fixed2),
    ew: t(at[0] < 0 ? 'place.w' : 'place.e'),
  });
}

/**
 * Display name of a warhead's target in the current locale: the scenario's target name, else the nearest
 * basemap city (with its distance beyond 25 km), else coordinates. Never the attacking party's name.
 */
export function placeName(w: Warhead, cities: readonly City[]): string {
  if (w.targetName) return loc(w.targetName);
  const near = nearestFor(w, cities);
  if (!near || near.km > MAX_KM) return fmtCoords(w.to);
  const name = cityName(near.city, getLocale());
  if (near.km <= NEAR_KM) return name;
  return t('place.near', { km: fmtNumber(Math.round(near.km)), city: name });
}
