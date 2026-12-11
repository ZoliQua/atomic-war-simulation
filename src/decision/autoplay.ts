// The mildest comparison path: the player holds at every decision point; the adversary answers by its doctrine.
import { playGame } from './game';
import type { Crisis, Decision, GameRun } from './types';

/** Hard stop against a non-terminating run (playGame ends by itself after its round cap). */
const MAX_STEPS = 64;

/** Plays the game choosing the lowest available level (always 0, hold) at every point until it ends. */
export function mildestPath(c: Crisis, sideId: string): { decisions: Decision[]; run: GameRun } {
  const decisions: Decision[] = [];
  let run = playGame(c, sideId, decisions);
  while (run.pending && decisions.length < MAX_STEPS) {
    decisions.push({ level: Math.min(...run.pending.levels) as Decision['level'] });
    run = playGame(c, sideId, decisions);
  }
  return { decisions, run };
}

/** True if the adversary reached level 2 (demonstration) or higher at any round. */
export const adversaryEscalated = (run: GameRun): boolean => run.adversaryLevels.some((l) => l >= 2);

/**
 * Neutral comparison line: i18n key plus numeric params ({mild}, {mine}); no evaluation. When the viewer held at
 * every point, their run is the mildest path itself, so only {mine} is given.
 */
export function comparisonText(
  mine: { deaths: number; allHeld: boolean },
  mild: { deaths: number; escalated: boolean },
): { key: string; params: Record<string, number> } {
  if (mine.allHeld) return { key: 'review.compare.held', params: { mine: mine.deaths } };
  return {
    key: mild.escalated ? 'review.compare.escalated' : 'review.compare.calm',
    params: { mild: mild.deaths, mine: mine.deaths },
  };
}
