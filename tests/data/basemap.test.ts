import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/cities.json';
import { cityName, citiesForZoom, type City } from '../../src/data/basemap';

const cities = fixture as City[];

describe('citiesForZoom', () => {
  it('zoom < 3 returns only pop >= 5M', () => {
    const r = citiesForZoom(cities, 2);
    expect(r.map((c) => c.n.en)).toEqual(['Tokyo']);
  });
  it('zoom < 5 returns pop >= 1M', () => {
    expect(citiesForZoom(cities, 4).map((c) => c.n.en)).toEqual(['Tokyo', 'Budapest', 'Vienna']);
  });
  it('zoom < 7 returns pop >= 200k', () => {
    expect(citiesForZoom(cities, 6).map((c) => c.n.en)).toEqual(['Tokyo', 'Budapest', 'Vienna', 'Mid']);
  });
  it('zoom >= 7 returns all', () => {
    expect(citiesForZoom(cities, 8)).toHaveLength(cities.length);
  });
});

describe('cityName', () => {
  it('returns the locale name', () => {
    expect(cityName(cities[0]!, 'de')).toBe('Tokio');
    expect(cityName(cities[0]!, 'hu')).toBe('Tokió');
  });
  it('falls back to en when the locale string is missing/empty', () => {
    expect(cityName(cities[3]!, 'de')).toBe('Szeged');
    const c = { ...cities[0]!, n: { en: 'X' } as City['n'] };
    expect(cityName(c, 'hu')).toBe('X');
  });
});
