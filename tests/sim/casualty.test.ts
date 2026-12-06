import { describe, expect, it } from 'vitest';
import { applyProb, isAffected, promptProbabilities } from '../../src/sim/casualty';
import { initialDoseRem, overpressurePsi, radiusForPsi, thermalFluence } from '../../src/sim/effects';
import { interpLogAnchors } from '../../src/sim/params';

describe('casualty', () => {
  it('ground zero is near-certain death', () => {
    expect(promptProbabilities(0.1, 100, 'air').death).toBeGreaterThan(0.97);
  });
  it('far away is unharmed', () => {
    const far = promptProbabilities(50, 100, 'air');
    expect(far.death).toBe(0);
    expect(far.injury).toBe(0);
  });
  it('5 psi radius gives intermediate death', () => {
    const p5 = promptProbabilities(radiusForPsi(5, 100, 'air'), 100, 'air');
    expect(p5.death).toBeGreaterThan(0.15);
    expect(p5.death).toBeLessThan(0.6);
  });
  it('death is continuous in distance and death+injury <= 1', () => {
    for (let d = 0.2; d < 10; d += 0.01) {
      const a = promptProbabilities(d, 100, 'air');
      const b = promptProbabilities(d + 0.01, 100, 'air');
      expect(Math.abs(a.death - b.death)).toBeLessThan(0.05);
      expect(a.death + a.injury).toBeLessThanOrEqual(1 + 1e-12);
    }
  });
  it('applyProb conserves population', () => {
    const p = { death: 0.5, injury: 0.3 };
    const s = applyProb(applyProb({ u: 1, i: 0 }, p), p);
    expect(s.u + s.i).toBeLessThanOrEqual(1);
    expect(s.u).toBeCloseTo(0.04, 6);
    expect(s.i).toBeCloseTo(0.21, 6);
  });
  it('applyProb never goes negative from float error', () => {
    const s = applyProb({ u: 1, i: 0 }, { death: 0.6, injury: 0.4000000000000001 });
    expect(1 - 0.6 - 0.4000000000000001).toBeLessThan(0);
    expect(s.u).toBe(0);
    expect(s.i).toBeGreaterThanOrEqual(0);
    expect(applyProb({ u: 0, i: 1 }, { death: 1.0000000000000002, injury: 0 }).i).toBe(0);
  });
  it('isAffected uses psi>=1 or fluence>=3', () => {
    expect(isAffected(0.5, 100, 'air')).toBe(true);
    expect(isAffected(500, 100, 'air')).toBe(false);
    const d = 20;
    expect(isAffected(d, 100, 'air')).toBe(
      overpressurePsi(d, 100, 'air') >= 1 || thermalFluence(d, 100, 'air') >= 3,
    );
  });
  it('interpLogAnchors clamps and interpolates in ln x', () => {
    const a = [[1, 0], [100, 1]] as const;
    expect(interpLogAnchors(0, a)).toBe(0);
    expect(interpLogAnchors(-5, a)).toBe(0);
    expect(interpLogAnchors(1000, a)).toBe(1);
    expect(interpLogAnchors(10, a)).toBeCloseTo(0.5, 12);
  });
  it('non-positive yield yields no effects (guard)', () => {
    for (const y of [0, -1]) {
      expect(overpressurePsi(1, y, 'air')).toBe(0);
      expect(thermalFluence(1, y, 'air')).toBe(0);
      expect(initialDoseRem(1, y)).toBe(0);
      expect(promptProbabilities(1, y, 'air')).toEqual({ death: 0, injury: 0 });
    }
  });
});
