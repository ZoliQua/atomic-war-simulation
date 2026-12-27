import { describe, expect, it } from 'vitest';
import { WORLD_POP } from '../../src/data/countryStats';
import { caloriesYear2, coolingAt, famineAtRisk, globalEffects, peakCooling, regionalFactor, regionalGrid, sootTg } from '../../src/sim/global';

describe('global effects (published-study fits)', () => {
  it('soot: ~5 Tg for ~33 million people in burned areas (Toon 2007 / Xia 2022 India–Pakistan 100 × 15 kt)', () => {
    expect(sootTg(33e6)).toBeGreaterThan(4.5);
    expect(sootTg(33e6)).toBeLessThan(5.5);
    expect(sootTg(0)).toBe(0);
  });

  it('peak global-mean cooling follows Xia et al. 2022: ~1.5 °C at 5 Tg, ~10 °C at 150 Tg', () => {
    expect(peakCooling(5)).toBeCloseTo(1.5, 0);
    expect(peakCooling(47)).toBeGreaterThan(6);
    expect(peakCooling(47)).toBeLessThan(7.5);
    expect(peakCooling(150)).toBeGreaterThan(9.5);
    expect(peakCooling(150)).toBeLessThan(11);
    expect(peakCooling(0)).toBe(0);
  });

  it('cooling builds over weeks, peaks in years 1–3 and is still marked after 10 years', () => {
    const p = peakCooling(47);
    expect(coolingAt(47, 0)).toBe(0);
    expect(coolingAt(47, 0.1)).toBeLessThan(0.6 * p);
    expect(coolingAt(47, 2)).toBeCloseTo(p, 1);
    expect(coolingAt(47, 10)).toBeGreaterThan(0.15 * p);
    expect(coolingAt(47, 10)).toBeLessThan(0.5 * p);
  });

  it('people at risk of famine interpolate Xia et al. 2022 (255 M at 5 Tg, ~5.3 bn at 150 Tg), scaled from its 6.7 bn people', () => {
    const k = WORLD_POP[2025] / 6.7e9;
    expect(famineAtRisk(5)).toBeCloseTo(255e6 * k, -6);
    expect(famineAtRisk(150)).toBeCloseTo(5.341e9 * k, -7);
    expect(famineAtRisk(500)).toBeCloseTo(5.341e9 * k, -7);
    expect(famineAtRisk(2.5)).toBeCloseTo(127.5e6 * k, -6);
    expect(famineAtRisk(0)).toBe(0);
    // A war in 1962 meets a world of 3.1 billion people.
    expect(famineAtRisk(150, 1962)).toBeCloseTo((5.341e9 * WORLD_POP[1962]) / 6.7e9, -7);
    expect(famineAtRisk(150, 1962)).toBeLessThan(WORLD_POP[1962]);
  });

  it('food calories in year 2 follow Xia et al. 2022, Table 2 (livestock kept): −8 % at 5 Tg, −81 % at 150 Tg', () => {
    expect(caloriesYear2(0)).toBe(0);
    expect(caloriesYear2(5)).toBeCloseTo(-8.2, 6);
    expect(caloriesYear2(150)).toBeCloseTo(-81.3, 6);
    expect(caloriesYear2(1000)).toBeCloseTo(-81.3, 6);
    const g = globalEffects(30e6);
    expect(g.calories.low).toBeGreaterThan(g.calories.central);
    expect(g.calories.central).toBeGreaterThan(g.calories.high);
  });

  it('every range is ordered low ≤ central ≤ high, and the low end is far lower (studies disagree on lofting)', () => {
    const g = globalEffects(80e6);
    for (const r of [g.soot, g.cooling, g.famine]) {
      expect(r.low).toBeLessThanOrEqual(r.central);
      expect(r.central).toBeLessThanOrEqual(r.high);
    }
    expect(g.soot.low).toBeLessThan(0.2 * g.soot.central);
    expect(g.measurable).toBe(true);
    expect(globalEffects(10_000).measurable).toBe(false);
  });
});

describe('schematic regional pattern', () => {
  it('is strongest over northern mid-latitude land and weakest over tropical ocean', () => {
    expect(regionalFactor(55, true)).toBeGreaterThan(regionalFactor(-55, true));
    expect(regionalFactor(-55, true)).toBeGreaterThan(regionalFactor(55, false));
    expect(regionalFactor(5, false)).toBeLessThan(regionalFactor(5, true));
  });

  it('keeps the global mean: the area-weighted mean of the grid is 1', () => {
    const w = 72, h = 36;
    const land = new Uint8Array(w * h);
    for (let i = 0; i < land.length; i += 3) land[i] = 1;
    const g = regionalGrid(land, w, h);
    let sum = 0, weight = 0;
    for (let r = 0; r < h; r++) {
      const cw = Math.cos(((90 - ((r + 0.5) * 180) / h) * Math.PI) / 180);
      for (let c = 0; c < w; c++) { sum += g[r * w + c]! * cw; weight += cw; }
    }
    expect(sum / weight).toBeCloseTo(1, 6);
  });
});
