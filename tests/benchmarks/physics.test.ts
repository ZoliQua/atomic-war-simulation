// The model's effect radii and the published-study table against published values. Runs in CI (no population data).
import { describe, expect, it } from 'vitest';
import { BENCHMARK_RESULTS } from '../../src/data/benchmarkResults';
import { POPULATION_CASES, RADIUS_BENCHMARKS, benchmarks } from '../../src/data/benchmarks';

describe('published radii (OTA 1979, Table 3, from Glasstone & Dolan)', () => {
  it('1 Mt air burst: 5 psi and 1 psi within 10 % of 7.0 km and 18.6 km', () => {
    for (const id of ['psi5', 'psi1']) {
      const b = RADIUS_BENCHMARKS.find((x) => x.id === id)!;
      expect(b.model!.central / b.published[0], id).toBeGreaterThan(0.9);
      expect(b.model!.central / b.published[0], id).toBeLessThan(1.1);
    }
  });

  it('1 Mt third-degree burns: farther than the 1979 typical-weather figure (clear day), within 1.75 times', () => {
    const b = RADIUS_BENCHMARKS.find((x) => x.id === 'burns')!;
    expect(b.model!.central).toBeGreaterThan(b.published[0]);
    expect(b.model!.central).toBeLessThan(1.75 * b.published[0]);
  });
});

describe('published-study table', () => {
  it('has a recorded model value for every population case (run `npm run benchmark` after a model change)', () => {
    for (const c of POPULATION_CASES) expect(BENCHMARK_RESULTS[c.id], c.id).toBeDefined();
    expect(Object.keys(BENCHMARK_RESULTS).sort()).toEqual(POPULATION_CASES.map((c) => c.id).sort());
  });

  it('keeps published ranges ordered and every case in the table', () => {
    const all = benchmarks();
    expect(all).toHaveLength(RADIUS_BENCHMARKS.length + POPULATION_CASES.length);
    for (const b of all) expect(b.published[0]).toBeLessThanOrEqual(b.published[1]);
  });
});
