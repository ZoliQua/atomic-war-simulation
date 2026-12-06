import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/cities.json';
import { nearestCity, type City } from '../../src/data/basemap';
import { haversineKm } from '../../src/sim/geo';

const cities = fixture as City[];
const city = (en: string, lng: number, lat: number): City => ({ n: { en, de: en, hu: en }, lng, lat, pop: 1, rank: 1 });

describe('nearestCity', () => {
  it('returns the closest city and its great-circle distance', () => {
    const r = nearestCity(cities, [19.3, 47.4])!;
    expect(r.city.n.en).toBe('Budapest');
    expect(r.km).toBeCloseTo(haversineKm([19.3, 47.4], [19.04, 47.5]), 6);
  });
  it('measures across the antimeridian', () => {
    const r = nearestCity([city('West', -179.5, 0), city('Far', 170, 0)], [179.8, 0])!;
    expect(r.city.n.en).toBe('West');
    expect(r.km).toBeLessThan(100); // 0.7° of longitude at the equator ≈ 78 km
  });
  it('is null without cities', () => {
    expect(nearestCity([], [0, 0])).toBeNull();
  });
});
