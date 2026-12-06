import type { Burst } from '../../src/sim/effects';
import type { LngLat } from '../../src/sim/geo';
import type { ExpandedScenario, Scenario, Warhead } from '../../src/sim/types';

export function makeScenario(partial: Partial<Scenario> = {}): Scenario {
  return {
    id: 'fixture',
    type: 'real',
    year: 2030,
    title: { en: 'Fixture', de: 'Fixture', hu: 'Fixture' },
    summary: { en: 'Fixture summary', de: 'Fixture Zusammenfassung', hu: 'Fixture összefoglaló' },
    startUtc: '2030-01-01T00:00:00Z',
    durationSec: 7200,
    seed: 42,
    actors: [
      { id: 'a', name: { en: 'A', de: 'A', hu: 'A' }, color: [255, 0, 0], countries: [], warheads: 1000 },
    ],
    events: [],
    ...partial,
  };
}

/** Expanded scenario with `n` warheads of `yieldKt` on (lng, lat), detonating one second apart. */
export function xManyAt(at: LngLat, n: number, yieldKt = 100, burst: Burst = 'air'): ExpandedScenario {
  const warheads: Warhead[] = [];
  for (let k = 0; k < n; k++) {
    warheads.push({
      id: `w${String(k).padStart(5, '0')}`,
      actor: 'a',
      carrier: 'icbm',
      from: at,
      to: at,
      launchT: k,
      detT: k + 1,
      yieldKt,
      burst,
      path: [at, at],
    });
  }
  return { scenario: makeScenario(), warheads, meta: [] };
}

/** Expanded scenario with a single warhead on (lng, lat). */
export function xAt(at: LngLat, yieldKt = 100, burst: Burst = 'air'): ExpandedScenario {
  return xManyAt(at, 1, yieldKt, burst);
}
