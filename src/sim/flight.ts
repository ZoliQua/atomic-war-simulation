import type { LngLat } from './geo';
import { BOMBER_FLIGHT, CRUISE_FLIGHT, FIGHTER_FLIGHT, ICBM_FLIGHT, MRBM_FLIGHT, SHORT_RANGE_FLIGHT, SLBM_FLIGHT } from './params';
import type { Carrier, Warhead } from './types';

const linear = (f: { readonly baseSec: number; readonly secPerKm: number }, distKm: number): number =>
  f.baseSec + f.secPerKm * distKm;

export function flightDurationSec(carrier: Carrier, distKm: number): number {
  switch (carrier) {
    case 'icbm': return linear(ICBM_FLIGHT, distKm);
    case 'slbm': return linear(SLBM_FLIGHT, distKm);
    case 'mrbm': return linear(MRBM_FLIGHT, distKm);
    case 'bomber': return linear(BOMBER_FLIGHT, distKm);
    case 'fighter': return linear(FIGHTER_FLIGHT, distKm);
    case 'cruise': return linear(CRUISE_FLIGHT, distKm);
    case 'srbm':
    case 'tactical': return linear(SHORT_RANGE_FLIGHT, distKm);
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
