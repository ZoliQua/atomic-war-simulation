import { describe, it, expect } from 'vitest';
import { expandScenario } from '../../src/sim/expand';
import { computeState } from '../../src/sim/timeline';
import type { SimState } from '../../src/sim/types';
import { makeScenario } from '../fixtures/scenario';
import { fakeCasualties } from '../fixtures/casualties';

const nm = (s: string) => ({ en: s, de: s, hu: s });
const fixtureScenario = makeScenario({
  durationSec: 7200,
  events: [
    { kind: 'defcon', t: 100, level: 3 },
    { kind: 'defcon', t: 500, level: 1 },
    { kind: 'caption', t: 200, durationSec: 50, text: nm('cap') },
    { kind: 'log', t: 300, text: nm('scenario log'), severity: 'warn' },
    { kind: 'launch', t: 10, actor: 'a', carrier: 'icbm', from: [37, 55], to: { at: [-77, 38.9], name: nm('DC') }, yieldKt: 300, burst: 'air' },
    { kind: 'salvo', t: 400, actor: 'a', carrier: 'slbm', from: [[10, 60]], targets: [{ at: [-74, 40.7] }, { at: [-87.6, 41.9], name: nm('Chicago') }], count: 6, yieldKt: [100, 1200], burst: 'surface', spreadSec: 60 },
  ],
});

describe('computeState', () => {
  const x = expandScenario(fixtureScenario);
  const c = fakeCasualties(x);

  it('seek equals playthrough', () => {
    let last!: SimState; let tEnd = 0;
    for (let t = 0; t <= x.scenario.durationSec; t += 7) { last = computeState(x, c, t); tEnd = t; }
    expect(computeState(x, c, tEnd)).toEqual(last);
    expect(computeState(x, c, 1234).stats).toEqual((() => { computeState(x, c, 9999); return computeState(x, c, 1234).stats; })());
    expect(computeState(x, c, -1).stats.detonations).toBe(0);
    const end = computeState(x, c, 1e9);
    expect(end.stats.detonations).toBe(x.warheads.length);
    expect(end.stats.megatons).toBeCloseTo(x.warheads.reduce((s, w) => s + w.yieldKt, 0) / 1000, 6);
    expect(end.arsenalLeft['a']).toBe(1000 - x.warheads.filter((w) => w.actor === 'a').length);
  });

  it('defcon, captions, log', () => {
    expect(computeState(x, c, 0).defcon).toBe(5);
    expect(computeState(x, c, 100).defcon).toBe(3);
    expect(computeState(x, c, 600).defcon).toBe(1);
    expect(computeState(x, c, 199).captions).toEqual([]);
    expect(computeState(x, c, 249.9).captions).toEqual([nm('cap')]);
    expect(computeState(x, c, 250).captions).toEqual([]);
    const log = computeState(x, c, 1e9).log;
    expect(log.length).toBe(x.warheads.length + 1);
    expect(log.map((e) => e.t)).toEqual([...log.map((e) => e.t)].sort((a, b) => a - b));
    expect(log.find((e) => e.text.en === 'scenario log')?.severity).toBe('warn');
    const det = log.find((e) => e.text.en.includes('DC'))!;
    expect(det.text.en).toContain('DC');
    expect(det.text.en).toContain('300 kt');
    expect(det.text.de).toContain('300 kt');
    expect(computeState(x, c, 299).log.every((e) => e.t <= 299)).toBe(true);
  });

  it('in flight, recent, arsenal', () => {
    const w = x.warheads[0]!; // icbm, launched at t=10 by the only launch event
    const mid = computeState(x, c, (w.launchT + w.detT) / 2);
    expect(mid.inFlight.some((f) => f.w.id === w.id)).toBe(true);
    expect(mid.arsenalLeft['a']).toBeLessThan(1000);
    expect(computeState(x, c, 9).arsenalLeft['a']).toBe(1000);
    const after = computeState(x, c, w.detT + 30);
    expect(after.recent.find((r) => r.w.id === w.id)?.age).toBeCloseTo(30);
    expect(after.inFlight.some((f) => f.w.id === w.id)).toBe(false);
    expect(computeState(x, c, w.detT + 60).recent.some((r) => r.w.id === w.id)).toBe(false);
  });

  it('casualties: prompt plus interpolated fallout; null is zero', () => {
    const w = x.warheads[0]!;
    const s = computeState(x, c, w.detT + 1800); // 0.5 h
    const t = w.detT + 1800;
    let deaths = 0, injured = 0;
    x.warheads.forEach((v, i) => {
      if (v.detT > t) return;
      const h = Math.min(48, (t - v.detT) / 3600);
      deaths += c.impacts[i]!.deaths + (v.yieldKt * h) / 4;
      injured += c.impacts[i]!.injured + (v.yieldKt * h) / 2;
    });
    expect(s.stats.deaths).toBeCloseTo(deaths, 2);
    expect(s.stats.injured).toBeCloseTo(injured, 2);
    expect(computeState(x, c, 1e9).stats.deaths).toBeCloseTo(x.warheads.reduce((a, v) => a + v.yieldKt * 10 + v.yieldKt * 12, 0), 0);
    expect(computeState(x, null, 1e9).stats).toMatchObject({ deaths: 0, injured: 0, affected: 0 });
    expect(computeState(x, null, 1e9).stats.detonations).toBe(x.warheads.length);
  });
});
