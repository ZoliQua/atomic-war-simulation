import type { Scenario } from '../../src/sim/types';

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
