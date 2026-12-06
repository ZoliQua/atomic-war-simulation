import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Layer } from '@deck.gl/core';
import { computeState } from '../../src/sim/timeline';
import type { LngLat } from '../../src/sim/geo';
import type { ExpandedScenario, SimState, Warhead } from '../../src/sim/types';
import { makeScenario } from '../fixtures/scenario';

type SimLayersModule = typeof import('../../src/render/simLayers');

/**
 * Scenario launched in salvos (big enough to push trail rows into the shared pool), with long flights, mixed burst types and repeated ground zeros, so that at a
 * given t there are warheads in flight, recent flashes, settled detonations and (deduplicated) plumes.
 */
function scenario(prefix: string, n: number, lngOffset: number, salvo: number): ExpandedScenario {
  const warheads: Warhead[] = [];
  for (let k = 0; k < n; k++) {
    const from: LngLat = [lngOffset - 40, 40];
    const to: LngLat = [lngOffset + (k % 7) * 1.5, 45 + (k % 5)];
    const launchT = Math.floor(k / salvo) * 400 + (k % salvo) * 0.5;
    warheads.push({
      id: `${prefix}${String(k).padStart(4, '0')}`,
      actor: 'a',
      carrier: 'icbm',
      from,
      to,
      launchT,
      detT: launchT + 600 + (k % 3) * 120,
      yieldKt: k % 2 ? 300 : 800,
      burst: k % 3 === 0 ? 'surface' : 'air',
      path: [from, [lngOffset - 20, 50], to],
    });
  }
  return { scenario: makeScenario(), warheads, meta: [] };
}

const opts = {
  quality: 'high' as const,
  show: { trajectories: true, rings: true, fallout: true },
  actorColors: { a: [255, 80, 40] as [number, number, number] },
};

const ids = (rows: Warhead[]) => rows.map((w) => w.id);
const byId = (layers: Layer[], id: string) => layers.find((l) => l.id === id)!.props as unknown as Record<string, unknown>;

/** Everything the layer data depends on, by value (warhead ids, plume params), for comparison across modules. */
function snapshot(layers: Layer[], s: SimState) {
  const tr = byId(layers, 'trajectories') as { data: Warhead[]; fresh: Warhead[] };
  const liveTrails = [...tr.data, ...tr.fresh]
    .filter((w) => w.launchT <= s.t && s.t <= w.detT + 40)
    .map((w) => w.id)
    .sort();
  const rings = byId(layers, 'rings') as { data: Warhead[]; settled: Warhead[]; fresh: Warhead[] };
  const flashes = byId(layers, 'flashes') as { markers: Warhead[]; freshMarkers: Warhead[] };
  const fallout = byId(layers, 'fallout') as { data: { band: string; params: number[] }[] };
  return {
    liveTrails,
    heads: (byId(layers, 'heads') as { data: { length: number } }).data.length,
    rings: { count: rings.data.length, settled: ids(rings.settled), fresh: ids(rings.fresh) },
    markers: { settled: ids(flashes.markers), fresh: ids(flashes.freshMarkers) },
    fallout: fallout.data.map((r) => `${r.band}|${r.params.map((v) => v.toFixed(6)).join(',')}`),
  };
}

async function freshModule(): Promise<SimLayersModule> {
  vi.resetModules();
  return import('../../src/render/simLayers');
}

/** Cold evaluation: a brand-new module (empty caches) asked once for t. */
async function cold(x: ExpandedScenario, t: number) {
  const m = await freshModule();
  const s = computeState(x, null, t);
  return snapshot(m.buildSimLayers(s, opts), s);
}

describe('buildSimLayers determinism (seek == playback, across scenario switches)', () => {
  const A = scenario('A', 1200, 30, 300);
  const B = scenario('B', 600, -90, 300);
  const C = scenario('C', 1200, 30, 300); // same shape and counts as A, different warhead objects/ids
  let m: SimLayersModule;
  beforeAll(async () => {
    m = await freshModule();
  });

  const warm = (x: ExpandedScenario, t: number) => {
    const s = computeState(x, null, t);
    return { s, snap: snapshot(m.buildSimLayers(s, opts), s) };
  };

  it('sequential playback, seek back, jump forward and scenario switches match a cold evaluation', async () => {
    // Playback in 60× frame-sized steps through the busy part of A, sampling along the way.
    const checkpoints = new Set([900, 1500, 2100, 2700]);
    for (let t = 0; t <= 2700; t += 10) {
      const { s, snap } = warm(A, t);
      if (!checkpoints.has(t)) continue;
      expect(snap, `playback t=${t}`).toEqual(await cold(A, t));
      // Sanity: the snapshot reflects the state (every live trail and detonation present).
      const expectTrails = [...s.inFlight.map((f) => f.w.id), ...s.recent.filter((r) => r.age <= 40).map((r) => r.w.id)];
      expect(snap.liveTrails).toEqual([...new Set(expectTrails)].sort());
      expect(snap.rings.count).toBe(s.detonated.length);
      expect(snap.rings.settled.length + snap.rings.fresh.length).toBe(s.detonated.length);
      expect(snap.markers.settled.length + snap.markers.fresh.length).toBe(s.detonated.length);
    }

    const steps: [string, ExpandedScenario, number][] = [
      ['seek back', A, 1200],
      ['play on', A, 1210],
      ['jump forward', A, 3300],
      ['seek to start', A, 0],
      ['jump to end', A, 9000],
      ['switch to B', B, 1500],
      ['B seek back', B, 700],
      ['back to A', A, 1500],
      ['A again later', A, 1530],
      ['same-shape switch to C', C, 1530],
      ['back to A, same t', A, 1530],
    ];
    for (const [label, x, t] of steps) {
      expect(warm(x, t).snap, `${label} t=${t}`).toEqual(await cold(x, t));
    }
  });

  it('wind override change rebuilds fallout to the cold result', async () => {
    const t = 2400;
    m.buildSimLayers(computeState(A, null, t), opts);
    const s = computeState(A, null, t);
    const windy = { ...opts, windOverrideDeg: 135 };
    const warmFallout = snapshot(m.buildSimLayers(s, windy), s).fallout;
    const c = await freshModule();
    expect(warmFallout).toEqual(snapshot(c.buildSimLayers(s, windy), s).fallout);
  });

  it('resetSimLayerCaches yields the cold result after a scenario switch', async () => {
    warm(A, 2000);
    m.resetSimLayerCaches();
    expect(warm(B, 1800).snap).toEqual(await cold(B, 1800));
  });
});
