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

describe('expandScenario details', () => {
  const salvo = (o: object) => ({ kind: 'salvo' as const, t: 100, actor: 'a', carrier: 'icbm' as const, from: [[0, 0]] as [number, number][], targets: [{ at: [10, 10] as [number, number] }], count: 4, yieldKt: 100, burst: 'air' as const, spreadSec: 40, ...o });
  const byId = (e: ReturnType<typeof expandScenario>) => [...e.warheads].sort((a, b) => Number(a.id.split('-')[1]) - Number(b.id.split('-')[1]));

  it('round-robins sites and yields, spreads launch times', () => {
    const e = expandScenario(makeScenario({ events: [salvo({ from: [[0, 0], [5, 5]], yieldKt: [100, 300, 500] })] }));
    const w = byId(e);
    expect(w.map((x) => x.from)).toEqual([[0, 0], [5, 5], [0, 0], [5, 5]]);
    expect(w.map((x) => x.yieldKt)).toEqual([100, 300, 500, 100]);
    expect(w.map((x) => x.launchT)).toEqual([100, 110, 120, 130]);
    expect(w.map((x) => x.id)).toEqual(['0-0', '0-1', '0-2', '0-3']);
  });
  it('spreadSec 0 launches all at t; count 0 yields none', () => {
    expect(expandScenario(makeScenario({ events: [salvo({ spreadSec: 0 })] })).warheads.every((x) => x.launchT === 100)).toBe(true);
    expect(expandScenario(makeScenario({ events: [salvo({ count: 0 })] })).warheads).toHaveLength(0);
  });
  it('default weight is 1 (roughly even split)', () => {
    const e = expandScenario(makeScenario({ events: [salvo({ count: 1000, targets: [{ at: [10, 10] }, { at: [20, 20] }] })] }));
    const n = e.warheads.filter((x) => x.to[0] === 20).length;
    expect(n).toBeGreaterThan(400);
    expect(n).toBeLessThan(600);
  });
  it('meta keeps input order for equal t', () => {
    const e = expandScenario(makeScenario({ events: [{ kind: 'defcon', t: 5, level: 3 }, { kind: 'defcon', t: 5, level: 2 }, { kind: 'defcon', t: 1, level: 4 }] }));
    expect(e.meta.map((m) => (m as { level: number }).level)).toEqual([4, 3, 2]);
  });
  it('throws clear errors for invalid salvos', () => {
    const run = (o: object) => () => expandScenario(makeScenario({ events: [{ kind: 'defcon', t: 0, level: 5 }, salvo(o)] }));
    expect(run({ targets: [] })).toThrow('salvo event 1 has no targets');
    expect(run({ from: [] })).toThrow('salvo event 1 has no launch sites');
    expect(run({ yieldKt: [] })).toThrow('salvo event 1 has empty yieldKt');
    expect(run({ targets: [{ at: [1, 1], weight: 0 }] })).toThrow('non-positive target weight');
    expect(run({ targets: [{ at: [1, 1], weight: -2 }] })).toThrow('non-positive target weight');
  });
});
