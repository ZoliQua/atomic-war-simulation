import { describe, expect, it } from 'vitest';
import { COUNTRY_STATS } from '../../src/data/countryStats';
import { healthEffects } from '../../src/sim/health';
import { popScale } from '../../src/sim/period';

const usa = COUNTRY_STATS.USA!;
const bedsPerPerson = usa[3]! / 1000;

describe('healthEffects', () => {
  it('loses the beds of the severe zone (low), plus half (central) or all (high) of the moderate zone', () => {
    const h = healthEffects([{ iso: 'USA', deaths: 1e6, injured: 2e6, severePop: 3e6, moderatePop: 4e6 }]);
    expect(h.bedsLost.low).toBeCloseTo(3e6 * bedsPerPerson, 3);
    expect(h.bedsLost.central).toBeCloseTo(5e6 * bedsPerPerson, 3);
    expect(h.bedsLost.high).toBeCloseTo(7e6 * bedsPerPerson, 3);
    const c = h.countries[0]!;
    expect(c.beds).toBeCloseTo(usa[0] * bedsPerPerson, 0);
    expect(c.injuredPerBed.central).toBeCloseTo(2e6 / (c.beds - h.bedsLost.central), 9);
    expect(c.injuredPerBed.low).toBeLessThan(c.injuredPerBed.high);
    expect(h.doctorsHit).toBeCloseTo(3e6 * (usa[4]! / 1000), 3);
  });

  it('never loses more beds than the country has, and reports no bed left as Infinity', () => {
    const h = healthEffects([{ iso: 'USA', deaths: 0, injured: 1e6, severePop: 1e12, moderatePop: 0 }]);
    expect(h.countries[0]!.bedsLost.low).toBeCloseTo(h.countries[0]!.beds, 0);
    expect(h.countries[0]!.injuredPerBed.low).toBe(Infinity);
  });

  it('counts a past year with the country’s population then', () => {
    const h = healthEffects([{ iso: 'USA', deaths: 0, injured: 1, severePop: 0, moderatePop: 0 }], 1962);
    expect(h.countries[0]!.beds).toBeCloseTo(usa[0] * popScale('USA', 1962) * bedsPerPerson, 0);
  });

  it('sorts countries by injured, keeps sea detonations in the totals only, uses world rates for unlisted countries', () => {
    const h = healthEffects([
      { iso: 'RUS', deaths: 0, injured: 10, severePop: 1, moderatePop: 0 },
      { iso: 'USA', deaths: 0, injured: 100, severePop: 1, moderatePop: 0 },
      { iso: null, deaths: 0, injured: 1000, severePop: 0, moderatePop: 0 },
      { iso: 'TWN', deaths: 0, injured: 1, severePop: 0, moderatePop: 0 },
    ]);
    expect(h.countries.map((c) => c.iso)).toEqual(['USA', 'RUS', 'TWN']);
    expect(h.injured).toBe(1111);
    expect(h.countries[2]!.beds).toBeGreaterThan(0); // Taiwan has no World Bank bed rate: world average
  });
});
