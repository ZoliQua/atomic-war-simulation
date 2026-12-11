import { describe, expect, it } from 'vitest';
import { CITY_POINTS, cityCount, demoLaunch, fullStrikePlan, pickToLaunch, weaponsInRange } from '../../src/decision/strikes';
import type { CrisisSide, Weapon } from '../../src/decision/types';
import { indiaPakistan } from '../../src/scenarios/india-pakistan';
import { natoRussia } from '../../src/scenarios/nato-russia';
import { haversineKm } from '../../src/sim/geo';
import { EU_CITY_2, SITE } from '../../src/scenarios/places';
import type { ScenarioEvent } from '../../src/sim/types';

const launchesOf = (evs: ScenarioEvent[], actor: string) => evs.filter((e) => e.kind === 'launch' && e.actor === actor);

const weapon = (over: Partial<Weapon> = {}): Weapon => ({
  id: 'w1',
  kind: 'missile',
  maxRangeKm: 2000,
  yields: [12, 40],
  from: [
    [77.2, 28.6],
    [72.9, 19.1],
  ],
  ...over,
});

const side = (weapons: Weapon[]): CrisisSide => ({
  actor: { id: 'india', name: { en: 'India', de: 'Indien', hu: 'India' }, color: [255, 170, 80], countries: ['IND'], warheads: 100 },
  targets: [
    { id: 'sargodha', place: SITE.sargodhaAir, burst: 'surface' },
    { id: 'kamra', place: SITE.kamraAir, burst: 'surface' },
  ],
  weapons,
  demoSite: SITE.sargodhaAir.at,
  doctrine: { nuclearThreshold: 2, proportionality: 1, launchOnWarning: 0.3, deescalation: 0.6, initiative: 0.2, reactionSec: 300 },
  fullStrike: [],
});

const IP_DEMO_INDIA: [number, number] = [68.0, 19.0];

describe('fullStrikePlan', () => {
  it('keeps only the actor launches, in order, re-timed from 0', () => {
    const plan = fullStrikePlan(indiaPakistan, 'india', IP_DEMO_INDIA);
    const expected = launchesOf(indiaPakistan.events, 'india').length;
    expect(plan.length).toBe(expected);
    expect(plan.every((e) => e.kind === 'launch' && e.actor === 'india')).toBe(true);
    expect(plan[0]!.t).toBe(0);
    for (let i = 1; i < plan.length; i++) expect(plan[i]!.t).toBeGreaterThanOrEqual(plan[i - 1]!.t);
    const targets = (evs: ScenarioEvent[]) => evs.map((e) => (e.kind === 'launch' ? e.to.at.join() : ''));
    const src = [...launchesOf(indiaPakistan.events, 'india')].sort((a, b) => a.t - b.t);
    expect(targets(plan)).toEqual(targets(src));
  });
  it('caps every gap at 120 s and scales the whole plan into 30 min when it would still be longer', () => {
    const plan = fullStrikePlan(indiaPakistan, 'india', IP_DEMO_INDIA);
    const src = [...launchesOf(indiaPakistan.events, 'india')].sort((a, b) => a.t - b.t);
    expect(src[src.length - 1]!.t - src[0]!.t).toBeGreaterThan(3600); // the Mode A plan spans hours
    expect(plan[plan.length - 1]!.t).toBe(30 * 60);
    // India's Mode A waves space launches > 120 s apart, so every capped gap is 120 s and scales by one factor.
    const k = plan[1]!.t / Math.min(src[1]!.t - src[0]!.t, 120);
    for (let i = 1; i < plan.length; i++) {
      const gap = plan[i]!.t - plan[i - 1]!.t;
      expect(gap).toBeLessThanOrEqual(120);
      expect(gap).toBeCloseTo(Math.min(src[i]!.t - src[i - 1]!.t, 120) * k, 2);
    }
  });
  it('keeps short gaps unchanged and cuts long ones to 120 s when the plan fits in 30 min', () => {
    const mk = (t: number, actor = 'a'): ScenarioEvent => ({ kind: 'launch', t, actor, carrier: 'icbm', from: [0, 0], to: { at: [10, 10] }, yieldKt: 100, burst: 'air' });
    const s = { ...indiaPakistan, events: [mk(5000), mk(100), mk(110), mk(9000, 'b'), mk(4000), mk(130)] };
    expect(fullStrikePlan(s, 'a', [50, 50]).map((e) => e.t)).toEqual([0, 10, 30, 150, 270]);
  });
  it('drops launches aimed within 25 km of the side demonstration site (the Mode A warning shot)', () => {
    const all = fullStrikePlan(natoRussia, 'russia', [0, 0]);
    const plan = fullStrikePlan(natoRussia, 'russia', [19.0, 56.2]);
    expect(plan.length).toBe(all.length - 1);
    expect(plan.some((e) => e.kind === 'launch' && e.yieldKt === 10 && haversineKm(e.to.at, [19.0, 56.2]) < 25)).toBe(false);
    expect(plan[0]!.t).toBe(0);
  });
  it('throws when the actor has no launches', () => {
    expect(() => fullStrikePlan(indiaPakistan, 'nobody', IP_DEMO_INDIA)).toThrow();
  });
});

describe('cityCount', () => {
  it('counts cities hit by the India plan', () => {
    expect(CITY_POINTS.length).toBeGreaterThan(50);
    expect(cityCount(fullStrikePlan(indiaPakistan, 'india', IP_DEMO_INDIA))).toBeGreaterThan(0);
  });
  it('counts cities from numbered exports such as EU_CITY_2 (Vienna)', () => {
    const ev: ScenarioEvent = { kind: 'launch', t: 0, actor: 'x', carrier: 'icbm', from: [0, 0], to: { at: EU_CITY_2.vienna.at }, yieldKt: 100, burst: 'air' };
    expect(cityCount([ev])).toBe(1);
  });
  it('is 0 for a base far from any city (Kamra) and 1 for sargodhaAir, ~3 km from Sargodha city', () => {
    const s = side([weapon()]);
    expect(cityCount([pickToLaunch(s, { siteId: 'kamra', weaponId: 'w1', yieldKt: 12, burst: 'surface' }, 0)])).toBe(0);
    expect(cityCount([pickToLaunch(s, { siteId: 'sargodha', weaponId: 'w1', yieldKt: 12, burst: 'surface' }, 0)])).toBe(1);
  });
});

describe('weaponsInRange', () => {
  it('excludes a weapon that cannot reach a target 900 km away', () => {
    const from: [number, number] = [0, 0];
    const to: [number, number] = [8.09, 0]; // ~900 km along the equator
    const short = weapon({ id: 'short', maxRangeKm: 500, from: [from] });
    const long = weapon({ id: 'long', maxRangeKm: 1500, from: [from] });
    expect(weaponsInRange([short, long], to).map((w) => w.id)).toEqual(['long']);
  });
});

describe('pickToLaunch', () => {
  it('uses the nearest from, srbm for <= 1000 km, copies yield and burst', () => {
    const s = side([weapon()]);
    const ev = pickToLaunch(s, { siteId: 'sargodha', weaponId: 'w1', yieldKt: 40, burst: 'air' }, 123);
    expect(ev.kind).toBe('launch');
    if (ev.kind !== 'launch') return;
    expect(ev.t).toBe(123);
    expect(ev.actor).toBe('india');
    expect(ev.from).toEqual([77.2, 28.6]);
    expect(ev.carrier).toBe('srbm');
    expect(ev.yieldKt).toBe(40);
    expect(ev.burst).toBe('air');
    expect(ev.to.at).toEqual(SITE.sargodhaAir.at);
  });
  it('maps non-missile kinds to the same-named carrier', () => {
    const ev = pickToLaunch(side([weapon({ id: 'b', kind: 'bomber' })]), { siteId: 'sargodha', weaponId: 'b', yieldKt: 12, burst: 'air' }, 0);
    expect(ev.kind === 'launch' && ev.carrier).toBe('bomber');
  });
  it('throws on unknown site, unknown weapon, or out of range', () => {
    const s = side([weapon()]);
    expect(() => pickToLaunch(s, { siteId: 'nope', weaponId: 'w1', yieldKt: 12, burst: 'air' }, 0)).toThrow();
    expect(() => pickToLaunch(s, { siteId: 'sargodha', weaponId: 'zz', yieldKt: 12, burst: 'air' }, 0)).toThrow();
    const far = side([weapon({ maxRangeKm: 100 })]);
    expect(() => pickToLaunch(far, { siteId: 'sargodha', weaponId: 'w1', yieldKt: 12, burst: 'air' }, 0)).toThrow();
  });
});

describe('demoLaunch', () => {
  it('uses the smallest yield across all weapons in range, air burst', () => {
    const s = side([weapon({ id: 'far', maxRangeKm: 10, yields: [1] }), weapon({ id: 'ok', yields: [40, 5, 12] })]);
    const ev = demoLaunch(s, 7);
    expect(ev.kind === 'launch' && ev.yieldKt).toBe(5);
    expect(ev.kind === 'launch' && ev.burst).toBe('air');
    expect(ev.t).toBe(7);
  });

  it('prefers a smaller yield from a later weapon over a larger one listed first', () => {
    const s = side([weapon({ id: 'icbm', kind: 'missile', yields: [300] }), weapon({ id: 'slbm', kind: 'slbm', yields: [100] })]);
    const ev = demoLaunch(s, 0);
    expect(ev.kind === 'launch' && ev.yieldKt).toBe(100);
    expect(ev.kind === 'launch' && ev.carrier).toBe('slbm');
  });

  it('on equal yields uses the first weapon in list order', () => {
    const s = side([weapon({ id: 'a', kind: 'slbm', yields: [50] }), weapon({ id: 'b', kind: 'cruise', yields: [50] })]);
    const ev = demoLaunch(s, 0);
    expect(ev.kind === 'launch' && ev.carrier).toBe('slbm');
  });
});
