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

/** Only `launch` events are kept; salvo events are ignored because scenarios emit per-warhead launches.
 * The actor's launch events, re-timed so the first is at t = 0. Throws if there are none. */
export function fullStrikePlan(s: Scenario, actorId: string): ScenarioEvent[] {
  const launches = s.events.filter((e): e is LaunchEvent => e.kind === 'launch' && e.actor === actorId);
  if (launches.length === 0) throw new Error(`fullStrikePlan: actor "${actorId}" has no launch events in ${s.id}`);
  const sorted = [...launches].sort((a, b) => a.t - b.t);
  const t0 = sorted[0]!.t;
  return sorted.map((e) => ({ ...e, t: e.t - t0 }));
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
