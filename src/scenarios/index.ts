import type { Scenario } from '../sim/types';
import { cuba1962 } from './cuba-1962';
import { falseAlarm } from './false-alarm';
import { fracturedWorld2047 } from './fractured-world-2047';
import { globalExchange } from './global-exchange';
import { indiaPakistan } from './india-pakistan';
import { natoRussia } from './nato-russia';
import { northPact2040 } from './north-pact-2040';
import { petrov1983 } from './petrov-1983';
import { taiwanStrait } from './taiwan-strait';

/** Every scenario the app can load. */
export const SCENARIOS: Scenario[] = [indiaPakistan, natoRussia, falseAlarm, taiwanStrait, globalExchange, northPact2040, fracturedWorld2047, cuba1962, petrov1983];

/** The scenario loaded at startup (the spec lists it first). */
export const DEFAULT_SCENARIO_ID = 'india-pakistan';

export function getScenario(id: string): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

/**
 * Map tint for a fictional scenario's blocs: each member country (ISO_A3) in its bloc's colour, for
 * `buildBasemapLayers({ bloc })`. Real scenarios get no tint (undefined).
 */
export function blocTint(s: Scenario): Record<string, [number, number, number]> | undefined {
  if (s.type !== 'fictional') return undefined;
  const tint: Record<string, [number, number, number]> = {};
  for (const a of s.actors) for (const iso of a.countries) tint[iso] = a.color;
  return tint;
}

/** Scenario list filter: real states only, or real and fictional blocs. */
export type ScenarioFilter = 'real' | 'mixed';

const FILTER_KEY = 'aws.filter';

/** `real`: only real scenarios; `mixed`: all, real first then fictional. Each group by year (stable for ties). */
export function filterScenarios(all: Scenario[], mode: ScenarioFilter): Scenario[] {
  const rank = (s: Scenario) => (s.type === 'real' ? 0 : 1);
  return all.filter((s) => mode === 'mixed' || s.type === 'real').sort((a, b) => rank(a) - rank(b) || a.year - b.year);
}

/**
 * The list to show for `mode`. Switching the filter never unloads a scenario: when the loaded one is filtered
 * out, it stays loaded and `loadedHidden` is true so the panel can say so.
 */
export function visibleList(all: Scenario[], mode: ScenarioFilter, loadedId: string | null): { list: Scenario[]; loadedHidden: boolean } {
  const list = filterScenarios(all, mode);
  const loadedHidden = loadedId !== null && all.some((s) => s.id === loadedId) && !list.some((s) => s.id === loadedId);
  return { list, loadedHidden };
}

/**
 * The scenario to load at startup: `preferred` if the filter shows it, otherwise the first visible scenario,
 * otherwise (the filter shows none) the first registered one.
 */
export function startupScenarioId(all: Scenario[], mode: ScenarioFilter, preferred: string = DEFAULT_SCENARIO_ID): string {
  const { list } = visibleList(all, mode, null);
  return (list.find((s) => s.id === preferred) ?? list[0] ?? all[0]!).id;
}

export function loadFilter(): ScenarioFilter {
  try {
    const v = globalThis.localStorage?.getItem(FILTER_KEY);
    if (v === 'real' || v === 'mixed') return v;
  } catch {
    /* storage unavailable */
  }
  return 'mixed';
}

export function saveFilter(mode: ScenarioFilter): void {
  try {
    globalThis.localStorage?.setItem(FILTER_KEY, mode);
  } catch {
    /* storage unavailable */
  }
}
