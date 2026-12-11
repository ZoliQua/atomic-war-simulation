import type { CasualtyResult, ExpandedScenario, Warhead } from '../sim/types';

/** `id` pairs a response with its request (the one-shot Mode A client uses a fixed id). */
export type CasualtyRequest =
  | { type: 'run'; id: number; expanded: ExpandedScenario }
  | { type: 'estimate'; id: number; warhead: Warhead };
export type CasualtyResponse =
  | { type: 'progress'; id: number; f: number }
  | { type: 'done'; id: number; result: CasualtyResult }
  | { type: 'estimate'; id: number; deaths: number; injured: number }
  | { type: 'error'; id: number; message: string };
