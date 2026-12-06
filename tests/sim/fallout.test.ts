import { describe, expect, it } from 'vitest';
import { type LngLat, destination } from '../../src/sim/geo';
import { arrivalHours, bandAt, plumeLengthKm, plumePolygon, windBearingDeg } from '../../src/sim/fallout';

describe('fallout', () => {
  const gz: LngLat = [19, 47];
  it('wind bearing by latitude band', () => {
    expect(windBearingDeg(47)).toBe(90);
    expect(windBearingDeg(10)).toBe(270);
    expect(windBearingDeg(-45)).toBe(90);
    expect(windBearingDeg(70)).toBe(270);
    expect(windBearingDeg(47, 123)).toBe(123);
  });
  it('plume length scaling', () => {
    expect(plumeLengthKm('lethal', 1000)).toBeCloseTo(90, 6);
    expect(plumeLengthKm('light', 1000)).toBeCloseTo(300, 6);
    expect(plumeLengthKm('severe', 1)).toBeCloseTo(160 * 0.001 ** 0.45, 6);
  });
  it('bandAt', () => {
    const down = destination(gz, 90, 50);
    const up = destination(gz, 270, 50);
    expect(bandAt(down, gz, 1000, 90)).toBe('lethal');
    expect(bandAt(up, gz, 1000, 90)).toBeNull();
    expect(bandAt(destination(gz, 90, 250), gz, 1000, 90)).toBe('light');
    expect(bandAt(destination(gz, 90, 120), gz, 1000, 90)).toBe('severe');
    expect(bandAt(destination(gz, 0, 50), gz, 1000, 90)).toBeNull();
    expect(bandAt(gz, gz, 1000, 90)).toBe('lethal');
  });
  it('arrivalHours', () => {
    expect(arrivalHours(destination(gz, 90, 50), gz, 90)).toBeCloseTo(50 / 24, 2);
    expect(arrivalHours(destination(gz, 270, 50), gz, 90)).toBe(0);
  });
  it('plumePolygon growth', () => {
    expect(plumePolygon(gz, 1000, 90, 'light', 0).length).toBeLessThanOrEqual(1);
    expect(plumePolygon(gz, 1000, 90, 'light', -3)).toEqual([]);
    const poly = plumePolygon(gz, 1000, 90, 'light', 5); // 120 km downwind
    expect(poly).toHaveLength(48);
    const east = Math.max(...poly.map((p) => p[0]));
    expect(east).toBeLessThanOrEqual(destination(gz, 90, 121)[0] + 1e-6);
    const full = plumePolygon(gz, 1000, 90, 'light', 48);
    expect(full).toHaveLength(48);
    expect(Math.max(...full.map((p) => p[0]))).toBeGreaterThan(east);
  });
  it('plumePolygon near the antimeridian never streaks', () => {
    for (const h of [6, 48]) {
      const poly = plumePolygon([179.5, 10], 1000, 270 - 180, 'light', h);
      expect(poly.length).toBeGreaterThan(2);
      for (let i = 1; i < poly.length; i++) expect(Math.abs(poly[i]![0] - poly[i - 1]![0])).toBeLessThan(180);
      for (const p of poly) expect(Math.abs(p[0] - 179.5)).toBeLessThanOrEqual(180);
    }
  });
});
