import { describe, expect, it } from 'vitest';
import { flightDurationSec, positionAt } from '../../src/sim/flight';
import { BOMBER_FLIGHT, CRUISE_FLIGHT, ICBM_FLIGHT, SHORT_RANGE_FLIGHT, SLBM_FLIGHT } from '../../src/sim/params';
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
    expect(flightDurationSec('mrbm', 1000)).toBe(480);
    expect(flightDurationSec('fighter', 100)).toBe(960);
  });
  it('reads every carrier coefficient from params, bit-identical to the former inline formulas', () => {
    expect(ICBM_FLIGHT).toEqual({ baseSec: 600, secPerKm: 0.12 });
    expect(SLBM_FLIGHT).toEqual({ baseSec: 300, secPerKm: 0.1 });
    expect(BOMBER_FLIGHT).toEqual({ baseSec: 0, secPerKm: 4.0 });
    expect(CRUISE_FLIGHT).toEqual({ baseSec: 0, secPerKm: 4.5 });
    expect(SHORT_RANGE_FLIGHT).toEqual({ baseSec: 60, secPerKm: 0.4 });
    for (const d of [0, 1, 37.3, 123.456, 999.9, 2718.28, 9876.5]) {
      expect(flightDurationSec('icbm', d)).toBe(600 + 0.12 * d);
      expect(flightDurationSec('slbm', d)).toBe(300 + 0.1 * d);
      expect(flightDurationSec('bomber', d)).toBe(4.0 * d);
      expect(flightDurationSec('cruise', d)).toBe(4.5 * d);
      expect(flightDurationSec('srbm', d)).toBe(60 + 0.4 * d);
      expect(flightDurationSec('tactical', d)).toBe(60 + 0.4 * d);
    }
  });
  it('mrbm: about 8 min at 1000 km and 16 min at 3000 km (minimum-energy trajectory)', () => {
    expect(flightDurationSec('mrbm', 1000) / 60).toBeCloseTo(8, 0);
    expect(flightDurationSec('mrbm', 3000) / 60).toBeCloseTo(16, 0);
  });
  it('fighter is faster than a strategic bomber over long distances but has a longer start-up', () => {
    expect(flightDurationSec('fighter', 10)).toBeGreaterThan(flightDurationSec('bomber', 10));
    expect(flightDurationSec('fighter', 2000)).toBeLessThan(flightDurationSec('bomber', 2000));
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
