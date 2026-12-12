import { describe, expect, it } from 'vitest';
import { altitudeAt, apogeeM, loftedPath, mergeInject, onNearSide } from '../../src/render/globe';
import { greatCircle, unwrapPath } from '../../src/sim/geo';
import type { Carrier, Warhead } from '../../src/sim/types';

function warhead(carrier: Carrier, from: [number, number], to: [number, number]): Warhead {
  return {
    id: 'w', actor: 'a', carrier, from, to, launchT: 0, detT: 1000, yieldKt: 100, burst: 'air',
    path: unwrapPath(greatCircle(from, to, 64)),
  };
}

describe('lofted trajectories (globe view)', () => {
  it('a long-range ICBM peaks at the 1,300 km cap at mid-flight and starts and ends on the ground', () => {
    const w = warhead('icbm', [37.6, 55.7], [-77, 38.9]); // Moscow → Washington, ~7,800 km
    expect(apogeeM(w)).toBe(1_300_000);
    expect(altitudeAt(w, 0)).toBe(0);
    expect(altitudeAt(w, 1)).toBe(0);
    expect(altitudeAt(w, 0.5)).toBe(1_300_000);
  });

  it('a short-range missile peaks at about a quarter of its ground range', () => {
    const w = warhead('srbm', [74.3, 31.5], [74.9, 32.7]); // ~145 km
    expect(apogeeM(w) / 1000).toBeGreaterThan(30);
    expect(apogeeM(w) / 1000).toBeLessThan(40);
  });

  it('aircraft and cruise missiles fly flat, just above the surface', () => {
    const w = warhead('cruise', [0, 50], [10, 50]);
    expect(altitudeAt(w, 0)).toBe(10_000);
    expect(altitudeAt(w, 0.5)).toBe(10_000);
  });

  it('the lofted path keeps every ground vertex and adds an altitude', () => {
    const w = warhead('icbm', [0, 0], [90, 0]);
    const p = loftedPath(w);
    expect(p).toHaveLength(w.path.length);
    expect(p[0]).toEqual([w.path[0]![0], w.path[0]![1], 0]);
    expect(p[32]![2]).toBeCloseTo(altitudeAt(w, 0.5));
    expect(loftedPath(w)).toBe(p); // cached
  });
});

describe('near side of the globe', () => {
  it('points within 80° of the view centre are visible, antipodes are not', () => {
    const c = { longitude: 20, latitude: 45 };
    expect(onNearSide([20, 45], c)).toBe(true);
    expect(onNearSide([80, 30], c)).toBe(true);
    expect(onNearSide([-160, -45], c)).toBe(false);
    expect(onNearSide([-130, 40], c)).toBe(false);
  });
});

describe('shader injection merge', () => {
  it('concatenates code for the same hook and keeps the rest', () => {
    expect(mergeInject({ a: 'x', b: 'y' }, { b: 'z', c: 'w' })).toEqual({ a: 'x', b: 'y\nz', c: 'w' });
    expect(mergeInject(undefined, { c: 'w' })).toEqual({ c: 'w' });
  });
});
