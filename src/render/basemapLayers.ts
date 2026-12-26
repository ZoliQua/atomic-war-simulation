import { COORDINATE_SYSTEM, type Layer, type Position as DeckPosition } from '@deck.gl/core';
import { BitmapLayer, GeoJsonLayer, PathLayer, ScatterplotLayer, SolidPolygonLayer, TextLayer } from '@deck.gl/layers';
import type { Feature, GeoJSON, Geometry, Position } from 'geojson';
import { citiesForZoom, cityName, type Basemap, type City } from '../data/basemap';
import type { Locale } from '../i18n';
import { withHorizon } from './globe';

type RGBA = [number, number, number, number];
type Path = DeckPosition[];

/** Basemap palette (spec §8.6). Alpha is 0–255. */
export const BASEMAP_COLORS = {
  ocean: [4, 7, 13, 255] as RGBA, // #04070d, also the canvas background
  /** Globe ocean: a shade lighter than the space around the sphere, so the globe's edge reads. */
  oceanGlobe: [8, 15, 27, 255] as RGBA, // #080f1b
  land: [10, 18, 29, 255] as RGBA, // #0a121d
  border: [64, 200, 255, 89] as RGBA, // rgba(64,200,255,0.35)
  coast: [90, 220, 255, 140] as RGBA, // rgba(90,220,255,0.55)
  coastGlow: [40, 170, 255, 20] as RGBA,
  lakeEdge: [90, 220, 255, 45] as RGBA,
  river: [64, 160, 255, 38] as RGBA, // rgba(64,160,255,0.15)
  urban: [120, 200, 255, 26] as RGBA, // rgba(120,200,255,0.10)
  road: [120, 200, 255, 31] as RGBA, // rgba(120,200,255,0.12)
  graticule: [64, 200, 255, 14] as RGBA,
  cityDot: [215, 240, 255, 235] as RGBA,
  cityHalo: [90, 210, 255, 34] as RGBA,
  label: [170, 218, 245, 225] as RGBA,
};

/** Bloc tint alpha: 18 %. */
const TINT_ALPHA = Math.round(0.18 * 255);

export const MAP_FONT_FAMILY = '"IBM Plex Mono", ui-monospace, monospace';
const MAP_FONT_WEIGHT = 500;

export interface BasemapVisibility {
  /** 10m land/borders instead of 50m. */
  detail10: boolean;
  rivers: boolean;
  urban: boolean;
  roads: boolean;
}

/** Which layers a zoom level shows; without the detail data (`detail` false) the 1:50m layers stay at every zoom. */
export function basemapVisibility(zoom: number, detail = true): BasemapVisibility {
  if (!detail) return { detail10: false, rivers: false, urban: false, roads: false };
  return { detail10: zoom >= 4, rivers: zoom >= 4, urban: zoom >= 5, roads: zoom >= 6 };
}

/** Labels are re-placed per integer zoom level. */
function labelBand(zoom: number): number {
  return Math.max(0, Math.floor(zoom));
}

/** Changes only when the layer set or label placement would change; rebuild layers when it does. */
export function basemapLodKey(zoom: number, detail = true): string {
  const v = basemapVisibility(zoom, detail);
  return `${+detail}${+v.detail10}${+v.rivers}${+v.urban}${+v.roads}:${labelBand(zoom)}`;
}

/** Glyphs for the label atlas: printable ASCII, Latin-1, Latin Extended-A and every character used in any city name. */
export function labelCharacterSet(cities: City[]): Set<string> {
  const set = new Set<string>();
  const range = (a: number, b: number) => {
    for (let c = a; c <= b; c++) set.add(String.fromCharCode(c));
  };
  range(32, 126);
  range(160, 255);
  range(0x100, 0x17f);
  for (const c of cities) for (const name of Object.values(c.n)) for (const ch of name ?? '') set.add(ch);
  return set;
}

/** Load the bundled label font (all subsets the labels use) before the first TextLayer builds its atlas. */
export async function loadMapFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all(
    [400, MAP_FONT_WEIGHT].map((w) => document.fonts.load(`${w} 16px "IBM Plex Mono"`, 'AzÄőŰĐạ')),
  );
  await document.fonts.ready;
}

// --- memoized derived data (basemap data never changes after load) ---

const pathCache = new WeakMap<object, Path[]>();

function pushGeometryPaths(g: Geometry | null, out: Position[][]): void {
  if (!g) return;
  switch (g.type) {
    case 'LineString':
      out.push(g.coordinates);
      break;
    case 'MultiLineString':
    case 'Polygon':
      out.push(...g.coordinates);
      break;
    case 'MultiPolygon':
      for (const poly of g.coordinates) out.push(...poly);
      break;
    case 'GeometryCollection':
      for (const sub of g.geometries) pushGeometryPaths(sub, out);
      break;
    default:
      break;
  }
}

/** Every line and polygon ring as a plain path, so outlines skip polygon tessellation. */
function toPaths(data: GeoJSON): Path[] {
  const cached = pathCache.get(data);
  if (cached) return cached;
  const raw: Position[][] = [];
  if (data.type === 'FeatureCollection') for (const f of data.features) pushGeometryPaths(f.geometry, raw);
  else if (data.type === 'Feature') pushGeometryPaths(data.geometry, raw);
  else pushGeometryPaths(data, raw);
  const paths = raw as unknown as DeckPosition[][]; // GeoJSON positions are [lng, lat] arrays
  pathCache.set(data, paths);
  return paths;
}

const labelCache = new WeakMap<City[], { charset: Set<string>; placed: Map<string, City[]> }>();

function labelData(cities: City[]) {
  let entry = labelCache.get(cities);
  if (!entry) {
    entry = { charset: labelCharacterSet(cities), placed: new Map() };
    labelCache.set(cities, entry);
  }
  return entry;
}

const labelSize = (c: City): number => (c.pop >= 5_000_000 ? 12 : 11);
const dotRadius = (c: City): number => Math.min(3.4, 1.1 + 0.55 * Math.log10(Math.max(1, c.pop / 20_000)));
const LABEL_GAP = 5; // px between dot edge and text
const MONO_ADVANCE = 0.6; // IBM Plex Mono advance width, em
const LABEL_PAD = 3; // px of clear space kept around each label box

/**
 * Greedy label placement: cities in descending population, each kept only if its dot + text box
 * (exact width, the font is monospaced) does not overlap an already kept one at the given zoom.
 */
export function declutterLabels(cities: City[], zoom: number, locale: Locale): City[] {
  const world = 512 * 2 ** zoom;
  const CELL = 128;
  const grid = new Map<number, [number, number, number, number][]>();
  const kept: City[] = [];
  const sorted = [...cities].sort((a, b) => b.pop - a.pop);
  for (const c of sorted) {
    const phi = (Math.max(-85, Math.min(85, c.lat)) * Math.PI) / 180;
    const x = ((c.lng + 180) / 360) * world;
    const y = (0.5 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / (2 * Math.PI)) * world;
    const r = dotRadius(c);
    const size = labelSize(c);
    const box: [number, number, number, number] = [
      x - r - LABEL_PAD,
      y - size * 0.7 - LABEL_PAD,
      x + r + LABEL_GAP + cityName(c, locale).length * MONO_ADVANCE * size + LABEL_PAD,
      y + size * 0.7 + LABEL_PAD,
    ];
    const gx0 = Math.floor(box[0] / CELL);
    const gx1 = Math.floor(box[2] / CELL);
    const gy0 = Math.floor(box[1] / CELL);
    const gy1 = Math.floor(box[3] / CELL);
    let free = true;
    for (let gx = gx0; gx <= gx1 && free; gx++) {
      for (let gy = gy0; gy <= gy1 && free; gy++) {
        for (const o of grid.get(gx * 1e6 + gy) ?? []) {
          if (box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1]) {
            free = false;
            break;
          }
        }
      }
    }
    if (!free) continue;
    kept.push(c);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gy = gy0; gy <= gy1; gy++) {
        const k = gx * 1e6 + gy;
        const cell = grid.get(k);
        if (cell) cell.push(box);
        else grid.set(k, [box]);
      }
    }
  }
  return kept;
}

/** Cities to label at this zoom: density filter (`citiesForZoom`) then decluttered, cached per integer zoom + locale. */
function placedCities(cities: City[], zoom: number, locale: Locale): City[] {
  const entry = labelData(cities);
  const band = labelBand(zoom);
  const key = `${band}:${locale}`;
  let list = entry.placed.get(key);
  if (!list) {
    // Placed for mid-level (band + 0.5): rare small overlaps just after a zoom step, never sparse.
    list = declutterLabels(citiesForZoom(cities, band), band + 0.5, locale);
    entry.placed.set(key, list);
  }
  return list;
}

const GRATICULE: Path[] = (() => {
  const lines: Path[] = [];
  for (let lng = -180; lng < 180; lng += 15) lines.push([[lng, -80], [lng, 80]]);
  for (let lat = -75; lat <= 75; lat += 15) lines.push([[-180, lat], [0, lat], [180, lat]]);
  return lines;
})();

/** Web Mercator's latitude limit: the ocean quad covers the whole projected world. */
const MERC_LAT = 85.0511;
const OCEAN_QUAD: Path[] = [[[-180, -MERC_LAT], [180, -MERC_LAT], [180, MERC_LAT], [-180, MERC_LAT]]];
/** On the globe the ocean must reach the poles (intermediate vertices keep the tessellation on the sphere). */
const OCEAN_GLOBE: Path[] = [[[-180, -90], [0, -90], [180, -90], [180, 90], [0, 90], [-180, 90]]];

const densityUrl = (): string => `${import.meta.env.BASE_URL}data/pop/density.png`;

export interface BasemapOptions {
  zoom: number;
  locale: Locale;
  showLabels: boolean;
  showDensity: boolean;
  bloc?: Record<string, [number, number, number]>;
  /** Globe projection: full-sphere ocean. */
  globe?: boolean;
}

export function buildBasemapLayers(b: Basemap, cities: City[], opts: BasemapOptions): Layer[] {
  const { zoom, locale, showLabels, showDensity, bloc, globe } = opts;
  const vis = basemapVisibility(zoom, b.detail);
  const lines = { widthUnits: 'pixels' as const, pickable: false };

  const tint = (id: string, data: Basemap['countries50'], visible: boolean): Layer =>
    new GeoJsonLayer({
      id,
      data,
      visible,
      stroked: false,
      filled: true,
      pickable: false,
      getFillColor: (f: Feature) => {
        const c = bloc?.[String(f.properties?.iso)];
        return c ? [c[0], c[1], c[2], TINT_ALPHA] : [0, 0, 0, 0];
      },
      updateTriggers: { getFillColor: JSON.stringify(bloc) },
    });

  const labelCities = placedCities(cities, zoom, locale);

  const layers: Layer[] = [
    // Opaque ocean under everything. Without it the canvas stays transparent there, faint basemap lines leave
    // pixels with tiny alpha, and the additive sim glow over them is un-premultiplied by the compositor into
    // bright fragments (the dashed "graticule" artefacts near Greenland).
    new SolidPolygonLayer<Path>({
      id: 'ocean',
      data: globe ? OCEAN_GLOBE : OCEAN_QUAD,
      getPolygon: (p) => p,
      getFillColor: globe ? BASEMAP_COLORS.oceanGlobe : BASEMAP_COLORS.ocean,
      pickable: false,
    }),
    new PathLayer<Path>({
      id: 'graticule',
      data: GRATICULE,
      getPath: (p) => p,
      getColor: BASEMAP_COLORS.graticule,
      getWidth: 0.5,
      ...lines,
    }),
    new GeoJsonLayer({
      id: 'land-50',
      data: b.land50,
      visible: !vis.detail10,
      stroked: false,
      getFillColor: BASEMAP_COLORS.land,
      pickable: false,
    }),
    new GeoJsonLayer({
      id: 'land-10',
      data: b.land10,
      visible: vis.detail10,
      stroked: false,
      getFillColor: BASEMAP_COLORS.land,
      pickable: false,
    }),
  ];

  if (showDensity) {
    layers.push(
      new BitmapLayer({
        id: 'density',
        image: densityUrl(),
        bounds: [-180, -90, 180, 90],
        _imageCoordinateSystem: COORDINATE_SYSTEM.LNGLAT,
        opacity: 0.55,
        pickable: false,
      }),
    );
  }
  if (bloc) layers.push(tint('tint-50', b.countries50, !vis.detail10), tint('tint-10', b.countries10, vis.detail10));

  layers.push(
    new GeoJsonLayer({
      id: 'urban',
      data: b.urban,
      visible: vis.urban,
      stroked: false,
      getFillColor: BASEMAP_COLORS.urban,
      pickable: false,
    }),
    new GeoJsonLayer({
      id: 'lakes',
      data: b.lakes,
      stroked: true,
      getFillColor: BASEMAP_COLORS.ocean,
      getLineColor: BASEMAP_COLORS.lakeEdge,
      getLineWidth: 0.5,
      lineWidthUnits: 'pixels',
      pickable: false,
    }),
    new PathLayer<Path>({
      id: 'rivers',
      data: toPaths(b.rivers),
      visible: vis.rivers,
      getPath: (p) => p,
      getColor: BASEMAP_COLORS.river,
      getWidth: 0.8,
      ...lines,
    }),
    new PathLayer<Path>({
      id: 'roads',
      data: toPaths(b.roads),
      visible: vis.roads,
      getPath: (p) => p,
      getColor: BASEMAP_COLORS.road,
      getWidth: 0.6,
      ...lines,
    }),
    new PathLayer<Path>({
      id: 'borders-50',
      data: toPaths(b.countries50),
      visible: !vis.detail10,
      getPath: (p) => p,
      getColor: BASEMAP_COLORS.border,
      getWidth: 0.6,
      ...lines,
    }),
    new PathLayer<Path>({
      id: 'borders-10',
      data: toPaths(b.countries10),
      visible: vis.detail10,
      getPath: (p) => p,
      getColor: BASEMAP_COLORS.border,
      getWidth: 0.6,
      ...lines,
    }),
    new PathLayer<Path>({
      id: 'coast-glow',
      data: toPaths(b.coast),
      getPath: (p) => p,
      getColor: BASEMAP_COLORS.coastGlow,
      getWidth: 3.5,
      ...lines,
    }),
    new PathLayer<Path>({
      id: 'coast',
      data: toPaths(b.coast),
      getPath: (p) => p,
      getColor: BASEMAP_COLORS.coast,
      getWidth: 0.8,
      ...lines,
    }),
    new ScatterplotLayer<City>({
      id: 'city-halo',
      data: labelCities,
      visible: showLabels,
      getPosition: (c) => [c.lng, c.lat],
      getRadius: (c) => dotRadius(c) * 3,
      getFillColor: BASEMAP_COLORS.cityHalo,
      radiusUnits: 'pixels',
      pickable: false,
    }),
    new ScatterplotLayer<City>({
      id: 'city-dots',
      data: labelCities,
      visible: showLabels,
      getPosition: (c) => [c.lng, c.lat],
      getRadius: dotRadius,
      getFillColor: BASEMAP_COLORS.cityDot,
      radiusUnits: 'pixels',
      pickable: false,
    }),
    new TextLayer<City>({
      id: 'city-labels',
      data: labelCities,
      visible: showLabels,
      getPosition: (c) => [c.lng, c.lat],
      getText: (c) => cityName(c, locale),
      getSize: labelSize,
      getColor: BASEMAP_COLORS.label,
      getPixelOffset: (c) => [dotRadius(c) + LABEL_GAP, 0],
      getTextAnchor: 'start',
      getAlignmentBaseline: 'center',
      fontFamily: MAP_FONT_FAMILY,
      fontWeight: MAP_FONT_WEIGHT,
      characterSet: labelData(cities).charset,
      fontSettings: { sdf: true, fontSize: 56, buffer: 8, radius: 14 },
      outlineWidth: 0.25,
      outlineColor: BASEMAP_COLORS.ocean,
      pickable: false,
      updateTriggers: { getText: locale },
    }),
  );

  return layers.map(withHorizon);
}
