import { describe, expect, it } from 'vitest';
import { EVENT_BATCH_GAP_SEC, EVENT_LEAD_SEC, nextEventTime } from '../../src/sim/nextEvent';
import type { ExpandedScenario, ScenarioEvent, Warhead } from '../../src/sim/types';
import { makeScenario } from '../fixtures/scenario';

const wh = (id: string, launchT: number, detT: number): Warhead => ({
  id, actor: 'a', carrier: 'srbm', from: [0, 0], to: [1, 0], launchT, detT, yieldKt: 10, burst: 'air', path: [[0, 0], [1, 0]],
});
const caption = (t: number): ScenarioEvent => ({ kind: 'caption', t, durationSec: 10, text: { en: 'x', de: 'x', hu: 'x' } });
const log = (t: number): ScenarioEvent => ({ kind: 'log', t, severity: 'info', text: { en: 'x', de: 'x', hu: 'x' } });

/** Caption at 1000; a launch batch 5000–5100 detonating 5300–5400; a lone detonation-bearing launch at 9000; caption at 20000. */
function x(): ExpandedScenario {
  const warheads = [wh('a', 5000, 5300), wh('b', 5050, 5350), wh('c', 5100, 5400), wh('d', 9000, 9500)];
  return { scenario: makeScenario({ durationSec: 30000 }), warheads, meta: [caption(1000), log(3000), caption(20000)] };
}

describe('nextEventTime', () => {
  it('between events: just before the next caption or batch', () => {
    expect(nextEventTime(x(), 0)).toBe(1000 - EVENT_LEAD_SEC);
    expect(nextEventTime(x(), 2000)).toBe(5000 - EVENT_LEAD_SEC); // log entries are not significant
    expect(nextEventTime(x(), 12000)).toBe(20000 - EVENT_LEAD_SEC);
  });

  it('exactly at an event moves on to the next one', () => {
    expect(nextEventTime(x(), 1000)).toBe(5000 - EVENT_LEAD_SEC);
    expect(nextEventTime(x(), 9000)).toBe(9500 - EVENT_LEAD_SEC);
  });

  it('a batch (launches and detonations closer than the gap) counts once', () => {
    expect(EVENT_BATCH_GAP_SEC).toBeGreaterThanOrEqual(200);
    expect(nextEventTime(x(), 5000)).toBe(9000 - EVENT_LEAD_SEC);
  });

  it('repeated jumps always advance', () => {
    const seen: number[] = [];
    let t = 0;
    for (let n: number | null = nextEventTime(x(), t); n !== null; n = nextEventTime(x(), t)) {
      expect(n).toBeGreaterThan(t);
      seen.push((t = n));
    }
    expect(seen).toEqual([1000, 5000, 9000, 9500, 20000].map((e) => e - EVENT_LEAD_SEC));
  });

  it('no next event: null', () => {
    expect(nextEventTime(x(), 20000)).toBeNull();
    expect(nextEventTime(x(), 29000)).toBeNull();
    expect(nextEventTime({ ...x(), warheads: [], meta: [] }, 0)).toBeNull();
  });
});
