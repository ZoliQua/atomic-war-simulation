import { describe, expect, it } from 'vitest';
import { indiaPakistan } from '../../src/scenarios/india-pakistan';
import { expandScenario } from '../../src/sim/expand';
import type { Warhead } from '../../src/sim/types';

/** One line per warhead with everything a refactor must not change silently. */
const line = (w: Warhead) =>
  [w.id, w.actor, w.carrier, w.launchT, w.detT.toFixed(3), w.to[0], w.to[1], w.targetName?.en ?? '', w.yieldKt, w.burst].join('|');

/** FNV-1a, 32 bit. */
function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

// Pinned after the build.ts refactor (Task 18). If a change to the scenario or the expansion is intended,
// update these values in the same commit and say why.
const PINNED = {
  count: 250,
  totalKt: 12050,
  first: [
    '16-0|pakistan|tactical|64800|64872.269|74.62|30.9|Armoured formations near Ferozepur|5|air',
    '17-0|pakistan|tactical|64900|64990.783|74.08|30.38|Armoured formations near Fazilka|8|air',
    '18-0|pakistan|tactical|65000|65085.527|73.92|29.88|Armoured formations near Sri Ganganagar|12|air',
  ],
  last: [
    '275-0|india|srbm|141368|141704.616|66.9516|24.8158|Karachi|40|air',
    '276-0|india|slbm|141784|142162.425|67.0506|24.8158|Karachi|100|air',
  ],
  hash: '9b592b51',
};

describe('india-pakistan expansion (regression pin)', () => {
  const ws = expandScenario(indiaPakistan).warheads;

  it('keeps its size, yield total and order', () => {
    expect(ws.length).toBe(PINNED.count);
    expect(ws.reduce((s, w) => s + w.yieldKt, 0)).toBe(PINNED.totalKt);
    expect(ws.slice(0, 3).map(line)).toEqual(PINNED.first);
    expect(ws.slice(-2).map(line)).toEqual(PINNED.last);
  });

  it('hashes to the pinned value', () => {
    expect(fnv1a(ws.map(line).join('\n'))).toBe(PINNED.hash);
  });
});
