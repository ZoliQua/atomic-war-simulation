import { describe, it, expect } from 'vitest';
import { expandScenario } from '../../src/sim/expand';
import { burnedPopAt, computeState, falloutLaterAt, impactAt, statsAt } from '../../src/sim/timeline';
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

  it('statsAt gives the same counters as computeState, with or without casualties', () => {
    for (const t of [-1, 0, 10, 450, 1234, 3600, 9999, 1e9]) {
      expect(statsAt(x, c, t)).toEqual(computeState(x, c, t).stats);
      expect(statsAt(x, null, t)).toEqual(computeState(x, null, t).stats);
    }
  });

  it('burnedPopAt sums firePop of the detonations so far; 0 without casualties', () => {
    const k = computeState(x, c, 1234).stats.detonations;
    const want = c.impacts.slice(0, k).reduce((s, i) => s + i.firePop, 0);
    expect(burnedPopAt(x, c, 1234)).toBeCloseTo(want, 6);
    expect(burnedPopAt(x, c, -1)).toBe(0);
    expect(burnedPopAt(x, null, 1e9)).toBe(0);
  });

  it('falloutLaterAt sums the later fallout deaths of the detonations so far', () => {
    const k = computeState(x, c, 5000).stats.detonations;
    const want = c.impacts.slice(0, k).reduce((s, i) => s + i.falloutLaterDeaths, 0);
    expect(falloutLaterAt(x, c, 5000)).toBeCloseTo(want, 6);
    expect(falloutLaterAt(x, null, 5000)).toBe(0);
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

describe('detonation log entries', () => {
  const sc = makeScenario({
    actors: [{ id: 'a', name: nm('Eastbloc'), color: [255, 0, 0], countries: [], warheads: 10 }],
    events: [
      { kind: 'launch', t: 0, actor: 'a', carrier: 'icbm', from: [37, 55], to: { at: [-101.3, 48.4] }, yieldKt: 300, burst: 'air' },
      { kind: 'launch', t: 5, actor: 'a', carrier: 'icbm', from: [37, 55], to: { at: [-77, 38.9], name: nm('DC') }, yieldKt: 300, burst: 'air' },
    ],
  });
  const x = expandScenario(sc);
  const log = computeState(x, null, 1e9).log;

  it('carry their warhead so the UI can name the place', () => {
    expect(log).toHaveLength(2);
    for (const e of log) expect(x.warheads).toContain(e.warhead);
  });

  it('never fall back to the actor name for an unnamed target; coordinates instead', () => {
    const unnamed = log.find((e) => !e.warhead!.targetName)!;
    for (const l of ['en', 'de', 'hu'] as const) {
      expect(unnamed.text[l]).not.toContain('Eastbloc');
      expect(unnamed.text[l]).toContain('48.40');
      expect(unnamed.text[l]).toContain('101.30');
    }
    expect(log.find((e) => e.warhead!.targetName)!.text.en).toContain('DC');
  });

  it('scenario log events carry no warhead', () => {
    const y = expandScenario(makeScenario({ events: [{ kind: 'log', t: 1, text: nm('x'), severity: 'info' }] }));
    expect(computeState(y, null, 10).log[0]!.warhead).toBeUndefined();
  });
});

describe('impactAt', () => {
  const x = expandScenario(fixtureScenario);
  const c = fakeCasualties(x);
  it('adds fallout accrued by the given age to the prompt numbers (clamped to 0..48 h)', () => {
    const imp = c.impacts[0]!;
    const y = x.warheads[0]!.yieldKt;
    expect(impactAt(imp, 0)).toEqual({ deaths: imp.deaths, injured: imp.injured, affected: imp.affected });
    const half = impactAt(imp, 1800);
    expect(half.deaths).toBeCloseTo(imp.deaths + (y * 0.5) / 4, 3);
    expect(half.injured).toBeCloseTo(imp.injured + (y * 0.5) / 2, 3);
    expect(impactAt(imp, 1e9).deaths).toBeCloseTo(imp.deaths + y * 12, 3);
    expect(impactAt(imp, -5).deaths).toBe(imp.deaths);
  });
});

describe('countryTotalsAt', () => {
  it('sums the detonations up to t by country, with the fallout accrued by then', async () => {
    const { countryTotalsAt, statsAt } = await import('../../src/sim/timeline');
    const { xManyAt } = await import('../fixtures/scenario');
    const { fakeCasualties } = await import('../fixtures/casualties');
    const x = xManyAt([19, 47], 6, 100, 'surface');
    const c = fakeCasualties(x);
    c.impacts.forEach((imp, i) => (imp.iso = i % 2 === 0 ? 'AAA' : 'BBB'));
    const t = x.warheads[3]!.detT + 7200;
    const rows = countryTotalsAt(x, c, t);
    expect(rows.map((r) => r.iso).sort()).toEqual(['AAA', 'BBB']);
    const s = statsAt(x, c, t);
    expect(rows.reduce((a, r) => a + r.deaths, 0)).toBeCloseTo(s.deaths, 3);
    expect(rows.reduce((a, r) => a + r.injured, 0)).toBeCloseTo(s.injured, 3);
    expect(countryTotalsAt(x, null, t)).toEqual([]);
  });
});
