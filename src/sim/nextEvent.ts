import type { ExpandedScenario } from './types';

/** Seek this many sim seconds ahead of an event, so the moment itself is seen. */
export const EVENT_LEAD_SEC = 10;
/** Launches and detonations closer together than this form one batch (one stop). */
export const EVENT_BATCH_GAP_SEC = 300;

const stopsCache = new WeakMap<ExpandedScenario, number[]>();

/** Sorted stop times: every caption start, plus the first moment of each launch/detonation batch. */
function stopsOf(x: ExpandedScenario): number[] {
  let stops = stopsCache.get(x);
  if (stops) return stops;
  const times: number[] = [];
  for (const w of x.warheads) times.push(w.launchT, w.detT);
  times.sort((a, b) => a - b);
  const set = new Set<number>();
  for (let i = 0; i < times.length; i++) if (i === 0 || times[i]! - times[i - 1]! > EVENT_BATCH_GAP_SEC) set.add(times[i]!);
  for (const e of x.meta) if (e.kind === 'caption') set.add(e.t);
  stops = [...set].sort((a, b) => a - b);
  stopsCache.set(x, stops);
  return stops;
}

/**
 * Seek target for "jump to next event": `EVENT_LEAD_SEC` before the next stop (caption or launch/detonation
 * batch) that lies strictly ahead of `t`, or null when nothing significant follows. Pure; repeated calls advance.
 */
export function nextEventTime(x: ExpandedScenario, t: number): number | null {
  const stops = stopsOf(x);
  let lo = 0;
  let hi = stops.length;
  const limit = t + EVENT_LEAD_SEC;
  while (lo < hi) {
    const m = (lo + hi) >>> 1;
    if (stops[m]! <= limit) lo = m + 1;
    else hi = m;
  }
  return lo < stops.length ? stops[lo]! - EVENT_LEAD_SEC : null;
}
