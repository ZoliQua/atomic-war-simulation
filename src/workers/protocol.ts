import type { CasualtyResult, ExpandedScenario } from '../sim/types';

export type CasualtyRequest = { type: 'run'; expanded: ExpandedScenario };
export type CasualtyResponse =
  | { type: 'progress'; f: number }
  | { type: 'done'; result: CasualtyResult }
  | { type: 'error'; message: string };
