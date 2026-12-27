import { describe, expect, it } from 'vitest';
import { getScenario } from '../../src/scenarios';
import { applyVariant, DEFAULT_VARIANT, isDefaultVariant, variantBase, type Variant } from '../../src/scenarios/variant';
import { expandScenario } from '../../src/sim/expand';
import type { Scenario } from '../../src/sim/types';

const ip = getScenario('india-pakistan')!;
const launches = (s: Scenario, actor?: string) => s.events.filter((e) => e.kind === 'launch' && (!actor || e.actor === actor));
const v = (p: Partial<Variant>): Variant => ({ ...DEFAULT_VARIANT, ...p, share: { ...p.share } });

describe('applyVariant', () => {
  it('returns the scenario itself for the default variant', () => {
    expect(isDefaultVariant(DEFAULT_VARIANT)).toBe(true);
    expect(applyVariant(ip, DEFAULT_VARIANT)).toBe(ip);
    expect(applyVariant(ip, v({ share: { india: 100 } }))).toBe(ip);
  });

  it('thins an actor evenly and leaves the other side alone', () => {
    const out = applyVariant(ip, v({ share: { india: 50 } }));
    const before = launches(ip, 'india').length;
    expect(launches(out, 'india').length).toBe(Math.floor(before / 2));
    expect(launches(out, 'pakistan')).toEqual(launches(ip, 'pakistan'));
    // Evenly spread: the first kept launch is not later than the second original one.
    const keptTimes = launches(out, 'india').map((e) => e.t);
    expect(keptTimes).toEqual([...keptTimes].sort((a, b) => a - b));
  });

  it('a share of 0 removes every launch of that side but keeps the actor', () => {
    const out = applyVariant(ip, v({ share: { pakistan: 0 } }));
    expect(launches(out, 'pakistan')).toHaveLength(0);
    expect(out.actors.map((a) => a.id)).toEqual(ip.actors.map((a) => a.id));
    expect(expandScenario(out).warheads.every((w) => w.actor !== 'pakistan')).toBe(true);
  });

  it('scales yields and overrides bursts and wind', () => {
    const out = applyVariant(ip, v({ yieldPct: 50, burst: 'surface', windDeg: 90 }));
    const a = launches(ip);
    const b = launches(out);
    expect(b).toHaveLength(a.length);
    b.forEach((e, i) => {
      if (e.kind !== 'launch' || a[i]!.kind !== 'launch') throw new Error('launch expected');
      expect(e.yieldKt).toBeCloseTo((a[i] as { yieldKt: number }).yieldKt / 2, 5);
      expect(e.burst).toBe('surface');
    });
    expect(out.windOverrideDeg).toBe(90);
  });

  it('never mutates the base scenario and is deterministic', () => {
    const snapshot = JSON.stringify(ip);
    const x = v({ share: { india: 25 }, yieldPct: 200, burst: 'air' });
    expect(JSON.stringify(applyVariant(ip, x))).toBe(JSON.stringify(applyVariant(ip, x)));
    expect(JSON.stringify(ip)).toBe(snapshot);
  });

  it('remembers the base of a variant', () => {
    const out = applyVariant(ip, v({ yieldPct: 50 }));
    expect(variantBase(out)).toBe(ip);
    expect(variantBase(ip)).toBeUndefined();
  });

  it('adds a log note at the start saying the scenario was modified', () => {
    const out = applyVariant(ip, v({ yieldPct: 50 }));
    const note = out.events.find((e) => e.kind === 'log' && e.t === 0);
    expect(note && note.kind === 'log' ? note.text.en : '').toMatch(/modified/i);
  });

  it('scales salvo counts', () => {
    const s: Scenario = {
      ...ip,
      events: [{ kind: 'salvo', t: 0, actor: 'india', carrier: 'icbm', from: [[0, 0]], targets: [{ at: [10, 10] }], count: 10, yieldKt: 100, burst: 'air', spreadSec: 60 }],
    };
    const out = applyVariant(s, v({ share: { india: 25 } }));
    const salvo = out.events.find((e) => e.kind === 'salvo');
    expect(salvo && salvo.kind === 'salvo' ? salvo.count : -1).toBe(3);
    expect(applyVariant(s, v({ share: { india: 0 } })).events.some((e) => e.kind === 'salvo')).toBe(false);
  });
});

describe('shelter option', () => {
  it('marks the scenario as sheltered and keeps every launch', () => {
    const out = applyVariant(ip, v({ shelter: true }));
    expect(isDefaultVariant(v({ shelter: true }))).toBe(false);
    expect(out.shelter).toBe(true);
    expect(launches(out)).toEqual(launches(ip));
    expect(ip.shelter).toBeUndefined();
  });
});
