import { describe, expect, it } from 'vitest';
import { memoryTileProvider, TILE_CELLS, type PopTile, type PopTileProvider } from '../../src/data/population';
import { computeCasualties } from '../../src/sim/casualtyEngine';
import { radiusForPsi } from '../../src/sim/effects';
import { cellAreaKm2 } from '../../src/sim/geo';
import { popScale } from '../../src/sim/period';
import { mulberry32 } from '../../src/sim/rng';
import type { ExpandedScenario, Warhead } from '../../src/sim/types';
import { denseStrip, uniformCityTile } from '../fixtures/population';
import { makeScenario, xAt, xManyAt } from '../fixtures/scenario';

describe('computeCasualties', () => {
  it('ocean detonation yields zero and no NaN', async () => {
    const r0 = await computeCasualties(xAt([-30, 0]), memoryTileProvider([]));
    expect(r0.impacts[0]!.deaths).toBe(0);
    expect(Number.isNaN(r0.impacts[0]!.injured)).toBe(false);
  });

  it('deaths never exceed population under 50 overlapping bursts', async () => {
    const city = uniformCityTile(19.04, 47.5, 10_000 /*per cell*/, 20 /*km radius*/);
    const r = await computeCasualties(xManyAt([19.04, 47.5], 50, 1000, 'surface'), memoryTileProvider(city.tiles));
    const sum = r.impacts.reduce((s, i) => s + i.deaths + i.falloutDeathsByHour[48]!, 0);
    expect(sum).toBeLessThanOrEqual(city.population + 1e-6);
    expect(r.impacts[0]!.deaths).toBeGreaterThan(0);
  });

  it('Hiroshima sanity: 15 kt air over ~10,000/km² uniform city', async () => {
    const h = await computeCasualties(
      xAt([132.45, 34.39], 15, 'air'),
      memoryTileProvider(uniformCityTile(132.45, 34.39, 10_000 * cellAreaKm2(34.39, 1 / 120), 10).tiles),
    );
    expect(h.impacts[0]!.deaths).toBeGreaterThan(40_000);
    expect(h.impacts[0]!.deaths).toBeLessThan(150_000);
  });

  it('counts the people inside the burned area (Hiroshima: ~13 km² at 15 kt, area ∝ yield)', async () => {
    const perKm2 = 10_000;
    const tiles = memoryTileProvider(uniformCityTile(132.45, 34.39, perKm2 * cellAreaKm2(34.39, 1 / 120), 30).tiles);
    const h15 = await computeCasualties(xAt([132.45, 34.39], 15, 'air'), tiles);
    expect(h15.impacts[0]!.firePop).toBeGreaterThan(0.85 * 13 * perKm2);
    expect(h15.impacts[0]!.firePop).toBeLessThan(1.15 * 13 * perKm2);
    const h150 = await computeCasualties(xAt([132.45, 34.39], 150, 'air'), tiles);
    expect(h150.impacts[0]!.firePop / h15.impacts[0]!.firePop).toBeGreaterThan(8.5);
    expect(h150.impacts[0]!.firePop / h15.impacts[0]!.firePop).toBeLessThan(11.5);
  });

  it('a cell burns once: overlapping bursts do not add to the burned population', async () => {
    const city = uniformCityTile(19.04, 47.5, 10_000, 20);
    const r = await computeCasualties(xManyAt([19.04, 47.5], 20, 100, 'air'), memoryTileProvider(city.tiles));
    const fire = r.impacts.reduce((s, i) => s + i.firePop, 0);
    expect(fire).toBeCloseTo(r.impacts[0]!.firePop, 6);
    expect(fire).toBeLessThanOrEqual(city.population);
  });

  it('fallout arrives over time', async () => {
    const f = await computeCasualties(xAt([19.04, 47.5], 1000, 'surface'), memoryTileProvider(denseStrip(19.04, 47.5)));
    expect(f.impacts[0]!.falloutDeathsByHour[1]!).toBeLessThan(f.impacts[0]!.falloutDeathsByHour[10]!);
  });

  it('air bursts have no fallout; impacts follow warhead order; affected counted once', async () => {
    const city = uniformCityTile(19.04, 47.5, 1000, 20);
    const r = await computeCasualties(xManyAt([19.04, 47.5], 3, 300, 'air'), memoryTileProvider(city.tiles));
    expect(r.impacts.map((i) => i.warheadId)).toEqual(['w00000', 'w00001', 'w00002']);
    for (const i of r.impacts) {
      expect(i.falloutDeathsByHour.every((v) => v === 0)).toBe(true);
      expect(i.falloutInjuredByHour).toHaveLength(49);
    }
    expect(r.impacts[0]!.affected).toBeGreaterThan(0);
    expect(r.impacts[1]!.affected).toBe(0);
    expect(r.impacts[0]!.affected).toBeLessThanOrEqual(city.population);
  });

  it('reports monotone progress in [0,1], at most ~100 times, ending at 1', async () => {
    const fs: number[] = [];
    const city = uniformCityTile(19.04, 47.5, 100, 5);
    await computeCasualties(xManyAt([19.04, 47.5], 300, 100, 'surface'), memoryTileProvider(city.tiles), (f) => fs.push(f));
    expect(fs.length).toBeGreaterThan(0);
    expect(fs.length).toBeLessThanOrEqual(101);
    for (let k = 1; k < fs.length; k++) expect(fs[k]!).toBeGreaterThanOrEqual(fs[k - 1]!);
    expect(fs.every((f) => f >= 0 && f <= 1)).toBe(true);
    expect(fs[fs.length - 1]).toBe(1);
  });

  it('a passed tileCache gives the same result as none, and is filled', async () => {
    const city = uniformCityTile(19.04, 47.5, 100, 5);
    const x = xManyAt([19.04, 47.5], 5, 100, 'surface');
    const plain = await computeCasualties(x, memoryTileProvider(city.tiles));
    const cache = new Map<string, PopTile | null>();
    const first = await computeCasualties(x, memoryTileProvider(city.tiles), undefined, cache);
    expect(cache.size).toBeGreaterThan(0);
    const warm = await computeCasualties(x, memoryTileProvider(city.tiles), undefined, cache);
    expect(first).toEqual(plain);
    expect(warm).toEqual(plain);
  });

  // Benchmark: AWS_BENCH=1 npx vitest run tests/sim/casualtyEngine.test.ts -t stress --silent=false
  // (AWS_BENCH=gc node --expose-gc node_modules/.bin/vitest ... also samples the live set after forced GC)
  it.skipIf(!process.env.AWS_BENCH)('stress: 4000 warheads over populated tiles', async () => {
    const shared = new Uint32Array(TILE_CELLS * TILE_CELLS).fill(500);
    const provider: PopTileProvider = {
      has: () => true,
      get: async (key) => {
        const [latIdx, lonIdx] = key.split('_').map(Number) as [number, number];
        return { latIdx, lonIdx, data: shared } satisfies PopTile;
      },
    };
    const rnd = mulberry32(7);
    const warheads: Warhead[] = [];
    for (let k = 0; k < 4000; k++) {
      const at: [number, number] = [-10 + rnd() * 50, 35 + rnd() * 25]; // Europe-sized box
      const surface = rnd() < 0.3;
      warheads.push({
        id: `w${String(k).padStart(5, '0')}`, actor: 'a', carrier: 'icbm', from: at, to: at,
        launchT: 0, detT: k, yieldKt: [100, 300, 475, 800][k % 4]!, burst: surface ? 'surface' : 'air', path: [at, at],
      });
    }
    const x: ExpandedScenario = { scenario: makeScenario(), warheads, meta: [] };
    globalThis.gc?.();
    const heap0 = process.memoryUsage();
    const used = (m: NodeJS.MemoryUsage) => m.heapUsed + m.external; // typed arrays live in `external`
    let peakHeap = used(heap0);
    let peakRss = heap0.rss;
    const t0 = performance.now();
    let peakLive = used(heap0);
    const r = await computeCasualties(x, provider, () => {
      const m = process.memoryUsage();
      peakHeap = Math.max(peakHeap, used(m));
      peakRss = Math.max(peakRss, m.rss);
      if (process.env.AWS_BENCH === 'gc') {
        globalThis.gc?.(); // live set only (run node with --expose-gc)
        peakLive = Math.max(peakLive, used(process.memoryUsage()));
      }
    });
    const ms = performance.now() - t0;
    const deaths = r.impacts.reduce((s, i) => s + i.deaths + i.falloutDeathsByHour[48]!, 0);
    const mb = (b: number) => (b / 2 ** 20).toFixed(1);
    console.log(
      `stress: ${ms.toFixed(0)} ms, heap+external ${mb(used(heap0))} -> peak ${mb(peakHeap)} MB, rss ${mb(heap0.rss)} -> peak ${mb(peakRss)} MB, live peak ${mb(peakLive)} MB, deaths ${deaths.toFixed(0)}`,
    );
    expect(peakHeap - used(heap0)).toBeLessThan(300 * 2 ** 20);
  }, 600_000);
});

describe('fallout: shelter and days 3-14', () => {
  const run = (shelter: boolean, burst: 'surface' | 'air' = 'surface') => {
    const x = xAt([19.04, 47.5], 1000, burst);
    const sx = { ...x, scenario: { ...x.scenario, shelter } };
    return computeCasualties(sx, memoryTileProvider(denseStrip(19.04, 47.5)));
  };
  const fallout = (r: Awaited<ReturnType<typeof run>>) => r.impacts[0]!.falloutDeathsByHour[48]!;

  it('sheltering lowers fallout deaths and the later deaths, and leaves the prompt effects alone', async () => {
    const open = await run(false);
    const shel = await run(true);
    expect(fallout(open)).toBeGreaterThan(0);
    expect(fallout(shel)).toBeLessThan(fallout(open) * 0.3);
    expect(shel.impacts[0]!.falloutLaterDeaths).toBeLessThan(open.impacts[0]!.falloutLaterDeaths);
    expect(shel.impacts[0]!.deaths).toBeCloseTo(open.impacts[0]!.deaths, 6);
  });

  it('later deaths come only from surface bursts and are a share of the survivors in the bands', async () => {
    const open = await run(false);
    expect(open.impacts[0]!.falloutLaterDeaths).toBeGreaterThan(0);
    expect(open.impacts[0]!.falloutLaterDeaths).toBeLessThan(fallout(open));
    expect((await run(false, 'air')).impacts[0]!.falloutLaterDeaths).toBe(0);
  });

  it('overlapping plumes count the later deaths of a cell once', async () => {
    const one = await computeCasualties(xManyAt([19.04, 47.5], 1, 1000, 'surface'), memoryTileProvider(denseStrip(19.04, 47.5)));
    const two = await computeCasualties(xManyAt([19.04, 47.5], 2, 1000, 'surface'), memoryTileProvider(denseStrip(19.04, 47.5)));
    const later = (r: typeof one) => r.impacts.reduce((a, i) => a + i.falloutLaterDeaths, 0);
    expect(later(two)).toBeLessThanOrEqual(later(one) * 1.0001);
  });
});

describe('country, period population and building damage', () => {
  const city = () => memoryTileProvider(uniformCityTile(19.04, 47.5, 10_000, 30).tiles);

  it('stores the country of each ground zero and leaves the counts alone without a population year', async () => {
    const x = xAt([19.04, 47.5], 300, 'surface');
    const plain = await computeCasualties(x, city());
    const tagged = await computeCasualties(x, city(), undefined, new Map(), { countryOf: () => 'HUN' });
    expect(plain.impacts[0]!.iso).toBeNull();
    expect(tagged.impacts[0]!.iso).toBe('HUN');
    expect(tagged.impacts[0]!.deaths).toBeCloseTo(plain.impacts[0]!.deaths, 6);
  });

  it('a population year scales every count by the country’s population then', async () => {
    const x = xAt([19.04, 47.5], 300, 'surface');
    const now = await computeCasualties(x, city(), undefined, new Map(), { countryOf: () => 'HUN' });
    const past = { ...x, scenario: { ...x.scenario, populationYear: 1962 } };
    const then = await computeCasualties(past, city(), undefined, new Map(), { countryOf: () => 'HUN' });
    const k = popScale('HUN', 1962);
    expect(k).toBeGreaterThan(1); // Hungary had more people in 1962 than in 2025
    const a = now.impacts[0]!;
    const b = then.impacts[0]!;
    for (const f of ['deaths', 'injured', 'affected', 'firePop', 'severePop', 'moderatePop', 'falloutLaterDeaths'] as const) {
      expect(b[f]).toBeCloseTo(a[f] * k, 0);
    }
    expect(b.falloutDeathsByHour[48]!).toBeCloseTo(a.falloutDeathsByHour[48]! * k, 0);
  });

  it('counts people in the severe (≥5 psi) and moderate (2–5 psi) damage zones once, in the worst class', async () => {
    const perKm2 = 10_000 / cellAreaKm2(47.5, 1 / 120);
    const one = await computeCasualties(xAt([19.04, 47.5], 1000, 'air'), city());
    const i = one.impacts[0]!;
    const rs = radiusForPsi(5, 1000, 'air');
    const rm = radiusForPsi(2, 1000, 'air');
    expect(i.severePop / (Math.PI * rs * rs * perKm2)).toBeGreaterThan(0.9);
    expect(i.severePop / (Math.PI * rs * rs * perKm2)).toBeLessThan(1.1);
    expect(i.moderatePop / (Math.PI * (rm * rm - rs * rs) * perKm2)).toBeGreaterThan(0.9);
    expect(i.moderatePop / (Math.PI * (rm * rm - rs * rs) * perKm2)).toBeLessThan(1.1);
    // A second, smaller burst beside the first moves cells up a class but never counts a cell twice.
    const x2 = xManyAt([19.04, 47.5], 2, 1000, 'air');
    const two = await computeCasualties(x2, city());
    const sev = two.impacts.reduce((s, m) => s + m.severePop, 0);
    const mod = two.impacts.reduce((s, m) => s + m.moderatePop, 0);
    expect(sev + mod).toBeCloseTo(i.severePop + i.moderatePop, 0);
  });
});
