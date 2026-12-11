import type { Doctrine, Level } from './types';

export interface Observation {
  playerLevel: Level;
  lastAdversaryLevel: Level;
}

/** Rule-based adversary response. Draws exactly one random number per call. */
export function adversaryLevel(d: Doctrine, obs: Observation, rnd: () => number): Level {
  const r = rnd();
  const { playerLevel, lastAdversaryLevel: last } = obs;
  if (playerLevel === 0) {
    if (r < d.deescalation) return 0;
    if (r < d.deescalation + d.initiative) return Math.min(last + 1, 3) as Level;
    return Math.min(last, 1) as Level;
  }
  if (playerLevel === 1) return 1;
  if (playerLevel >= 4 && r < d.launchOnWarning) return 5;
  if (playerLevel >= d.nuclearThreshold) return Math.min(5, playerLevel + d.proportionality) as Level;
  return 1;
}
