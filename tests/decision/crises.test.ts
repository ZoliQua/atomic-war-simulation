import { describe, expect, it } from 'vitest';
import { CRISES, getCrisis } from '../../src/decision/crises';
import { mildestPath } from '../../src/decision/autoplay';
import { playGame } from '../../src/decision/game';
import { CITY_POINTS, demoLaunch, weaponsInRange } from '../../src/decision/strikes';
import { getScenario } from '../../src/scenarios';
import { expandScenario } from '../../src/sim/expand';
import { haversineKm } from '../../src/sim/geo';
import type { Crisis, Decision, GameRun } from '../../src/decision/types';

/** Plays `sideId` choosing `want(levels)` at every point until the run ends. */
function playOut(c: Crisis, sideId: string, want: (levels: number[]) => number): { run: GameRun; decisions: Decision[] } {
  const decisions: Decision[] = [];
  let run = playGame(c, sideId, decisions);
  while (run.pending && decisions.length < 32) {
    decisions.push({ level: want(run.pending.levels) as Decision['level'] });
    run = playGame(c, sideId, decisions);
  }
  return { run, decisions };
}
/** Full strike as soon as it is available, else raise the alert (or the highest level offered). */
const toFull = (ls: number[]): number => (ls.includes(5) ? 5 : ls.includes(1) ? 1 : Math.max(...ls));

const isLoc = (x: unknown): x is { en: string; de: string; hu: string } =>
  typeof x === 'object' && x !== null && 'en' in x && 'de' in x && 'hu' in x;

/** Every LocalizedText reachable in a value. */
function texts(x: unknown, out: unknown[] = []): unknown[] {
  if (isLoc(x)) out.push(x);
  else if (Array.isArray(x)) x.forEach((v) => texts(v, out));
  else if (typeof x === 'object' && x !== null) Object.values(x).forEach((v) => texts(v, out));
  return out;
}

const validLngLat = (p: readonly number[]) => p.length === 2 && Math.abs(p[0]!) <= 180 && Math.abs(p[1]!) <= 90;

describe('crisis registry', () => {
  it('lists the four crises in order and looks them up by id', () => {
    expect(CRISES).toHaveLength(4);
    expect(CRISES.map((c) => c.id)).toEqual(['false-alarm', 'india-pakistan', 'taiwan-strait', 'nato-russia']);
    expect(getCrisis('india-pakistan')).toBe(CRISES[1]);
    expect(getCrisis('nato-russia')).toBe(CRISES[3]);
    expect(getCrisis('nope')).toBeUndefined();
  });
});

describe.each(CRISES)('crisis $id', (c) => {
  const scenario = getScenario(c.scenarioId)!;
  const [a, b] = c.sides;

  it('matches its Mode A scenario', () => {
    expect(c.id).toBe(c.scenarioId);
    expect(scenario).toBeDefined();
    expect(a.actor.id).not.toBe(b.actor.id);
    for (const s of c.sides) expect(scenario.actors.map((x) => x.id)).toContain(s.actor.id);
    expect(c.startUtc).toBe(scenario.startUtc);
    expect(c.startUtc.startsWith(String(scenario.year))).toBe(true);
  });

  it('has sane timing and a fixed seed', () => {
    expect(Number.isInteger(c.seed) && c.seed >= 0 && c.seed <= 0xffffffff).toBe(true);
    expect(c.maxDurationSec).toBeGreaterThanOrEqual(6 * 3600);
    expect(c.maxDurationSec).toBeLessThanOrEqual(12 * 3600);
    expect(c.quietSec).toBe(1800);
    expect(c.firstDecisionT).toBeGreaterThanOrEqual(120);
    expect(c.firstDecisionT).toBeLessThanOrEqual(900);
  });

  describe.each(c.sides.map((s) => [s.actor.id, s] as const))('side %s', (_id, side) => {
    const other = side === a ? b : a;

    it('has 8-20 valid, reachable military sites in the other side territory', () => {
      expect(side.targets.length).toBeGreaterThanOrEqual(8);
      expect(side.targets.length).toBeLessThanOrEqual(20);
      expect(new Set(side.targets.map((t) => t.id)).size).toBe(side.targets.length);
      for (const t of side.targets) {
        expect(validLngLat(t.place.at)).toBe(true);
        expect(weaponsInRange(side.weapons, t.place.at).length).toBeGreaterThan(0);
        for (const city of CITY_POINTS) expect(haversineKm(city, t.place.at)).toBeGreaterThan(0.5);
      }
      expect(side.targets.length).toBeGreaterThanOrEqual(2);
      expect(other.targets.map((t) => t.id)).not.toEqual(side.targets.map((t) => t.id));
    });

    it('has a demo site that is reachable and away from every city', () => {
      expect(validLngLat(side.demoSite)).toBe(true);
      expect(weaponsInRange(side.weapons, side.demoSite).length).toBeGreaterThan(0);
      expect(() => demoLaunch(side, 0)).not.toThrow();
      for (const city of CITY_POINTS) expect(haversineKm(city, side.demoSite)).toBeGreaterThanOrEqual(50);
    });

    it('has a full strike and a plausible doctrine', () => {
      expect(side.fullStrike.length).toBeGreaterThan(0);
      expect(side.doctrine.reactionSec).toBeGreaterThanOrEqual(120);
      expect(side.doctrine.reactionSec).toBeLessThanOrEqual(900);
      expect(side.actor.warheads).toBeGreaterThan(0);
    });

    it('has a meta-only, sorted opening of 3-6 events before the first decision', () => {
      const ev = c.opening(side.actor.id);
      expect(ev.length).toBeGreaterThanOrEqual(3);
      expect(ev.length).toBeLessThanOrEqual(6);
      for (const e of ev) {
        expect(['defcon', 'caption', 'log', 'camera']).toContain(e.kind);
        expect(e.t).toBeLessThan(c.firstDecisionT);
      }
      expect(ev.map((e) => e.t)).toEqual([...ev.map((e) => e.t)].sort((x, y) => x - y));
    });

    it('launches its full strike promptly (first to last launch within 30 min), without a demonstration shot', () => {
      const ts = side.fullStrike.map((e) => e.t);
      expect(Math.max(...ts) - Math.min(...ts)).toBeLessThanOrEqual(30 * 60);
      for (const e of side.fullStrike) if (e.kind === 'launch') expect(haversineKm(e.to.at, side.demoSite)).toBeGreaterThan(25);
    });

    it('renders and counts every warhead when it goes to a full strike (and the other side answers in full)', () => {
      const { run, decisions } = playOut(c, side.actor.id, toFull);
      expect(decisions[decisions.length - 1]!.level).toBe(5);
      expect(run.ended).toBe('exchange');
      expect(run.adversaryLevels[run.adversaryLevels.length - 1]).toBe(5);
      const x = expandScenario(run.scenario);
      expect(x.warheads.length).toBeGreaterThan(side.fullStrike.length);
      for (const w of x.warheads) expect(w.detT).toBeLessThanOrEqual(run.scenario.durationSec);
    });

    it('renders and counts every warhead when it answers a full strike by the other side in full', () => {
      const hot: Crisis = { ...c, sides: c.sides.map((s) => (s === other ? { ...s, doctrine: { ...s.doctrine, launchOnWarning: 1 } } : s)) as Crisis['sides'] };
      const { run } = playOut(hot, side.actor.id, (ls) => (ls.includes(4) ? 4 : ls.includes(5) ? 5 : ls.includes(1) ? 1 : Math.max(...ls)));
      expect(run.ended).toBe('exchange');
      expect(run.adversaryLevels).toContain(5);
      for (const w of expandScenario(run.scenario).warheads) expect(w.detT).toBeLessThanOrEqual(run.scenario.durationSec);
    });

    it('holding at every point ends in a ceasefire', () => {
      expect(mildestPath(c, side.actor.id).run.ended).toBe('ceasefire');
    });

    it('stops at the first decision point without decisions', () => {
      expect(playGame(c, side.actor.id, []).pending?.index).toBe(0);
    });
  });

  it('has every LocalizedText filled in EN, DE and HU', () => {
    const all = [c.title, c.summary, ...c.sides.flatMap((s) => [s.actor.name, c.firstPrompt(s.actor.id), ...c.opening(s.actor.id), ...s.targets.map((t) => t.place.name)])];
    const found = texts(all);
    expect(found.length).toBeGreaterThan(10);
    for (const t of found) {
      const l = t as { en: string; de: string; hu: string };
      expect(l.en.trim()).not.toBe('');
      expect(l.de.trim()).not.toBe('');
      expect(l.hu.trim()).not.toBe('');
    }
  });

  it('has no win/lose wording', () => {
    const blob = JSON.stringify(texts([c.title, c.summary, ...c.sides.flatMap((s) => [c.firstPrompt(s.actor.id), c.opening(s.actor.id)])])).toLowerCase();
    for (const w of ['you win', 'you lose', 'victory', 'score', 'game over']) expect(blob).not.toContain(w);
  });
});

describe('doctrines', () => {
  it("Pakistan's nuclear threshold is no higher than India's", () => {
    const ip = getCrisis('india-pakistan')!;
    const t = (id: string) => ip.sides.find((s) => s.actor.id === id)!.doctrine.nuclearThreshold;
    expect(t('pakistan')).toBeLessThanOrEqual(t('india'));
  });
});
