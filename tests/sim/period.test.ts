import { describe, expect, it } from 'vitest';
import { BASE_POP_YEAR, COUNTRY_STATS, WORLD_POP } from '../../src/data/countryStats';
import { isPeriodYear, popScale, worldPop } from '../../src/sim/period';

describe('period population', () => {
  it('is 1 without a population year or for a year with no table', () => {
    expect(popScale('USA', undefined)).toBe(1);
    expect(popScale('USA', 2040)).toBe(1);
    expect(isPeriodYear(1962)).toBe(true);
    expect(isPeriodYear(1999)).toBe(false);
  });

  it('gives the country’s population then as a share of 2025 (World Bank)', () => {
    // United States: ~187 million in 1962 and ~234 million in 1983, against ~342 million in 2025.
    expect(popScale('USA', 1962)).toBeGreaterThan(0.53);
    expect(popScale('USA', 1962)).toBeLessThan(0.56);
    expect(popScale('USA', 1983)).toBeGreaterThan(0.67);
    expect(popScale('USA', 1983)).toBeLessThan(0.7);
    expect(popScale('RUS', 1983)).toBeGreaterThan(0.95);
  });

  it('falls back to the world share at sea and for unknown countries', () => {
    const w = WORLD_POP[1962] / WORLD_POP[BASE_POP_YEAR];
    expect(popScale(null, 1962)).toBeCloseTo(w, 9);
    expect(popScale('XXX', 1962)).toBeCloseTo(w, 9);
    expect(worldPop(1983)).toBe(WORLD_POP[1983]);
    expect(worldPop(undefined)).toBe(WORLD_POP[BASE_POP_YEAR]);
  });

  it('covers every country of the historical scenarios', () => {
    for (const iso of ['USA', 'RUS', 'UKR', 'BLR', 'KAZ', 'CUB', 'GBR', 'DEU', 'FRA', 'ITA', 'TUR', 'ESP', 'NLD', 'BEL', 'NOR', 'LTU', 'LVA', 'EST', 'GEO', 'POL']) {
      expect(COUNTRY_STATS[iso]?.[1], iso).toBeGreaterThan(0);
      expect(COUNTRY_STATS[iso]?.[2], iso).toBeGreaterThan(0);
    }
  });
});
