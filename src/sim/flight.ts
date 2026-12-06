import type { LngLat } from './geo';
import { FIGHTER_FLIGHT, MRBM_FLIGHT } from './params';
import type { Carrier, Warhead } from './types';

export function flightDurationSec(carrier: Carrier, distKm: number): number {
  switch (carrier) {
    case 'icbm': return 600 + 0.12 * distKm;
    case 'slbm': return 300 + 0.1 * distKm;
    case 'mrbm': return MRBM_FLIGHT.baseSec + MRBM_FLIGHT.secPerKm * distKm;
    case 'bomber': return 4.0 * distKm;
    case 'fighter': return FIGHTER_FLIGHT.baseSec + FIGHTER_FLIGHT.secPerKm * distKm;
    case 'cruise': return 4.5 * distKm;
    case 'srbm':
    case 'tactical': return 60 + 0.4 * distKm;
  }
}

/** Position along the warhead's path; null before launch or after detonation. */
export function positionAt(w: Warhead, t: number): { pos: LngLat; progress: number } | null {
  if (t < w.launchT || t > w.detT) return null;
  const span = w.detT - w.launchT;
  const progress = span > 0 ? (t - w.launchT) / span : 1;
  const segs = w.path.length - 1;
  const f = progress * segs;
  const i = Math.min(Math.floor(f), segs - 1);
  const k = f - i;
  const a = w.path[i]!, b = w.path[i + 1]!;
  return { pos: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], progress };
}
