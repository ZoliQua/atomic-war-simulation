import { describe, expect, it } from 'vitest';
import { decisionSeed, playGame } from '../../src/decision/game';
import type { Decision, StrikePick } from '../../src/decision/types';
import { SITE } from '../../src/scenarios/places';
import { expandScenario } from '../../src/sim/expand';
import type { ScenarioEvent } from '../../src/sim/types';
import { en } from '../../src/i18n/en';
import { makeCrisis } from '../fixtures/crisis';

type Launch = Extract<ScenarioEvent, { kind: 'launch' }>;
const launches = (evs: ScenarioEvent[], actor?: string): Launch[] =>
  evs.filter((e): e is Launch => e.kind === 'launch' && (actor === undefined || e.actor === actor));

const pick = (siteId: string, weaponId = 'agni', yieldKt = 40): StrikePick => ({ siteId, weaponId, yieldKt, burst: 'surface' });
const HOLD: Decision = { level: 0 };
const ALERT: Decision = { level: 1 };

describe('decisionSeed', () => {
  it('is a uint32 that depends on the decisions', () => {
    const a = decisionSeed(4242, [HOLD]);
    const b = decisionSeed(4242, [ALERT]);
    expect(a).not.toBe(b);
    expect(Number.isInteger(a) && a >= 0 && a <= 0xffffffff).toBe(true);
    expect(decisionSeed(4242, [HOLD])).toBe(a);
  });
});

describe('playGame', () => {
  it('is deterministic', () => {
    const c = makeCrisis({ defcon: 3 });
    const ds: Decision[] = [ALERT, { level: 3, picks: [pick('sargodha'), pick('kamra')] }, HOLD];
    expect(playGame(c, 'india', ds)).toEqual(playGame(c, 'india', ds));
  });

  it('without decisions the first point is pending', () => {
    const c = makeCrisis();
    const run = playGame(c, 'india', []);
    expect(run.pending?.index).toBe(0);
    expect(run.pending?.t).toBe(c.firstDecisionT);
    expect(run.pending?.prompt).toEqual(c.firstPrompt('india'));
    expect(run.pending?.levels).toEqual([0, 1]);
    expect(run.pending?.timeSec).toBe(90);
    expect(run.ended).toBeNull();
    expect(run.points).toHaveLength(1);
    expect(run.adversaryLevels).toEqual([]);
    expect(run.arsenalLeft).toEqual({ india: 180, pakistan: 170 });
    expect(run.scenario.id).toBe('decision-test-crisis');
    expect(run.scenario.year).toBe(2027);
    expect(run.scenario.actors.map((a) => a.id)).toEqual(['india', 'pakistan']);
  });

  it('initial DEFCON comes from the opening', () => {
    expect(playGame(makeCrisis({ defcon: 3 }), 'india', []).pending?.levels).toEqual([0, 1, 2, 3]);
    expect(playGame(makeCrisis({ defcon: 2 }), 'india', []).pending?.levels).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('two holds against a fully de-escalating adversary end in a ceasefire', () => {
    const c = makeCrisis({ adversary: { deescalation: 1, initiative: 0 } });
    const run = playGame(c, 'india', [HOLD, HOLD]);
    expect(run.ended).toBe('ceasefire');
    expect(run.pending).toBeNull();
    expect(run.adversaryLevels).toEqual([0, 0]);
    expect(launches(run.scenario.events)).toHaveLength(0);
    expect(run.scenario.events.filter((e) => e.kind === 'log').length).toBeGreaterThanOrEqual(5);
  });

  it('holding at alert counts as quiet: two consecutive quiet points end in a ceasefire', () => {
    const c = makeCrisis({ adversary: { deescalation: 0, initiative: 0 } }); // the adversary stays on alert
    expect(playGame(c, 'india', [ALERT, HOLD]).pending).not.toBeNull(); // raising the alert is not quiet
    const run = playGame(c, 'india', [ALERT, HOLD, HOLD]);
    expect(run.adversaryLevels).toEqual([1, 1, 1]);
    expect(run.ended).toBe('ceasefire');
    expect(run.points).toHaveLength(3);
  });

  it('a point is not quiet when either side escalates or a strike level is used', () => {
    // The adversary steps up (hold -> alert -> demonstration): no ceasefire although the player holds.
    const up = makeCrisis({ adversary: { deescalation: 0, initiative: 1 } });
    expect(playGame(up, 'india', [HOLD, HOLD]).ended).toBeNull();
    // The player steps up from hold to alert: that point is not quiet, so the count starts again.
    const c = makeCrisis({ adversary: { deescalation: 0, initiative: 0 } });
    expect(playGame(c, 'india', [ALERT, HOLD, ALERT, HOLD]).ended).toBeNull();
    expect(playGame(c, 'india', [ALERT, HOLD, ALERT, HOLD, HOLD]).ended).toBe('ceasefire');
    // Staying at level 1 is "not higher than before and at most 1" (ruling on spec 8.5), so it is quiet too.
    expect(playGame(c, 'india', [ALERT, ALERT, ALERT]).ended).toBe('ceasefire');
  });

  it('appends one closing log line at the end time, inside the scenario', () => {
    const c = makeCrisis({ adversary: { deescalation: 1, initiative: 0 } });
    const run = playGame(c, 'india', [HOLD, HOLD]);
    const last = run.scenario.events[run.scenario.events.length - 1]!;
    expect(last.kind).toBe('log');
    expect(last.kind === 'log' && last.text.en).toBe(en.decision.log.end.ceasefire);
    expect(last.t).toBe(600 + 2 * 1800);
    expect(run.scenario.durationSec).toBe(last.t + 2 * 3600);
    expect(playGame(c, 'india', [HOLD]).scenario.events.some((e) => e.kind === 'log' && e.text.en === en.decision.log.end.ceasefire)).toBe(false);

    const ex = playGame(makeCrisis({ defcon: 2 }), 'india', [{ level: 5 }]);
    const end = ex.scenario.events.filter((e) => e.kind === 'log' && e.text.en === en.decision.log.end.exchange);
    expect(end).toHaveLength(1);
    const lastDet = Math.max(...expandScenario(ex.scenario).warheads.map((w) => w.detT));
    expect(end[0]!.t).toBeCloseTo(lastDet, 6);
  });

  it('a limited strike with 2 picks launches exactly 2 player warheads at those sites, 20 s apart', () => {
    const c = makeCrisis({ defcon: 3 });
    const run = playGame(c, 'india', [{ level: 3, picks: [pick('sargodha'), pick('kamra', 'agni', 200)] }]);
    const mine = launches(run.scenario.events, 'india');
    expect(mine).toHaveLength(2);
    expect(mine.map((e) => e.to.at)).toEqual([SITE.sargodhaAir.at, SITE.kamraAir.at]);
    expect(mine.map((e) => e.t)).toEqual([600, 620]);
    expect(mine[1]!.yieldKt).toBe(200);
    expect(run.arsenalLeft.india).toBe(178);
  });

  it('a full strike ends in an exchange with every plan warhead (capped by the arsenal)', () => {
    const c = makeCrisis({ defcon: 2 });
    const run = playGame(c, 'india', [{ level: 5 }]);
    expect(run.ended).toBe('exchange');
    expect(run.pending).toBeNull();
    const plan = c.sides[0].fullStrike;
    const mine = launches(run.scenario.events, 'india');
    expect(mine).toHaveLength(Math.min(plan.length, 180));
    expect(mine[0]!.t).toBe(c.firstDecisionT);

    const small = makeCrisis({ defcon: 2, indiaWarheads: 10 });
    const run2 = playGame(small, 'india', [{ level: 5 }]);
    expect(launches(run2.scenario.events, 'india')).toHaveLength(10);
    expect(run2.arsenalLeft.india).toBe(0);
  });

  it('an empty arsenal removes every strike level', () => {
    const c = makeCrisis({ defcon: 3, indiaWarheads: 3 });
    const run = playGame(c, 'india', [{ level: 3, picks: [pick('sargodha'), pick('kamra'), pick('khushab')] }]);
    expect(run.arsenalLeft.india).toBe(0);
    expect(run.pending).not.toBeNull();
    expect(run.pending!.levels.every((l) => l < 2)).toBe(true);
    expect(launches(run.scenario.events, 'india').length).toBeLessThanOrEqual(3);
  });

  it('an illegal level throws', () => {
    const c = makeCrisis();
    expect(() => playGame(c, 'india', [{ level: 5 }])).toThrow();
  });

  it('missing or invalid picks throw', () => {
    const c = makeCrisis({ defcon: 3 });
    expect(() => playGame(c, 'india', [{ level: 3 }])).toThrow();
    expect(() => playGame(c, 'india', [{ level: 3, picks: [] }])).toThrow();
    expect(() => playGame(c, 'india', [{ level: 3, picks: [pick('nowhere')] }])).toThrow();
    expect(() => playGame(c, 'india', [{ level: 3, picks: [pick('sargodha', 'agni', 999)] }])).toThrow();
    expect(() => playGame(c, 'india', [{ level: 3, picks: [pick('karachi-air', 'prithvi', 12)] }])).toThrow();
  });

  it('8 rounds of alternating alert/hold end by rounds', () => {
    const c = makeCrisis({ adversary: { initiative: 0, deescalation: 0 } });
    const ds: Decision[] = [ALERT, HOLD, ALERT, HOLD, ALERT, HOLD, ALERT, HOLD];
    const run = playGame(c, 'india', ds);
    expect(run.ended).toBe('rounds');
    expect(run.pending).toBeNull();
    expect(run.points).toHaveLength(8);
    expect(run.adversaryLevels).toHaveLength(8);
    expect(launches(run.scenario.events)).toHaveLength(0);
  });

  it('the adversary answers a nuclear strike, which opens a shorter decision point', () => {
    const c = makeCrisis({ defcon: 3, adversary: { nuclearThreshold: 2, proportionality: 0, launchOnWarning: 0 } });
    const run = playGame(c, 'india', [{ level: 3, picks: [pick('sargodha')] }]);
    expect(run.adversaryLevels).toEqual([3]);
    const theirs = launches(run.scenario.events, 'pakistan');
    expect(theirs).toHaveLength(2);
    expect(new Set(theirs.map((e) => e.to.at.join())).size).toBe(2);
    expect(theirs[0]!.t).toBe(600 + 300);
    expect(run.pending!.t).toBe(600 + 300 + 60);
    expect(run.pending!.incoming).toBe(2);
    expect(run.pending!.timeSec).toBe(60);
    expect(run.pending!.levels).toEqual([0, 2, 3, 4, 5]);
    expect(run.scenario.events.some((e) => e.kind === 'defcon' && e.level === 1)).toBe(true);
  });

  it('a player nuclear launch sets DEFCON 1 at launch time', () => {
    const c = makeCrisis({ defcon: 3, adversary: { nuclearThreshold: 4 } });
    const run = playGame(c, 'india', [{ level: 3, picks: [pick('sargodha')] }]);
    expect(run.adversaryLevels).toEqual([1]);
    const dc = run.scenario.events.filter((e) => e.kind === 'defcon');
    expect(dc.filter((e) => e.kind === 'defcon' && e.level === 1).map((e) => e.t)).toEqual([600]);
    expect(run.pending!.levels).toContain(4);
    expect(run.pending!.levels).toContain(5);
    expect(run.pending!.levels).not.toContain(1);
  });

  it('an adversary demonstration shot sets DEFCON 1 once, without striking the player', () => {
    const c = makeCrisis({ adversary: { deescalation: 0, initiative: 1 } });
    const run = playGame(c, 'india', [HOLD, HOLD]);
    expect(run.adversaryLevels).toEqual([1, 2]);
    const ones = run.scenario.events.filter((e) => e.kind === 'defcon' && e.level === 1);
    expect(ones.map((e) => e.t)).toEqual([600 + 1800 + 300]);
    expect(run.pending!.levels).toEqual([0, 2, 3, 4, 5]);
  });

  it('the seed and the run ignore key order and unknown fields', () => {
    const c = makeCrisis({ defcon: 3 });
    const a: Decision[] = [{ level: 3, picks: [{ siteId: 'sargodha', weaponId: 'agni', yieldKt: 40, burst: 'surface' }] }, HOLD];
    const b = [
      { picks: [{ burst: 'surface', yieldKt: 40, weaponId: 'agni', siteId: 'sargodha', note: 'x' }], level: 3, extra: true },
      { level: 0, timedOut: true },
    ] as unknown as Decision[];
    expect(decisionSeed(c.seed, b)).toBe(decisionSeed(c.seed, a));
    expect(playGame(c, 'india', b)).toEqual(playGame(c, 'india', a));
  });

  it('ends by time once the next point would fall after maxDurationSec', () => {
    const c = makeCrisis({ maxDurationSec: 1000 });
    const run = playGame(c, 'india', [HOLD]);
    expect(run.ended).toBe('time');
    expect(run.pending).toBeNull();
    expect(run.points).toHaveLength(1);
  });

  it('an adversary full strike opens one answer point, then the run ends as an exchange', () => {
    const c = makeCrisis({ defcon: 2, adversary: { launchOnWarning: 1 } });
    const run = playGame(c, 'india', [{ level: 4 }]);
    expect(run.adversaryLevels).toEqual([5]);
    expect(run.ended).toBeNull();
    expect(run.pending!.index).toBe(1);
    expect(run.pending!.timeSec).toBe(45);
    const answered = playGame(c, 'india', [{ level: 4 }, HOLD]);
    expect(answered.ended).toBe('exchange');
    expect(answered.pending).toBeNull();
    expect(answered.points).toHaveLength(2);
  });

  it('the round cap does not cut off the answer point owed after an adversary full strike', () => {
    const c = makeCrisis({ adversary: { launchOnWarning: 1, deescalation: 0, initiative: 0 } });
    // Alternating alert/hold never gives two quiet points in a row; the fourth alert reaches DEFCON 1.
    const ds: Decision[] = [ALERT, HOLD, ALERT, HOLD, ALERT, HOLD, ALERT, { level: 4 }];
    const run = playGame(c, 'india', ds);
    expect(run.adversaryLevels[7]).toBe(5);
    expect(run.ended).toBeNull();
    expect(run.pending!.index).toBe(8);
    const answered = playGame(c, 'india', [...ds, HOLD]);
    expect(answered.ended).toBe('exchange');
    expect(answered.points).toHaveLength(9);
  });

  it('the struck prompt counts adversary strike warheads, not demonstration shots', () => {
    const c = makeCrisis({ adversary: { deescalation: 0, initiative: 1, nuclearThreshold: 4, launchOnWarning: 0 } });
    const run = playGame(c, 'india', [HOLD, HOLD, HOLD, { level: 2 }]);
    expect(run.adversaryLevels).toEqual([1, 2, 3, 1]);
    expect(run.pending!.incoming).toBe(0);
    expect(run.pending!.prompt.en).toContain('so far: 2.');
  });

  it('events are sorted by t and the duration covers the last detonation', () => {
    const c = makeCrisis({ defcon: 2 });
    const run = playGame(c, 'india', [{ level: 5 }]);
    const ts = run.scenario.events.map((e) => e.t);
    expect([...ts].sort((a, b) => a - b)).toEqual(ts);
    expect(run.scenario.durationSec).toBeGreaterThan(ts[ts.length - 1]! + 2 * 3600 - 1);
    for (const w of expandScenario(run.scenario).warheads) expect(w.detT + 2 * 3600).toBeLessThanOrEqual(run.scenario.durationSec);
  });

  it('the duration covers the last detonation plus the tail even when it lies past maxDurationSec', () => {
    const c = makeCrisis({ defcon: 2, maxDurationSec: 700 });
    const run = playGame(c, 'india', [{ level: 5 }]);
    const x = expandScenario(run.scenario);
    expect(x.warheads.length).toBeGreaterThan(200);
    const lastDet = Math.max(...x.warheads.map((w) => w.detT));
    expect(lastDet).toBeGreaterThan(700); // a cap at maxDurationSec + tail would cut the tail short
    expect(run.scenario.durationSec).toBeGreaterThanOrEqual(lastDet + 2 * 3600);
  });

  it('a full strike launches promptly: every player warhead within 30 min of the decision', () => {
    const c = makeCrisis({ defcon: 2 });
    const mine = launches(playGame(c, 'india', [{ level: 5 }]).scenario.events, 'india');
    expect(mine[mine.length - 1]!.t - mine[0]!.t).toBeLessThanOrEqual(30 * 60);
  });

  it('the answer point after an adversary full strike counts the warheads already launched, not the whole plan', () => {
    const c = makeCrisis({ defcon: 2, adversary: { launchOnWarning: 1 } });
    const run = playGame(c, 'india', [{ level: 4 }]);
    const theirs = launches(run.scenario.events, 'pakistan');
    const launched = theirs.filter((e) => e.t <= run.pending!.t).length;
    expect(launched).toBeGreaterThan(0);
    expect(launched).toBeLessThan(theirs.length);
    expect(run.pending!.incoming).toBe(launched);
    expect(run.pending!.prompt.en).toContain(`Warheads in flight: ${launched}.`);
    const log = run.scenario.events.find((e) => e.kind === 'log' && e.text.en.startsWith('Pakistan launches a full nuclear strike'));
    expect(log && log.kind === 'log' && log.text.en).toContain(`Warheads: ${theirs.length}.`);
  });
});
