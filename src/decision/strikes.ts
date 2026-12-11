// Strike building for Mode B: scripted full strike, city counting, and viewer-picked launches.
import { ballistic, nearest } from '../scenarios/build';
import * as PLACES from '../scenarios/places';
import { haversineKm, type LngLat } from '../sim/geo';
import type { Carrier, Scenario, ScenarioEvent } from '../sim/types';
import type { CrisisSide, StrikePick, Weapon } from './types';

/** A launch target within this distance of a city centre counts as hitting that city. */
const CITY_RADIUS_KM = 15;

type LaunchEvent = Extract<ScenarioEvent, { kind: 'launch' }>;

/** Every city centre in places.ts: `CITY` and every `*_CITY` / `*_CITY_<n>` export. */
export const CITY_POINTS: readonly LngLat[] = Object.entries(PLACES)
  .filter(([name]) => /^CITY$|_CITY(_\d+)?$/.test(name))
  .flatMap(([, group]) => Object.values(group as Record<string, PLACES.Place>).map((p) => p.at));

/** A launch aimed within this distance of the side's demonstration site is a Mode A warning shot, not strike content. */
const DEMO_EXCLUDE_KM = 25;
/** Longest pause between consecutive launches of a full strike; Mode A's narrative gaps (hours) are cut to this. */
const MAX_LAUNCH_GAP_SEC = 120;
/** Longest span from the first to the last launch of a full strike. */
const MAX_PLAN_SPAN_SEC = 30 * 60;

/**
 * The actor's full strike for Mode B: the Mode A scenario's launches by `actorId`, launched promptly.
 * - Only `launch` events are kept (scenarios emit one launch per warhead; salvo events are ignored).
 * - Demonstration launches are dropped: every launch aimed within 25 km of `demoSite`, the side's own
 *   demonstration point (in `nato-russia` this is exactly the Baltic warning shot's aim point).
 * - Order is kept and every gap between consecutive launches is capped at 120 s, so the waves follow one another
 *   at once instead of after Mode A's narrative pauses; shorter (intra-wave) spacing is kept as it is.
 * - If the result still spans more than 30 min (Mode A waves that spread their launches over hours, as in
 *   `india-pakistan`), all gaps are scaled down by the same factor so that it spans exactly 30 min.
 * - The first launch is at t = 0. Throws if no launch is left.
 */
export function fullStrikePlan(s: Scenario, actorId: string, demoSite: LngLat): ScenarioEvent[] {
  const launches = s.events.filter(
    (e): e is LaunchEvent => e.kind === 'launch' && e.actor === actorId && haversineKm(e.to.at, demoSite) > DEMO_EXCLUDE_KM,
  );
  if (launches.length === 0) throw new Error(`fullStrikePlan: actor "${actorId}" has no launch events in ${s.id}`);
  const sorted = [...launches].sort((a, b) => a.t - b.t);
  const gaps = sorted.map((e, i) => (i === 0 ? 0 : Math.min(e.t - sorted[i - 1]!.t, MAX_LAUNCH_GAP_SEC)));
  const span = gaps.reduce((a, g) => a + g, 0);
  const scale = span > MAX_PLAN_SPAN_SEC ? MAX_PLAN_SPAN_SEC / span : 1;
  let cum = 0;
  return sorted.map((e, i) => {
    cum += gaps[i]!;
    return { ...e, t: Math.round(cum * scale * 1000) / 1000 }; // ms steps: the last launch lands on 30 min exactly
  });
}

/** Distinct cities with at least one launch target within 15 km. */
export function cityCount(events: ScenarioEvent[]): number {
  const hit = new Set<number>();
  for (const e of events) {
    if (e.kind !== 'launch') continue;
    CITY_POINTS.forEach((c, i) => {
      if (!hit.has(i) && haversineKm(c, e.to.at) <= CITY_RADIUS_KM) hit.add(i);
    });
  }
  return hit.size;
}

/** Weapons with at least one launch point within range of `to`. */
export function weaponsInRange(weapons: Weapon[], to: LngLat): Weapon[] {
  return weapons.filter((w) => w.from.some((f) => haversineKm(f, to) <= w.maxRangeKm));
}

function launchFrom(side: CrisisSide, w: Weapon, to: LngLat, yieldKt: number, burst: LaunchEvent['burst'], t: number, name?: LaunchEvent['to']['name']): LaunchEvent {
  const from = nearest(w.from, to);
  if (haversineKm(from, to) > w.maxRangeKm) throw new Error(`weapon "${w.id}" cannot reach the target`);
  const carrier: Carrier = w.kind === 'missile' ? ballistic(from, to).carrier : w.kind;
  return { kind: 'launch', t, actor: side.actor.id, carrier, from, to: { at: to, ...(name ? { name } : {}) }, yieldKt, burst };
}

/** One launch for a viewer pick, from the weapon's launch point nearest to the site. */
export function pickToLaunch(side: CrisisSide, p: StrikePick, t: number): ScenarioEvent {
  const site = side.targets.find((x) => x.id === p.siteId);
  if (!site) throw new Error(`unknown site "${p.siteId}"`);
  const w = side.weapons.find((x) => x.id === p.weaponId);
  if (!w) throw new Error(`unknown weapon "${p.weaponId}"`);
  return launchFrom(side, w, site.place.at, p.yieldKt, p.burst, t, site.place.name);
}

/** Demonstration shot: the smallest yield across all of the side's weapons in range of `demoSite` (ties go to the
 * first weapon in list order), air burst. */
export function demoLaunch(side: CrisisSide, t: number): ScenarioEvent {
  let best: { w: Weapon; kt: number } | undefined;
  for (const w of weaponsInRange(side.weapons, side.demoSite)) {
    const kt = Math.min(...w.yields);
    if (!best || kt < best.kt) best = { w, kt };
  }
  if (!best) throw new Error('no weapon in range of the demonstration site');
  return launchFrom(side, best.w, side.demoSite, best.kt, 'air', t);
}
