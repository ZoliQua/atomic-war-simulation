// Mode B game engine: crisis + side + decisions -> an ordinary Scenario plus the next pending decision point.
// Pure and deterministic: the only randomness is mulberry32 seeded from the crisis seed and the decisions so far.
import { tAll, type LocalizedText } from '../i18n';
import { getScenario } from '../scenarios';
import { flightDurationSec } from '../sim/flight';
import { haversineKm } from '../sim/geo';
import { mulberry32 } from '../sim/rng';
import type { Scenario, ScenarioEvent } from '../sim/types';
import { adversaryLevel } from './adversary';
import { availableLevels, LEVELS } from './ladder';
import { demoLaunch, pickToLaunch, weaponsInRange } from './strikes';
import type { Crisis, CrisisSide, CrisisSite, Decision, DecisionPoint, EndReason, GameRun, Level, StrikePick } from './types';

type Defcon = 1 | 2 | 3 | 4 | 5;
type LaunchEvent = Extract<ScenarioEvent, { kind: 'launch' }>;

/** Rounds after which the run ends ('rounds'); a safety cap behind the ceasefire rule. */
const MAX_ROUNDS = 8;
/** Spacing between the launches of a limited or extended strike. */
const STRIKE_SPACING_SEC = 20;
/** Most sites an extended strike hits (one warhead each). */
const EXTENDED_MAX_SITES = 20;
/** Sites the adversary picks for a limited strike. */
const ADVERSARY_LIMITED_SITES = 2;
/** Delay between an adversary launch and its detection, which opens the next decision point. */
const DETECTION_SEC = 60;
/** Most picks a limited strike accepts. */
const MAX_PICKS = 3;
/** Scenario tail after the last event or detonation. */
const TAIL_SEC = 2 * 3600;
/** Decision time per point. */
const TIME_SEC = { normal: 90, incoming: 60, heavy: 45 } as const;

/** 32-bit FNV-1a over the string's UTF-16 code units. */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Canonical form of the decisions: fixed field order, unknown fields dropped. */
const canonical = (decisions: Decision[]): string =>
  JSON.stringify(decisions.map((d) => [d.level, (d.picks ?? []).map((p) => [p.siteId, p.weaponId, p.yieldKt, p.burst])]));

/** Seed of a round: crisis seed XOR the fingerprint of the (canonicalised) decisions up to and including that round. */
export function decisionSeed(crisisSeed: number, decisions: Decision[]): number {
  return (crisisSeed ^ fnv1a(canonical(decisions))) >>> 0;
}

const levelKey = (l: Level): string => LEVELS[l]!.key;
const severity = (l: Level): 'info' | 'warn' | 'critical' => (l <= 1 ? 'info' : l <= 3 ? 'warn' : 'critical');

/** Sites of `side` reachable by at least one of its weapons, in declaration order. */
const reachableSites = (side: CrisisSide): CrisisSite[] => side.targets.filter((s) => weaponsInRange(side.weapons, s.place.at).length > 0);

/** One warhead per site, first weapon in range with its first yield, spaced 20 s apart. Unreachable sites are skipped. */
function siteLaunches(side: CrisisSide, sites: CrisisSite[], t: number): ScenarioEvent[] {
  const out: ScenarioEvent[] = [];
  for (const s of sites) {
    const w = weaponsInRange(side.weapons, s.place.at)[0];
    if (!w) continue;
    out.push(pickToLaunch(side, { siteId: s.id, weaponId: w.id, yieldKt: w.yields[0]!, burst: s.burst }, t + out.length * STRIKE_SPACING_SEC));
  }
  return out;
}

/** The side's full strike plan, shifted so its first launch is at `t`. */
function fullAt(side: CrisisSide, t: number): ScenarioEvent[] {
  const ls = side.fullStrike.filter((e): e is LaunchEvent => e.kind === 'launch');
  if (ls.length === 0) return [];
  const t0 = Math.min(...ls.map((e) => e.t));
  return ls.map((e) => ({ ...e, t: e.t - t0 + t })).sort((a, b) => a.t - b.t);
}

function validatePicks(side: CrisisSide, picks: StrikePick[] | undefined, round: number): StrikePick[] {
  if (!picks || picks.length < 1 || picks.length > MAX_PICKS) throw new Error(`round ${round}: a limited strike needs 1-${MAX_PICKS} picks`);
  const seen = new Set<string>();
  for (const p of picks) {
    const site = side.targets.find((s) => s.id === p.siteId);
    if (!site) throw new Error(`round ${round}: site "${p.siteId}" is not an allowed target`);
    if (seen.has(p.siteId)) throw new Error(`round ${round}: site "${p.siteId}" picked twice`);
    seen.add(p.siteId);
    const w = side.weapons.find((x) => x.id === p.weaponId);
    if (!w) throw new Error(`round ${round}: unknown weapon "${p.weaponId}"`);
    if (!weaponsInRange([w], site.place.at).length) throw new Error(`round ${round}: weapon "${w.id}" cannot reach "${site.id}"`);
    if (!w.yields.includes(p.yieldKt)) throw new Error(`round ${round}: weapon "${w.id}" has no ${p.yieldKt} kt yield`);
    if (p.burst !== 'air' && p.burst !== 'surface') throw new Error(`round ${round}: invalid burst "${String(p.burst)}"`);
  }
  return picks;
}

/** Launches for a strike level (2-5); levels 0/1 launch nothing. */
function strikeLaunches(side: CrisisSide, level: Level, t: number, picks: StrikePick[] | null): ScenarioEvent[] {
  switch (level) {
    case 2: return [demoLaunch(side, t)];
    case 3: return (picks ?? []).map((p, k) => pickToLaunch(side, p, t + k * STRIKE_SPACING_SEC));
    case 4: return siteLaunches(side, reachableSites(side).slice(0, EXTENDED_MAX_SITES), t);
    case 5: return fullAt(side, t);
    default: return [];
  }
}

/** Event time, or detonation time for a launch. */
const endOf = (e: ScenarioEvent): number =>
  e.kind === 'launch' ? e.t + flightDurationSec(e.carrier, haversineKm(e.from, e.to.at)) : e.t;

/**
 * Plays the game for `sideId` with the given decisions.
 *
 * Draw order per round i (rnd = mulberry32(decisionSeed(c.seed, decisions.slice(0, i + 1)))):
 *   1. adversaryLevel (exactly one draw);
 *   2. only for an adversary limited strike: one draw per chosen site (2 sites, without replacement).
 * The player's own moves never draw.
 */
export function playGame(c: Crisis, sideId: string, decisions: Decision[]): GameRun {
  const player = c.sides.find((s) => s.actor.id === sideId);
  const enemy = c.sides.find((s) => s.actor.id !== sideId);
  if (!player || !enemy) throw new Error(`playGame: side "${sideId}" is not part of crisis "${c.id}"`);
  const base = getScenario(c.scenarioId);
  if (!base) throw new Error(`playGame: unknown scenario "${c.scenarioId}"`);

  const opening = c.opening(sideId);
  const events: ScenarioEvent[] = [...opening];
  const arsenal: Record<string, number> = { [player.actor.id]: player.actor.warheads, [enemy.actor.id]: enemy.actor.warheads };

  let defcon: Defcon = 5;
  for (const e of opening) if (e.kind === 'defcon') defcon = e.level;

  const pid = player.actor.id;
  const eid = enemy.actor.id;
  const points: DecisionPoint[] = [];
  const adversaryLevels: Level[] = [];
  let t = c.firstDecisionT;
  let struck = false;
  let adv: Level = 0; // the adversary's previous level
  let quietRounds = 0;
  let incoming = 0; // adversary warheads of the previous round already launched when the next point opens
  let heavy = false; // the adversary's previous move was level >= 4 with launches
  let enemyStrikeTotal = 0; // adversary warheads from levels >= 3 (demonstration shots excluded)
  let enemyFullAnswerDue = false;
  let pending: DecisionPoint | null = null;
  let ended: EndReason | null = null;

  /** Appends launches capped by the actor's arsenal (truncated in order); returns what was kept. */
  const launch = (actor: string, ls: ScenarioEvent[]): ScenarioEvent[] => {
    const kept = ls.slice(0, Math.max(0, arsenal[actor]!));
    arsenal[actor]! -= kept.length;
    events.push(...kept);
    return kept;
  };
  const log = (who: 'player' | 'adversary', side: CrisisSide, level: Level, at: number, n: number) =>
    events.push({ kind: 'log', t: at, severity: severity(level), text: tAll(`decision.log.${who}.${levelKey(level)}`, { actor: side.actor.name, n }) });
  const setDefcon = (level: Defcon, at: number) => {
    if (level === defcon) return;
    defcon = level;
    events.push({ kind: 'defcon', t: at, level });
  };
  const promptFor = (i: number): LocalizedText => {
    const actor = enemy.actor.name;
    if (i === 0) return c.firstPrompt(sideId);
    if (incoming > 0) return tAll('decision.prompt.incoming', { actor, n: incoming });
    if (struck) return tAll('decision.prompt.struck', { actor, n: enemyStrikeTotal });
    if (adv >= 1) return tAll('decision.prompt.alerted', { actor });
    return tAll('decision.prompt.held', { actor });
  };

  for (let i = 0; ; i++) {
    // The round cap never cuts off the one answer point owed after an adversary full strike.
    if (i >= MAX_ROUNDS && !enemyFullAnswerDue) { ended = 'rounds'; break; }
    if (t > c.maxDurationSec) { ended = 'time'; break; }
    const levels = availableLevels({
      defcon,
      struck,
      warheadsLeft: arsenal[pid]!,
      extendedTargets: reachableSites(player).length,
    });
    const point: DecisionPoint = {
      index: i,
      t,
      timeSec: heavy ? TIME_SEC.heavy : incoming > 0 ? TIME_SEC.incoming : TIME_SEC.normal,
      prompt: promptFor(i),
      levels,
      incoming,
    };
    points.push(point);
    const d = decisions[i];
    if (!d) { pending = point; break; }

    // ---- player
    if (!levels.includes(d.level)) throw new Error(`round ${i}: level ${d.level} is not available (${levels.join(',')})`);
    if (d.level !== 3 && d.picks !== undefined) throw new Error(`round ${i}: picks are only allowed for a limited strike`);
    const picks = d.level === 3 ? validatePicks(player, d.picks, i) : null;
    const mine = launch(pid, strikeLaunches(player, d.level, t, picks));
    log('player', player, d.level, t, mine.length);
    if (d.level === 1) setDefcon((defcon - 1) as Defcon, t);
    if (d.level >= 2 && mine.length > 0) setDefcon(1, t); // any nuclear launch moves to DEFCON 1

    // ---- adversary
    const rnd = mulberry32(decisionSeed(c.seed, decisions.slice(0, i + 1)));
    const tAdv = t + enemy.doctrine.reactionSec;
    let level = adversaryLevel(enemy.doctrine, { playerLevel: d.level, lastAdversaryLevel: adv }, rnd);
    if (level >= 2 && arsenal[eid]! <= 0) level = 1; // nothing left to launch: the adversary can only stay on alert
    let theirPlan: ScenarioEvent[];
    if (level === 3) {
      const pool = reachableSites(enemy);
      const chosen: CrisisSite[] = [];
      for (let k = 0; k < ADVERSARY_LIMITED_SITES && pool.length > 0; k++) chosen.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]!);
      theirPlan = siteLaunches(enemy, chosen, tAdv);
    } else {
      theirPlan = strikeLaunches(enemy, level, tAdv, null);
    }
    const theirs = launch(eid, theirPlan);
    log('adversary', enemy, level, tAdv, theirs.length);
    adversaryLevels.push(level);
    if (level >= 3) enemyStrikeTotal += theirs.length;
    if (level >= 2 && theirs.length > 0) setDefcon(1, tAdv); // any nuclear launch, a demonstration shot included
    if (level >= 3 && theirs.length > 0) struck = true;

    // ---- next point
    const fullAnswered = enemyFullAnswerDue;
    // Quiet point (spec 8.5, "neither side escalates"): the player holds (raising the alert again lowers DEFCON, so it
    // is escalation), and the adversary's level is at most its previous level and at most 1 (keeping alert is quiet).
    const quiet = d.level === 0 && level <= adv && level <= 1;
    adv = level;
    heavy = level >= 4 && theirs.length > 0;
    t = theirs.length > 0 ? Math.min(...theirs.map((e) => e.t)) + DETECTION_SEC : t + c.quietSec;
    // Warheads in flight at the next point: those launched by then (a full strike keeps launching for up to 30 min).
    incoming = theirs.filter((e) => e.t <= t).length;
    quietRounds = quiet ? quietRounds + 1 : 0;
    if (level === 5) enemyFullAnswerDue = true;

    if (quietRounds === 2) { ended = 'ceasefire'; break; }
    if (d.level === 5 || fullAnswered) { ended = 'exchange'; break; }
  }

  if (ended) {
    // One closing line once everything launched has detonated (and no earlier than the point that did not open).
    const endT = events.reduce((m, e) => Math.max(m, endOf(e)), t);
    events.push({ kind: 'log', t: endT, severity: ended === 'exchange' ? 'critical' : 'info', text: tAll(`decision.log.end.${ended}`) });
  }
  events.sort((a, b) => a.t - b.t);
  const lastT = events.reduce((m, e) => Math.max(m, endOf(e)), 0);
  const scenario: Scenario = {
    id: `decision-${c.id}`,
    type: 'real',
    year: base.year,
    title: c.title,
    summary: c.summary,
    startUtc: c.startUtc,
    // Never cut: every warhead must detonate (and be counted) before the end, even past maxDurationSec.
    durationSec: lastT + TAIL_SEC,
    seed: c.seed,
    actors: c.sides.map((s) => s.actor),
    events,
  };
  return { scenario, points, pending, ended, adversaryLevels, arsenalLeft: { ...arsenal } };
}

/**
 * The longest prefix of `decisions` that `playGame` accepts and that the run still asks for (for decisions read from
 * a shared link): an unavailable level, an invalid pick or a decision after the run ended ends the list there.
 */
export function playablePrefix(c: Crisis, sideId: string, decisions: Decision[]): Decision[] {
  const out: Decision[] = [];
  for (const d of decisions) {
    if (!playGame(c, sideId, out).pending) break;
    try {
      playGame(c, sideId, [...out, d]);
    } catch {
      break;
    }
    out.push(d);
  }
  return out;
}
