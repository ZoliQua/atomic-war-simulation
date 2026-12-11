// Mode B map layers: clickable site markers and a ring preview for the pick being edited.
import type { Layer } from '@deck.gl/core';
import { ScatterplotLayer } from '@deck.gl/layers';
import type { CrisisSite } from '../decision/types';
import { effectRadii, type Burst } from '../sim/effects';
import type { LngLat } from '../sim/geo';
import { RINGS } from './simLayers';

export const DECISION_SITES_LAYER_ID = 'decision-sites';
export const DECISION_PREVIEW_LAYER_ID = 'decision-preview';

export interface DecisionLayerState {
  sites: CrisisSite[];
  selected: string[];
  preview: { at: LngLat; yieldKt: number; burst: Burst } | null;
}

export interface SiteMarker {
  siteId: string;
  position: LngLat;
  selected: boolean;
}

interface PreviewRing {
  position: LngLat;
  radiusM: number;
  color: [number, number, number];
}

const MARKER_IDLE: [number, number, number, number] = [220, 226, 236, 200];
const MARKER_SELECTED: [number, number, number, number] = [255, 186, 96, 255];

/** Site markers (always) plus the same four effect rings as Mode A when a preview is set. Layers are rebuilt only when the state changes. */
export function buildDecisionLayers(st: DecisionLayerState): Layer[] {
  const chosen = new Set(st.selected);
  const markers: SiteMarker[] = st.sites.map((s) => ({ siteId: s.id, position: s.place.at, selected: chosen.has(s.id) }));
  const layers: Layer[] = [
    new ScatterplotLayer<SiteMarker>({
      id: DECISION_SITES_LAYER_ID,
      data: markers,
      pickable: true,
      stroked: true,
      filled: true,
      radiusUnits: 'pixels',
      getPosition: (d) => d.position,
      getRadius: (d) => (d.selected ? 7 : 5),
      getFillColor: (d) => (d.selected ? MARKER_SELECTED : MARKER_IDLE),
      getLineColor: [10, 14, 20, 255],
      getLineWidth: 1.5,
      lineWidthUnits: 'pixels',
      parameters: { depthCompare: 'always' },
      updateTriggers: { getRadius: st.selected.join('|'), getFillColor: st.selected.join('|') },
    }),
  ];
  if (st.preview) {
    const r = effectRadii(st.preview.yieldKt, st.preview.burst);
    const rings: PreviewRing[] = RINGS.map((g) => ({ position: st.preview!.at, radiusM: r[g.key] * 1000, color: g.color }));
    layers.push(
      new ScatterplotLayer<PreviewRing>({
        id: DECISION_PREVIEW_LAYER_ID,
        data: rings,
        pickable: false,
        stroked: true,
        filled: false,
        radiusUnits: 'meters',
        lineWidthUnits: 'pixels',
        getPosition: (d) => d.position,
        getRadius: (d) => d.radiusM,
        getLineColor: (d) => [d.color[0], d.color[1], d.color[2], 200],
        getLineWidth: 1.5,
        parameters: { depthCompare: 'always' },
        updateTriggers: { getRadius: `${st.preview.yieldKt}|${st.preview.burst}` },
      }),
    );
  }
  return layers;
}

