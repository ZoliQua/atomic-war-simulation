// Shared helpers for writing scenarios: strike waves that expand into one launch event per warhead, and the
// range-based classification of land-based ballistic missiles.
import type { LocalizedText } from '../i18n';
import type { Burst } from '../sim/effects';
import { haversineKm, type LngLat } from '../sim/geo';
import type { Carrier, ScenarioEvent } from '../sim/types';
import type { Place } from './places';

export const H = 3600;
export const L = (en: string, de: string, hu: string): LocalizedText => ({ en, de, hu });

// ------------------------------------------------------------------------------------------------ strike waves

export interface Strike {
  place: Place;
  n: number;
  burst?: Burst;
  /** Aim-point spread around the place, km. */
  spreadKm?: number;
  /**
   * Spread the warheads evenly over a disc of radius `spreadKm` (for dispersed sites such as missile fields)
   * instead of the fixed 12-point pattern.
   */
  field?: boolean;
}

/** `at` is the warhead's aim point (the place plus its aim spread): classify ranges by it, not by `p.at`. */
export type Launcher = (p: Place, i: number, at: LngLat) => { carrier: Carrier; from: LngLat };

export interface Wave {
  actor: string;
  /** Launch window, sim seconds. */
  t0: number;
  t1: number;
  /** Cycled across the wave's warheads in launch order. */
  yields: number[];
  strikes: Strike[];
  launcher: Launcher;
  spreadKm: number;
}

/** Fixed aim-point pattern (unit radius ≈ 1), so several warheads on one place spread over it deterministically. */
const AIM: readonly LngLat[] = [
  [0, 0], [1, 0.5], [-0.8, 0.8], [0.5, -1], [-1, -0.5], [1.4, -0.2],
  [-0.2, 1.4], [-1.4, 0.2], [0.2, -1.4], [1, 1], [-1, -1], [1, -1],
];

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function offset(at: LngLat, dx: number, dy: number, spreadKm: number): LngLat {
  const lat = at[1] + (dy * spreadKm) / 111.32;
  const lng = at[0] + (dx * spreadKm) / (111.32 * Math.cos((at[1] * Math.PI) / 180));
  return [Math.round(lng * 1e4) / 1e4, Math.round(lat * 1e4) / 1e4];
}

function aim(s: Strike, k: number, spreadKm: number): LngLat {
  if (s.field) {
    // Sunflower pattern: n points spread evenly over the unit disc.
    const r = Math.sqrt((k + 0.5) / s.n);
    return offset(s.place.at, r * Math.cos(k * GOLDEN_ANGLE), r * Math.sin(k * GOLDEN_ANGLE), spreadKm);
  }
  const [dx, dy] = AIM[k % AIM.length]!;
  return offset(s.place.at, dx, dy, spreadKm);
}

/**
 * One launch event per warhead. Targets are taken round-robin (every place gets its first warhead before any
 * gets a second) and launches are spaced evenly over [t0, t1].
 */
export function wave(w: Wave): ScenarioEvent[] {
  const order: { s: Strike; k: number }[] = [];
  const rounds = Math.max(...w.strikes.map((s) => s.n));
  for (let r = 0; r < rounds; r++) for (const s of w.strikes) if (r < s.n) order.push({ s, k: r });
  return order.map(({ s, k }, i) => {
    const at = aim(s, k, s.spreadKm ?? w.spreadKm);
    const { carrier, from } = w.launcher(s.place, i, at);
    return {
      kind: 'launch',
      t: Math.round(w.t0 + ((w.t1 - w.t0) * i) / order.length),
      actor: w.actor,
      carrier,
      from,
      to: { at, name: s.place.name },
      yieldKt: w.yields[i % w.yields.length]!,
      burst: s.burst ?? 'air',
    };
  });
}

/** Number of warheads a list of waves expands to. */
export const count = (...waves: ScenarioEvent[][]): number => waves.reduce((s, w) => s + w.length, 0);

/**
 * City strike: larger aim spread for heavily targeted (large) cities; beyond the 12-point pattern the warheads
 * are spread evenly over a disc that grows with their number.
 */
export const city = (place: Place, n: number): Strike =>
  n > AIM.length ? { place, n, spreadKm: Math.round(4 + 1.2 * Math.sqrt(n)), field: true } : { place, n, spreadKm: n >= 8 ? 5 : 3.5 };

/** Missile field: warheads spread evenly over the field (surface bursts on hardened silos). */
export const field = (place: Place, n: number, radiusKm: number): Strike => ({ place, n, spreadKm: radiusKm, field: true, burst: 'surface' });

// ------------------------------------------------------------------------------------------------ launchers

/** Range limit of a short-range ballistic missile; 1000–3000 km is medium range (standard US DoD classification). */
export const SRBM_MAX_KM = 1000;
/**
 * Lower range limit of an intercontinental ballistic missile (arms-control definition). Intermediate-range
 * missiles (3000–5500 km) have no carrier class of their own and are shown as medium-range.
 */
export const ICBM_MIN_KM = 5500;

/** Land-based ballistic missile from `from`, classed by the range it has to fly. */
export const ballistic = (from: LngLat, to: LngLat): { carrier: Carrier; from: LngLat } => {
  const d = haversineKm(from, to);
  return { carrier: d <= SRBM_MAX_KM ? 'srbm' : d < ICBM_MIN_KM ? 'mrbm' : 'icbm', from };
};

/** The launch point in `froms` closest to `to`. */
export function nearest(froms: readonly LngLat[], to: LngLat): LngLat {
  let best = froms[0]!;
  for (const f of froms) if (haversineKm(f, to) < haversineKm(best, to)) best = f;
  return best;
}
