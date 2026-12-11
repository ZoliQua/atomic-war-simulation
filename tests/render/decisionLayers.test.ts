import { describe, expect, it } from 'vitest';
import { buildDecisionLayers, DECISION_PREVIEW_LAYER_ID, DECISION_SITES_LAYER_ID } from '../../src/render/decisionLayers';
import type { CrisisSite } from '../../src/decision/types';

const sites: CrisisSite[] = [
  { id: 'a', place: { name: { en: 'A', de: 'A', hu: 'A' }, at: [10, 50] }, burst: 'air' },
  { id: 'b', place: { name: { en: 'B', de: 'B', hu: 'B' }, at: [20, 55] }, burst: 'surface' },
];

describe('buildDecisionLayers', () => {
  it('has one marker per site and no preview rings by default', () => {
    const layers = buildDecisionLayers({ sites, selected: [], preview: null });
    expect(layers.map((l) => l.id)).toEqual([DECISION_SITES_LAYER_ID]);
    expect((layers[0]!.props as { data: unknown[] }).data).toHaveLength(2);
  });

  it('adds preview rings only when a preview is set', () => {
    const layers = buildDecisionLayers({ sites, selected: ['a'], preview: { at: [10, 50], yieldKt: 300, burst: 'air' } });
    expect(layers.map((l) => l.id)).toEqual([DECISION_SITES_LAYER_ID, DECISION_PREVIEW_LAYER_ID]);
    expect((layers[1]!.props as { data: unknown[] }).data).toHaveLength(4);
  });

  it('site objects carry siteId', () => {
    const layers = buildDecisionLayers({ sites, selected: [], preview: null });
    expect((layers[0]!.props as { data: { siteId: string }[] }).data.map((d) => d.siteId)).toEqual(['a', 'b']);
  });
});
