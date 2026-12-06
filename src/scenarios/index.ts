import type { Scenario } from '../sim/types';
import { devDemo } from './dev-demo';

/** Every scenario the app can load. */
export const SCENARIOS: Scenario[] = [devDemo];

export function getScenario(id: string): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}
