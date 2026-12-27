// The model against published studies, on the real population grid (public/data, from `npm run data`). Runs only
// with AWS_PUBLISHED=1 (`npm run benchmark`), and then rewrites src/data/benchmarkResults.ts, which the Methodology
// panel shows next to the published figures. The bounds are loose on purpose: the cases differ in population year,
// targets and model; they catch a model that drifts far from the literature, not small differences.
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildCountryIndex, countryAt } from '../../src/data/countryLookup';
import { POPULATION_CASES } from '../../src/data/benchmarks';
import { SCENARIOS } from '../../src/scenarios';
import { computeCasualties } from '../../src/sim/casualtyEngine';
import { expandScenario } from '../../src/sim/expand';
import { globalEffects } from '../../src/sim/global';
import type { LngLat } from '../../src/sim/geo';
import type { CasualtyResult, ExpandedScenario, Warhead } from '../../src/sim/types';
import { countryOptions, fileTileProvider, hasRealData } from './nodeData';
import { cellCenter, TILE_DEG, tileKeyFor } from '../../src/data/population';
import { haversineKm } from '../../src/sim/geo';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const run = !!process.env.AWS_PUBLISHED && hasRealData();

type Result = { central: number; low?: number; high?: number };

function single(at: LngLat, yieldKt: number, burst: 'air' | 'surface'): ExpandedScenario {
  const x = expandScenario({ ...SCENARIOS[0]!, events: [] });
  const w: Warhead = { id: 'w0', actor: 'a', carrier: 'icbm', from: at, to: at, launchT: 0, detT: 1, yieldKt, burst, path: [at, at] };
  return { ...x, warheads: [w], meta: [] };
}

const prompt = (c: CasualtyResult): { deaths: number; injured: number; burned: number } =>
  c.impacts.reduce((a, i) => ({ deaths: a.deaths + i.deaths, injured: a.injured + i.injured, burned: a.burned + i.firePop }), { deaths: 0, injured: 0, burned: 0 });

const sootOf = (burned: number): Result => {
  const g = globalEffects(burned).soot;
  return { central: g.central, low: g.low, high: g.high };
};

describe.skipIf(!run)('published studies (real data)', () => {
  it('computes every case, checks it against loose bounds and records the results', async () => {
    const provider = fileTileProvider();
    const opts = countryOptions();
    const out: Record<string, Result> = {};
    const calc = (x: ExpandedScenario) => computeCasualties(x, provider, undefined, new Map(), opts);

    // OTA 1979, case 1: one weapon on Detroit (1 Mt air burst at ~1.8 km and surface burst) and on Leningrad.
    const detroit: LngLat = [-83.0458, 42.3314];
    const leningrad: LngLat = [30.3141, 59.9386];
    const da = prompt(await calc(single(detroit, 1000, 'air')));
    const ds = prompt(await calc(single(detroit, 1000, 'surface')));
    const la = prompt(await calc(single(leningrad, 1000, 'air')));
    out.detroitAirDeaths = { central: da.deaths };
    out.detroitAirInjured = { central: da.injured };
    out.detroitSurfaceDeaths = { central: ds.deaths };
    out.leningradDeaths = { central: la.deaths };
    out.leningradInjured = { central: la.injured };

    // Toon et al. 2007: 50 × 15 kt air bursts on the most densely populated places of India and of Pakistan, aimed
    // (as in the study) at the densest grid cells, at least 5 km apart so that the burned areas do not overlap.
    const index = buildCountryIndex(JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'basemap', 'countries-50m.json'), 'utf8')));
    const densest = async (iso: string, box: [number, number, number, number]): Promise<LngLat[]> => {
      const cells: { at: LngLat; pop: number }[] = [];
      for (let lat = box[1]; lat < box[3]; lat += TILE_DEG) {
        for (let lng = box[0]; lng < box[2]; lng += TILE_DEG) {
          const key = tileKeyFor(lng, lat);
          const tile = provider.has(key) ? await provider.get(key) : null;
          if (!tile) continue;
          for (let i = 0; i < tile.data.length; i++) if (tile.data[i]! > 20_000) cells.push({ at: cellCenter(tile, i), pop: tile.data[i]! });
        }
      }
      cells.sort((p, q) => q.pop - p.pop);
      const picked: LngLat[] = [];
      for (const c of cells) {
        if (picked.length === 50) break;
        if (picked.some((p) => haversineKm(p, c.at) < 5)) continue;
        if (countryAt(index, c.at) === iso) picked.push(c.at);
      }
      return picked;
    };
    const targets = [...(await densest('IND', [65, 5, 100, 40])), ...(await densest('PAK', [60, 20, 80, 40]))];
    expect(targets).toHaveLength(100);
    const sa = single(targets[0]!, 15, 'air');
    sa.warheads = targets.map((at, k) => ({ ...sa.warheads[0]!, id: `w${String(k).padStart(3, '0')}`, from: at, to: at, detT: k + 1, path: [at, at] }));
    const south = prompt(await calc(sa));
    out.southAsia100Deaths = { central: south.deaths };
    out.southAsia100Soot = sootOf(south.burned);

    // The app's own scenarios against the studies nearest to them (prompt effects; the studies leave out fallout).
    const scenario = async (id: string) => prompt(await calc(expandScenario(SCENARIOS.find((s) => s.id === id)!)));
    const ip = await scenario('india-pakistan');
    out.indiaPakistanDeaths = { central: ip.deaths };
    out.indiaPakistanSoot = sootOf(ip.burned);
    const nr = await scenario('nato-russia');
    out.planADeaths = { central: nr.deaths };
    out.planAInjured = { central: nr.injured };
    out.planACasualties = { central: nr.deaths + nr.injured };
    const ge = await scenario('global-exchange');
    out.usRussiaSoot = sootOf(ge.burned);
    out.usRussiaDeaths = { central: ge.deaths };

    const round = (n: number): number => Number(n.toPrecision(3));
    const body = Object.entries(out)
      .map(([k, v]) => `  ${k}: { ${Object.entries(v).map(([f, n]) => `${f}: ${round(n)}`).join(', ')} },`)
      .join('\n');
    writeFileSync(
      join(process.cwd(), 'src', 'data', 'benchmarkResults.ts'),
      `// Generated by \`npm run benchmark\` (tests/benchmarks/published.test.ts) from the real population grid. Do not edit.\nexport const BENCHMARK_RESULTS: Record<string, { central: number; low?: number; high?: number }> = {\n${body}\n};\n`,
    );

    // Loose bounds: within a factor of 2.5 of the published value or range. Plan A's split into dead and injured
    // differs more (its scenario has about half as many warheads, and repeated strikes on a city turn more of this
    // model's injured into dead), so those two get a factor of 4; their sum is held to 2.5.
    const factor: Record<string, number> = { planADeaths: 4, planAInjured: 4 };
    for (const c of POPULATION_CASES) {
      const v = out[c.id];
      expect(v, c.id).toBeDefined();
      expect(Number.isFinite(v!.central) && v!.central > 0, c.id).toBe(true);
      const f = factor[c.id] ?? 2.5;
      expect(v!.central, c.id).toBeGreaterThan(c.published[0] / f);
      expect(v!.central, c.id).toBeLessThan(c.published[1] * f);
    }

  }, 900_000);
});
