// Comparison with published studies, shown in the Methodology panel. Each case names what a study found and what
// this model gives for the same or the nearest case. The model's figures for cases that need the real population
// grid come from `npm run benchmark` (tests/benchmarks/published.test.ts), which rewrites benchmarkResults.ts; the
// effect radii are computed here from the model itself.
import { radiusForFluence, radiusForPsi } from '../sim/effects';
import { THIRD_DEGREE_CAL_CM2 } from '../sim/params';
import { BENCHMARK_RESULTS } from './benchmarkResults';

export type BenchmarkUnit = 'km' | 'people' | 'tg';

export interface Benchmark {
  /** i18n key under methodology.bench.case.<id> (the case) and methodology.bench.note.<id> (the remark). */
  id: string;
  unit: BenchmarkUnit;
  /** Published value or range [low, high] (equal for a single value). */
  published: readonly [number, number];
  /** Short citation (language-neutral). */
  study: string;
  /** This model: central and, where it has one, its own range. Null until `npm run benchmark` has been run. */
  model: { central: number; low?: number; high?: number } | null;
}

const r = (id: string, published: number, value: number, study: string): Benchmark => ({
  id,
  unit: 'km',
  published: [published, published],
  study,
  model: { central: value },
});

const OTA = 'OTA 1979';

/** Cases computed from the model's own effect functions (no population needed). */
export const RADIUS_BENCHMARKS: readonly Benchmark[] = [
  r('psi5', 7.0, radiusForPsi(5, 1000, 'air'), `${OTA}, Table 3`),
  r('psi1', 18.6, radiusForPsi(1, 1000, 'air'), `${OTA}, Table 3`),
  r('burns', 8, radiusForFluence(THIRD_DEGREE_CAL_CM2, 1000, 'air'), OTA),
];

/** Published figures for the cases that need the population grid; the model's values are in BENCHMARK_RESULTS. */
export const POPULATION_CASES: readonly Omit<Benchmark, 'model'>[] = [
  { id: 'detroitAirDeaths', unit: 'people', published: [470e3, 470e3], study: `${OTA}, Fig. 6` },
  { id: 'detroitAirInjured', unit: 'people', published: [630e3, 630e3], study: `${OTA}, Fig. 6` },
  { id: 'detroitSurfaceDeaths', unit: 'people', published: [220e3, 220e3], study: `${OTA}, Fig. 6` },
  { id: 'leningradDeaths', unit: 'people', published: [890e3, 890e3], study: `${OTA}, Fig. 6` },
  { id: 'leningradInjured', unit: 'people', published: [1.26e6, 1.26e6], study: `${OTA}, Fig. 6` },
  { id: 'southAsia100Deaths', unit: 'people', published: [21.6e6, 27e6], study: 'Toon et al. 2007; Xia et al. 2022' },
  { id: 'southAsia100Soot', unit: 'tg', published: [1, 5], study: 'Toon et al. 2007' },
  { id: 'indiaPakistanDeaths', unit: 'people', published: [50e6, 125e6], study: 'Toon et al. 2019' },
  { id: 'indiaPakistanSoot', unit: 'tg', published: [16, 37], study: 'Toon et al. 2019' },
  { id: 'planADeaths', unit: 'people', published: [34.1e6, 34.1e6], study: 'Princeton SGS, Plan A (2019)' },
  { id: 'planAInjured', unit: 'people', published: [57.4e6, 57.4e6], study: 'Princeton SGS, Plan A (2019)' },
  { id: 'planACasualties', unit: 'people', published: [91.5e6, 91.5e6], study: 'Princeton SGS, Plan A (2019)' },
  { id: 'usRussiaSoot', unit: 'tg', published: [150, 150], study: 'Xia et al. 2022' },
  { id: 'usRussiaDeaths', unit: 'people', published: [360e6, 360e6], study: 'Xia et al. 2022' },
];

export function benchmarks(): Benchmark[] {
  return [...RADIUS_BENCHMARKS, ...POPULATION_CASES.map((c) => ({ ...c, model: BENCHMARK_RESULTS[c.id] ?? null }))];
}
