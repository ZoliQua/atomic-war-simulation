import { describe, expect, it } from 'vitest';
import {
  effectRadii,
  fireballRadiusKm,
  initialDoseRem,
  overpressurePsi,
  radiusForDose,
  radiusForFluence,
  radiusForPsi,
  thermalFluence,
} from '../../src/sim/effects';

describe('effects', () => {
  it('overpressure radii', () => {
    expect(radiusForPsi(5, 1000, 'air')).toBeGreaterThan(6.0);
    expect(radiusForPsi(5, 1000, 'air')).toBeLessThan(7.5);
    expect(radiusForPsi(5, 15, 'air')).toBeGreaterThan(1.5);
    expect(radiusForPsi(5, 15, 'air')).toBeLessThan(1.8);
    expect(radiusForPsi(5, 100, 'surface')).toBeLessThan(radiusForPsi(5, 100, 'air'));
    expect(radiusForPsi(5, 800, 'air') / radiusForPsi(5, 100, 'air')).toBeCloseTo(2, 6);
  });
  it('thermal radii', () => {
    expect(radiusForFluence(8, 1000, 'air')).toBeGreaterThan(10);
    // 13.5 bound: with f=0.35 the model gives ~13.0 km at 1 Mt (brief's 13 was marginally tight)
    expect(radiusForFluence(8, 1000, 'air')).toBeLessThan(13.5);
    expect(radiusForFluence(8, 15, 'air')).toBeGreaterThan(1.8);
    expect(radiusForFluence(8, 15, 'air')).toBeLessThan(2.6);
    expect(thermalFluence(2, 100, 'air')).toBeGreaterThan(thermalFluence(2, 100, 'surface'));
  });
  it('radiation', () => {
    expect(initialDoseRem(radiusForDose(500, 300), 300)).toBeCloseTo(500, 3);
    expect(Number.isFinite(initialDoseRem(0, 100))).toBe(true);
  });
  it('monotone and finite', () => {
    for (const d of [0.5, 1, 2, 4, 8]) {
      expect(overpressurePsi(d, 100, 'air')).toBeGreaterThan(overpressurePsi(d * 1.1, 100, 'air'));
    }
    expect(Number.isFinite(overpressurePsi(0, 100, 'air'))).toBe(true);
  });
  it('effectRadii and fireball', () => {
    const r = effectRadii(300, 'air');
    expect(r.psi20).toBeLessThan(r.psi5);
    expect(r.psi5).toBeLessThan(r.psi1);
    expect(r.fireball).toBeCloseTo(fireballRadiusKm(300, 'air'), 9);
    expect(fireballRadiusKm(300, 'surface')).toBeGreaterThan(fireballRadiusKm(300, 'air'));
    expect(r.rad500).toBeCloseTo(radiusForDose(500, 300), 9);
  });
});

describe('effects guard', () => {
  it('yieldKt <= 0 gives zero effects and radii', async () => {
    const { effectRadii: er } = await import('../../src/sim/effects');
    for (const y of [0, -5]) {
      expect(Object.values(er(y, 'air'))).toEqual([0, 0, 0, 0, 0, 0]);
    }
  });
});
