// Scenario variants: the editor's "what if" changes to a registry scenario (how much of each side's plan is
// launched, warhead yields, burst height, wind). A variant never adds targets or moves aim points, so the editor
// cannot be used to pick targets; it only scales and modifies the scenario's own strikes. Pure and deterministic.
import type { Burst } from '../sim/effects';
import type { Scenario, ScenarioEvent } from '../sim/types';
import { L } from './build';

export type BurstOverride = 'keep' | Burst;

export interface Variant {
  /** Percentage of each actor's launches that take place (actor id → 0..100; missing means 100). */
  share: Record<string, number>;
  /** Yield of every warhead as a percentage of the scenario's yield. */
  yieldPct: number;
  burst: BurstOverride;
  /** Wind the fallout drifts towards, degrees clockwise from north; null keeps the scenario's wind. */
  windDeg: number | null;
  /** Most people shelter from fallout (civil defence); absent or false keeps the scenario's assumption (no shelter). */
  shelter?: boolean;
}

export const SHARE_STEPS = [0, 10, 25, 50, 75, 100] as const;
export const YIELD_STEPS = [25, 50, 100, 150, 200] as const;
export const BURST_OPTIONS: readonly BurstOverride[] = ['keep', 'air', 'surface'];
export const WIND_STEPS = [0, 45, 90, 135, 180, 225, 270, 315] as const;

export const DEFAULT_VARIANT: Variant = { share: {}, yieldPct: 100, burst: 'keep', windDeg: null };

export function isDefaultVariant(v: Variant): boolean {
  return v.yieldPct === 100 && v.burst === 'keep' && v.windDeg === null && !v.shelter && Object.values(v.share).every((p) => p === 100);
}

/** The variant's settings that differ from the default, with the share list limited to `s`'s actors. */
export function normalizeVariant(s: Scenario, v: Variant): Variant {
  const share: Record<string, number> = {};
  for (const a of s.actors) {
    const p = v.share[a.id];
    if (p !== undefined && p !== 100) share[a.id] = p;
  }
  const out: Variant = { share, yieldPct: v.yieldPct, burst: v.burst, windDeg: v.windDeg };
  if (v.shelter) out.shelter = true;
  return out;
}

const bases = new WeakMap<Scenario, Scenario>();

/** The registry scenario a variant was made from; undefined for anything not made by `applyVariant`. */
export function variantBase(s: Scenario): Scenario | undefined {
  return bases.get(s);
}

const NOTE = L(
  'Modified scenario: launches, yields, burst height, wind or sheltering differ from the original. Captions and log entries still describe the original scenario.',
  'Veränderte Version: Starts, Sprengkraft, Detonationshöhe, Wind oder Schutzsuche weichen vom Original ab. Einblendungen und Protokoll beschreiben weiterhin das ursprüngliche Szenario.',
  'Módosított változat: az indítások, a robbanóerő, a robbanási magasság, a szél vagy az óvóhelyre húzódás eltér az eredetitől. A feliratok és a napló továbbra is az eredeti forgatókönyvet írják le.',
);

/**
 * `s` with the variant applied; `s` itself for the default variant. Each actor keeps an evenly spread
 * `share` % of its launch events (in scenario order) and `share` % of every salvo; yields are scaled and bursts
 * replaced as set. The actors, captions and timing are unchanged; a log note at t = 0 says the scenario is modified.
 */
export function applyVariant(s: Scenario, v: Variant): Scenario {
  if (isDefaultVariant(v)) return s;
  const kept = new Map<string, number>();
  const shareOf = (actor: string): number => Math.max(0, Math.min(100, v.share[actor] ?? 100)) / 100;
  const scaleYield = (y: number): number => (y * v.yieldPct) / 100;
  const burst = (b: Burst): Burst => (v.burst === 'keep' ? b : v.burst);

  const events: ScenarioEvent[] = [{ kind: 'log', t: 0, text: NOTE, severity: 'info' }];
  for (const e of s.events) {
    if (e.kind === 'launch') {
      const f = shareOf(e.actor);
      const k = kept.get(e.actor) ?? 0;
      kept.set(e.actor, k + 1);
      // Keep the k-th launch when the running quota f·k crosses an integer: evenly spread, f·n launches in all.
      if (Math.floor((k + 1) * f + 1e-9) <= Math.floor(k * f + 1e-9)) continue;
      events.push({ ...e, yieldKt: scaleYield(e.yieldKt), burst: burst(e.burst) });
    } else if (e.kind === 'salvo') {
      const count = Math.round(e.count * shareOf(e.actor));
      if (count === 0) continue;
      const yieldKt = Array.isArray(e.yieldKt) ? e.yieldKt.map(scaleYield) : scaleYield(e.yieldKt);
      events.push({ ...e, count, yieldKt, burst: burst(e.burst) });
    } else {
      events.push(e);
    }
  }
  const out: Scenario = { ...s, events };
  if (v.windDeg !== null) out.windOverrideDeg = v.windDeg;
  if (v.shelter) out.shelter = true;
  bases.set(out, s);
  return out;
}
