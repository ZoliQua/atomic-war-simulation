import { describe, expect, it } from 'vitest';
import { cellAreaKm2, destination, greatCircle, haversineKm, unwrapPath } from '../../src/sim/geo';

describe('geo', () => {
  it('haversineKm', () => {
    expect(haversineKm([2.3522, 48.8566], [-0.1276, 51.5072])).toBeCloseTo(343.5, 0);
    expect(haversineKm([0, 0], [180, 0])).toBeCloseTo(Math.PI * 6371.0088, 0);
  });
  it('destination', () => {
    const d = destination([19.04, 47.5], 90, 100);
    expect(haversineKm([19.04, 47.5], d)).toBeCloseTo(100, 3);
  });
  it('greatCircle + unwrapPath', () => {
    const gc = greatCircle([-122.4, 37.8], [139.7, 35.7], 64);
    expect(gc).toHaveLength(65);
    expect(gc[0]).toEqual([-122.4, 37.8]);
    expect(gc[64]).toEqual([139.7, 35.7]);
    const u = unwrapPath(gc);
    for (let i = 1; i < u.length; i++) expect(Math.abs(u[i]![0] - u[i - 1]![0])).toBeLessThan(180);
  });
  it('cellAreaKm2', () => {
    expect(cellAreaKm2(0, 1 / 120)).toBeCloseTo(0.8586, 3);
    expect(cellAreaKm2(60, 1 / 120)).toBeCloseTo(0.8586 * 0.5, 2);
  });
});
