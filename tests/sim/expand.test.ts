import { describe, expect, it } from 'vitest';
import { expandScenario } from '../../src/sim/expand';
import { positionAt } from '../../src/sim/flight';
import { makeScenario } from '../fixtures/scenario';

describe('expandScenario', () => {
  it('expands salvos deterministically', () => {
    const s = makeScenario({ events: [{ kind: 'salvo', t: 0, actor: 'a', carrier: 'icbm', from: [[0, 0]], targets: [{ at: [10, 10] }, { at: [20, 20], weight: 3 }], count: 100, yieldKt: [100, 300], burst: 'air', spreadSec: 60 }] });
    const e1 = expandScenario(s), e2 = expandScenario(s);
    expect(e1.warheads).toHaveLength(100);
    expect(e1.warheads).toEqual(e2.warheads);
    expect(e1.warheads.filter((w) => w.to[0] === 20).length).toBeGreaterThan(60);
    for (let i = 1; i < 100; i++) expect(e1.warheads[i]!.detT).toBeGreaterThanOrEqual(e1.warheads[i - 1]!.detT);
    const w = e1.warheads[0]!;
    expect(positionAt(w, w.launchT - 1)).toBeNull();
    expect(positionAt(w, (w.launchT + w.detT) / 2)!.progress).toBeCloseTo(0.5, 6);
  });
  it('expands single launches and splits meta', () => {
    const name = { en: 'X', de: 'X', hu: 'X' };
    const s = makeScenario({ events: [
      { kind: 'defcon', t: 50, level: 2 },
      { kind: 'launch', t: 10, actor: 'a', carrier: 'bomber', from: [0, 0], to: { at: [10, 0], name }, yieldKt: 50, burst: 'surface' },
      { kind: 'defcon', t: 5, level: 3 },
    ] });
    const e = expandScenario(s);
    expect(e.warheads).toHaveLength(1);
    expect(e.warheads[0]!.id).toBe('1-0');
    expect(e.warheads[0]!.targetName).toEqual(name);
    expect(e.warheads[0]!.detT).toBeGreaterThan(10);
    expect(e.meta.map((m) => m.t)).toEqual([5, 50]);
  });
});
