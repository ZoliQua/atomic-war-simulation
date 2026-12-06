import { describe, expect, it } from 'vitest';
import { flightDurationSec, positionAt } from '../../src/sim/flight';
import { mulberry32 } from '../../src/sim/rng';
import type { Warhead } from '../../src/sim/types';

describe('flight', () => {
  it('flightDurationSec per carrier', () => {
    expect(flightDurationSec('icbm', 10000)).toBe(1800);
    expect(flightDurationSec('slbm', 1000)).toBe(400);
    expect(flightDurationSec('bomber', 100)).toBe(400);
    expect(flightDurationSec('cruise', 100)).toBe(450);
    expect(flightDurationSec('srbm', 100)).toBe(100);
    expect(flightDurationSec('tactical', 100)).toBe(100);
  });
  it('mulberry32 is deterministic and in [0,1)', () => {
    const a = mulberry32(1), b = mulberry32(1);
    for (let i = 0; i < 50; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('mulberry32(42) first value is pinned', () => {
    expect(mulberry32(42)()).toBeCloseTo(0.6011037519201636, 10);
  });
  it('positionAt', () => {
    const w: Warhead = { id: 'x', actor: 'a', carrier: 'icbm', from: [0, 0], to: [10, 0], launchT: 10, detT: 30, yieldKt: 1, burst: 'air', path: [[0, 0], [5, 0], [10, 0]] };
    expect(positionAt(w, 9)).toBeNull();
    expect(positionAt(w, 31)).toBeNull();
    expect(positionAt(w, 20)!.progress).toBeCloseTo(0.5, 6);
    expect(positionAt(w, 20)!.pos[0]).toBeCloseTo(5, 6);
  });
});
