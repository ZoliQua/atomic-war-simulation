import { describe, expect, it } from 'vitest';
import { adversaryLevel } from '../../src/decision/adversary';
import type { Doctrine, Level } from '../../src/decision/types';

const d: Doctrine = {
  nuclearThreshold: 2,
  proportionality: 1,
  launchOnWarning: 0.3,
  deescalation: 0.6,
  initiative: 0.2,
  reactionSec: 300,
};
const stub = (v: number) => () => v;
const obs = (playerLevel: Level, lastAdversaryLevel: Level = 0) => ({ playerLevel, lastAdversaryLevel });

describe('adversaryLevel', () => {
  it('hold: de-escalates, takes initiative, or stays low', () => {
    expect(adversaryLevel(d, obs(0), stub(0.1))).toBe(0);
    expect(adversaryLevel(d, obs(0, 2), stub(0.7))).toBe(3);
    expect(adversaryLevel(d, obs(0, 3), stub(0.95))).toBe(1);
  });
  it('alert -> alert', () => {
    expect(adversaryLevel(d, obs(1), stub(0.5))).toBe(1);
  });
  it('proportional response above the threshold', () => {
    expect(adversaryLevel(d, obs(3), stub(0.5))).toBe(4);
    expect(adversaryLevel(d, obs(2), stub(0.5))).toBe(3);
  });
  it('launch on warning vs proportionality at extended', () => {
    expect(adversaryLevel(d, obs(4), stub(0.1))).toBe(5);
    expect(adversaryLevel(d, obs(4), stub(0.5))).toBe(5);
  });
  it('below nuclear threshold stays at alert', () => {
    expect(adversaryLevel({ ...d, nuclearThreshold: 4 }, obs(3), stub(0.5))).toBe(1);
  });
  it('consumes exactly one draw per call', () => {
    for (const p of [0, 1, 2, 3, 4, 5] as Level[]) {
      let n = 0;
      adversaryLevel(d, obs(p), () => (n++, 0.5));
      expect(n).toBe(1);
    }
  });
});
