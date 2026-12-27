import { fmtYield, tAll, type LocalizedText } from '../i18n';
import { positionAt } from './flight';
import { FALLOUT_HORIZON_H } from './params';
import type { CountryTotals } from './health';
import type { CasualtyResult, DetonationImpact, ExpandedScenario, LogEntry, SimState, Stats, Warhead } from './types';

const RECENT_SEC = 60;

interface Pre {
  detT: number[];
  mt: Float64Array; // prefix sums, length n+1
  deaths: Float64Array;
  injured: Float64Array;
  affected: Float64Array;
  burned: Float64Array; // people in burned areas (DetonationImpact.firePop)
  later: Float64Array; // further fallout deaths on days 3–14 (DetonationImpact.falloutLaterDeaths)
  falloutDeathsEnd: Float64Array; // prefix of cumulative fallout at hour 48
  falloutInjuredEnd: Float64Array;
  log: LogEntry[]; // sorted by t (stable: detonations before scenario events on ties)
  logT: number[];
  launchTs: Map<string, number[]>; // sorted launch times per actor
  defcon: { t: number; level: 1 | 2 | 3 | 4 | 5 }[];
  defconT: number[];
  captions: { t: number; end: number; text: LocalizedText }[];
}

const cache = new WeakMap<ExpandedScenario, WeakMap<object, Pre>>();
const NO_CASUALTIES = {};

/** Number of sorted entries with value <= v. */
function upperBound(a: ArrayLike<number>, v: number): number {
  let lo = 0, hi = a.length;
  while (lo < hi) {
    const m = (lo + hi) >>> 1;
    if (a[m]! <= v) lo = m + 1; else hi = m;
  }
  return lo;
}

/** Neutral `lat, lng` fallback for an unnamed target; the UI replaces it with a place name when it can. */
function coordName(at: [number, number]): LocalizedText {
  const s = `${at[1].toFixed(2)}, ${at[0].toFixed(2)}`;
  return { en: s, de: s, hu: s };
}

function detonationLog(w: Warhead): LogEntry {
  const name = w.targetName ?? coordName(w.to);
  const safe: LocalizedText = { en: name.en, de: name.de || name.en, hu: name.hu || name.en };
  const y = { en: fmtYield(w.yieldKt, 'en'), de: fmtYield(w.yieldKt, 'de'), hu: fmtYield(w.yieldKt, 'hu') };
  return { t: w.detT, text: tAll('log.detonation', { name: safe, yield: y }), severity: 'critical', warhead: w };
}

function build(x: ExpandedScenario, c: CasualtyResult | null): Pre {
  const n = x.warheads.length;
  const mt = new Float64Array(n + 1), deaths = new Float64Array(n + 1), injured = new Float64Array(n + 1), affected = new Float64Array(n + 1);
  const fd = new Float64Array(n + 1), fi = new Float64Array(n + 1), burned = new Float64Array(n + 1), later = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const w = x.warheads[i]!;
    const imp = c?.impacts[i];
    mt[i + 1] = mt[i]! + w.yieldKt / 1000;
    deaths[i + 1] = deaths[i]! + (imp?.deaths ?? 0);
    injured[i + 1] = injured[i]! + (imp?.injured ?? 0);
    affected[i + 1] = affected[i]! + (imp?.affected ?? 0);
    burned[i + 1] = burned[i]! + (imp?.firePop ?? 0);
    later[i + 1] = later[i]! + (imp?.falloutLaterDeaths ?? 0);
    fd[i + 1] = fd[i]! + (imp?.falloutDeathsByHour[FALLOUT_HORIZON_H] ?? 0);
    fi[i + 1] = fi[i]! + (imp?.falloutInjuredByHour[FALLOUT_HORIZON_H] ?? 0);
  }
  const entries: LogEntry[] = x.warheads.map(detonationLog);
  for (const e of x.meta) if (e.kind === 'log') entries.push({ t: e.t, text: e.text, severity: e.severity });
  // Array.prototype.sort is stable.
  entries.sort((a, b) => a.t - b.t);
  const launchTs = new Map<string, number[]>();
  for (const a of x.scenario.actors) launchTs.set(a.id, []);
  for (const w of x.warheads) {
    let arr = launchTs.get(w.actor);
    if (!arr) launchTs.set(w.actor, (arr = []));
    arr.push(w.launchT);
  }
  for (const arr of launchTs.values()) arr.sort((a, b) => a - b);
  const defcon: Pre['defcon'] = [];
  const captions: Pre['captions'] = [];
  for (const e of x.meta) {
    if (e.kind === 'defcon') defcon.push({ t: e.t, level: e.level });
    else if (e.kind === 'caption') captions.push({ t: e.t, end: e.t + e.durationSec, text: e.text });
  }
  return {
    detT: x.warheads.map((w) => w.detT), mt, deaths, injured, affected, burned, later,
    falloutDeathsEnd: fd, falloutInjuredEnd: fi,
    log: entries, logT: entries.map((e) => e.t), launchTs, defcon, defconT: defcon.map((d) => d.t), captions,
  };
}

function getPre(x: ExpandedScenario, c: CasualtyResult | null): Pre {
  let byC = cache.get(x);
  if (!byC) cache.set(x, (byC = new WeakMap()));
  const key = c ?? NO_CASUALTIES;
  let p = byC.get(key);
  if (!p) byC.set(key, (p = build(x, c)));
  return p;
}

/** Cumulative fallout at `hours` since detonation: clamp to [0,48], linear between integer hours. */
function falloutAt(arr: Float32Array, hours: number): number {
  const h = Math.min(FALLOUT_HORIZON_H, Math.max(0, hours));
  const i = Math.min(FALLOUT_HORIZON_H - 1, Math.floor(h));
  const k = h - i;
  return arr[i]! + (arr[i + 1]! - arr[i]!) * k;
}

/** One detonation's casualties `ageSec` after it: prompt numbers plus the fallout accrued by then (0..48 h). */
export function impactAt(imp: DetonationImpact, ageSec: number): { deaths: number; injured: number; affected: number } {
  const hours = ageSec / 3600;
  return {
    deaths: imp.deaths + falloutAt(imp.falloutDeathsByHour, hours),
    injured: imp.injured + falloutAt(imp.falloutInjuredByHour, hours),
    affected: imp.affected,
  };
}

/**
 * Deterministic state at time t: a pure function of (scenario, casualties, t).
 * Injured = prompt injured + cumulative fallout injured (no overlap correction, kept simple).
 * Without casualties (still loading) deaths/injured/affected are 0.
 */
function statsFrom(x: ExpandedScenario, c: CasualtyResult | null, p: Pre, k: number, t: number): Stats {
  const ws = x.warheads;
  let deaths = p.deaths[k]!, injured = p.injured[k]!;
  if (c) {
    // Warheads with detT <= t - FALLOUT_HORIZON_H have full fallout: use prefix sums; the rest are interpolated.
    const full = upperBound(p.detT, t - FALLOUT_HORIZON_H * 3600);
    deaths += p.falloutDeathsEnd[full]!;
    injured += p.falloutInjuredEnd[full]!;
    for (let i = full; i < k; i++) {
      const imp = c.impacts[i]!;
      const hours = (t - ws[i]!.detT) / 3600;
      deaths += falloutAt(imp.falloutDeathsByHour, hours);
      injured += falloutAt(imp.falloutInjuredByHour, hours);
    }
  }

  return { detonations: k, megatons: p.mt[k]!, deaths, injured, affected: p.affected[k]! };
}

/** The counters alone (what `computeState(x, c, t).stats` holds), without the per-warhead lists: for comparisons. */
export function statsAt(x: ExpandedScenario, c: CasualtyResult | null, t: number): Stats {
  const p = getPre(x, c);
  return statsFrom(x, c, p, upperBound(p.detT, t), t);
}

/** People in burned areas from the detonations up to `t` (0 without casualties): the global-effects input. */
export function burnedPopAt(x: ExpandedScenario, c: CasualtyResult | null, t: number): number {
  if (!c) return 0;
  const p = getPre(x, c);
  return p.burned[upperBound(p.detT, t)]!;
}

/** Further fallout deaths on days 3–14 from the detonations up to `t` (0 without casualties); not in the counters. */
export function falloutLaterAt(x: ExpandedScenario, c: CasualtyResult | null, t: number): number {
  if (!c) return 0;
  const p = getPre(x, c);
  return p.later[upperBound(p.detT, t)]!;
}

/**
 * Casualties and damage-zone population by country of ground zero, from the detonations up to `t` (fallout accrued
 * by then); empty without casualties. Loops over the detonations: call it when the inputs change, not every frame.
 */
export function countryTotalsAt(x: ExpandedScenario, c: CasualtyResult | null, t: number): CountryTotals[] {
  if (!c) return [];
  const p = getPre(x, c);
  const k = upperBound(p.detT, t);
  const by = new Map<string | null, CountryTotals>();
  for (let i = 0; i < k; i++) {
    const imp = c.impacts[i]!;
    const iso = imp.iso ?? null;
    let row = by.get(iso);
    if (!row) by.set(iso, (row = { iso, deaths: 0, injured: 0, severePop: 0, moderatePop: 0 }));
    const now = impactAt(imp, t - x.warheads[i]!.detT);
    row.deaths += now.deaths;
    row.injured += now.injured;
    row.severePop += imp.severePop;
    row.moderatePop += imp.moderatePop;
  }
  return [...by.values()];
}

export function computeState(x: ExpandedScenario, c: CasualtyResult | null, t: number): SimState {
  const p = getPre(x, c);
  const ws = x.warheads;
  const k = upperBound(p.detT, t); // warheads detonated: detT <= t

  let defcon: SimState['defcon'] = 5;
  const di = upperBound(p.defconT, t);
  if (di > 0) defcon = p.defcon[di - 1]!.level;

  const captions: LocalizedText[] = [];
  for (const cp of p.captions) if (cp.t <= t && t < cp.end) captions.push(cp.text);

  const inFlight: SimState['inFlight'] = [];
  for (let i = k; i < ws.length; i++) {
    const w = ws[i]!;
    if (w.launchT > t) continue;
    const r = positionAt(w, t);
    if (r) inFlight.push({ w, pos: r.pos, progress: r.progress });
  }

  const recent: SimState['recent'] = [];
  for (let i = k - 1; i >= 0; i--) {
    const age = t - ws[i]!.detT;
    if (age >= RECENT_SEC) break;
    recent.push({ w: ws[i]!, age });
  }
  recent.reverse();

  const arsenalLeft: Record<string, number> = {};
  for (const a of x.scenario.actors) {
    arsenalLeft[a.id] = a.warheads - upperBound(p.launchTs.get(a.id) ?? [], t);
  }

  return {
    t,
    defcon,
    inFlight,
    detonated: ws.slice(0, k),
    recent,
    captions,
    log: p.log.slice(0, upperBound(p.logT, t)),
    stats: statsFrom(x, c, p, k, t),
    arsenalLeft,
  };
}
