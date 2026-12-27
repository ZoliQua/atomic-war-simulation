import { describe, expect, it } from 'vitest';
import type { Layer } from '@deck.gl/core';
import { buildSimLayers, newDetonationYieldKt, pixelFloorScale, trailTimestamps, type SimLayerOptions } from '../../src/render/simLayers';
import { computeState } from '../../src/sim/timeline';
import type { LngLat } from '../../src/sim/geo';
import type { Warhead } from '../../src/sim/types';
import { xManyAt } from '../fixtures/scenario';

const opts: SimLayerOptions = {
  quality: 'high',
  show: { trajectories: true, rings: true, fallout: true },
  actorColors: { a: [255, 80, 40] },
};

const ids = (layers: Layer[]) => layers.map((l) => l.id);

describe('buildSimLayers', () => {
  const x = xManyAt([30, 50], 5, 300, 'surface');
  const s = computeState(x, null, 7200);

  it('returns the six stable layer ids when everything is shown (fallout drawn first, fire areas under the rings)', () => {
    const layers = buildSimLayers(s, opts);
    expect([...ids(layers)].sort()).toEqual(['fallout', 'fires', 'flashes', 'heads', 'rings', 'trajectories']);
    expect(ids(layers)[0]).toBe('fallout');
    expect(ids(layers).indexOf('fires')).toBeLessThan(ids(layers).indexOf('rings'));
  });

  it('omits the fire areas when hidden', () => {
    expect(ids(buildSimLayers(s, { ...opts, show: { ...opts.show, fires: false } }))).not.toContain('fires');
  });

  it('omits fallout when hidden', () => {
    const layers = buildSimLayers(s, { ...opts, show: { ...opts.show, fallout: false } });
    expect(ids(layers)).not.toContain('fallout');
    expect(ids(layers)).toContain('rings');
  });

  it('rings data length equals detonated.length', () => {
    const rings = buildSimLayers(s, opts).find((l) => l.id === 'rings')!;
    expect(s.detonated.length).toBe(5);
    expect((rings.props.data as unknown[]).length).toBe(s.detonated.length);
    const { settled, fresh } = rings.props as unknown as { settled: Warhead[]; fresh: Warhead[] };
    expect(settled.length + fresh.length).toBe(s.detonated.length);
    expect([...settled, ...fresh]).toEqual(s.detonated);
  });

  it('plume polygons use unwrapped coordinates across the antimeridian', () => {
    const gz: LngLat = [179.5, 50]; // mid-latitude: plume travels east, across ±180
    const sx = computeState(xManyAt(gz, 3, 1000, 'surface'), null, 6 * 3600);
    const fallout = buildSimLayers(sx, opts).find((l) => l.id === 'fallout')!;
    const rows = fallout.props.data as { polygon: LngLat[] }[];
    expect(rows.length).toBeGreaterThan(0);
    let crosses = false;
    for (const { polygon } of rows) {
      for (let i = 0; i < polygon.length; i++) {
        const p = polygon[i]!;
        const q = polygon[(i + 1) % polygon.length]!;
        expect(Math.abs(q[0] - p[0])).toBeLessThan(180);
        expect(Math.abs(p[0] - gz[0])).toBeLessThan(180);
        if (p[0] > 180) crosses = true;
      }
    }
    expect(crosses).toBe(true);
  });

  it('stacked surface bursts on one ground zero share a single plume per band', () => {
    const fallout = buildSimLayers(s, opts).find((l) => l.id === 'fallout')!;
    const rows = fallout.props.data as { band: string }[];
    expect(rows.map((r) => r.band).sort()).toEqual(['lethal', 'light', 'severe']);
  });

  it('trajectories data holds the in-flight warheads', () => {
    const sf = computeState(xManyAt([10, 10], 4), null, 2.5); // launches at 0..3, detonations at 1..4
    const trails = buildSimLayers(sf, opts).find((l) => l.id === 'trajectories')!;
    const props = trails.props as unknown as { data: Warhead[]; fresh: Warhead[] };
    const rows = [...props.data, ...props.fresh];
    expect(sf.inFlight.length).toBeGreaterThan(0);
    for (const f of sf.inFlight) expect(rows).toContain(f.w);
    const heads = buildSimLayers(sf, opts).find((l) => l.id === 'heads')!;
    expect((heads.props.data as unknown[]).length).toBe(sf.inFlight.length);
  });

  it('keeps heads but drops trails when trajectories are hidden (every warhead stays rendered)', () => {
    const layers = buildSimLayers(s, { ...opts, show: { trajectories: false, rings: false, fallout: false, fires: false } });
    expect(ids(layers)).toEqual(['heads', 'flashes']);
  });
});

describe('trailTimestamps', () => {
  it('is linear from launch to detonation along the path, cached per warhead', () => {
    const w = { launchT: 100, detT: 300, path: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] } as unknown as Warhead;
    const ts = trailTimestamps(w);
    expect([...ts]).toEqual([100, 150, 200, 250, 300]);
    expect(trailTimestamps(w)).toBe(ts);
  });
});

describe('newDetonationYieldKt', () => {
  it('sums yields detonated since the previous frame, zero when not moving forward', () => {
    const x = xManyAt([10, 10], 5, 200); // detonations at t = 1..5
    const s = computeState(x, null, 4.5);
    expect(newDetonationYieldKt(s, 2.5)).toBe(400); // t = 3, 4
    expect(newDetonationYieldKt(s, 4.5)).toBe(0);
    expect(newDetonationYieldKt(s, 10)).toBe(0); // seek backwards
  });
});

describe('regional-zoom legibility styles', () => {
  it('rings keep graded minimum pixel radii, outer rings larger than the 6 px ember marker', async () => {
    const { RINGS } = await import('../../src/render/simLayers');
    const px = RINGS.map((r) => r.minPx); // ordered outermost first
    for (let i = 1; i < px.length; i++) expect(px[i]!).toBeLessThan(px[i - 1]!);
    expect(px[0]!).toBeGreaterThan(6);
  });
  it('plume outlines: lethal strongest, light band stays subtle', async () => {
    const { SIM_COLORS } = await import('../../src/render/simLayers');
    const o = SIM_COLORS.falloutOutline;
    expect(o.lethal[3]).toBeGreaterThan(o.severe[3]);
    expect(o.severe[3]).toBeGreaterThan(o.light[3]);
    expect(o.light[3]).toBeLessThanOrEqual(64);
  });
});

describe('pixelFloorScale', () => {
  it('keeps full size from regional zoom in, halves at world zoom, and is quantized', () => {
    expect(pixelFloorScale(4)).toBe(1);
    expect(pixelFloorScale(7)).toBe(1);
    expect(pixelFloorScale(2)).toBe(0.5);
    expect(pixelFloorScale(1.2)).toBe(0.5);
    expect(pixelFloorScale(3)).toBe(0.75);
    expect(pixelFloorScale(3.01)).toBe(pixelFloorScale(3));
  });
});
