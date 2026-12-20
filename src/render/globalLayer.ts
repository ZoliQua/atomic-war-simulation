// Map of the schematic regional cooling (src/sim/global.ts): an equirectangular image over the whole Earth, drawn
// as a BitmapLayer above the basemap and below the simulation. Rebuilt only when its inputs change.
import { COORDINATE_SYSTEM, type Layer } from '@deck.gl/core';
import { BitmapLayer } from '@deck.gl/layers';
import type { FeatureCollection, GeoJSON, Geometry, Position } from 'geojson';
import { withHorizon } from './globe';

/** Grid size of the land mask and the cooling image (0.5°). */
export const GLOBAL_W = 720;
export const GLOBAL_H = 360;

/** Colour stops: local cooling in °C → RGBA. Cold blues to violet; under 1 °C transparent. */
export const COOLING_STOPS: readonly (readonly [number, readonly [number, number, number, number]])[] = [
  [0, [120, 180, 235, 0]],
  [1, [120, 180, 235, 0]],
  [3, [110, 165, 235, 60]],
  [6, [95, 125, 225, 115]],
  [12, [115, 90, 210, 165]],
  [20, [140, 80, 200, 200]],
];
export function coolingColor(c: number): [number, number, number, number] {
  const s = COOLING_STOPS;
  if (c <= s[0]![0]) return [...s[0]![1]] as [number, number, number, number];
  for (let i = 1; i < s.length; i++) {
    const [c1, k1] = s[i]!;
    if (c <= c1) {
      const [c0, k0] = s[i - 1]!;
      const u = (c - c0) / (c1 - c0);
      return [0, 1, 2, 3].map((j) => Math.round(k0[j]! + u * (k1[j]! - k0[j]!))) as [number, number, number, number];
    }
  }
  return [...s[s.length - 1]![1]] as [number, number, number, number];
}

/** RGBA pixels for a global-mean cooling `globalC` (°C) spread by the normalised regional grid. */
export function coolingPixels(grid: Float32Array, globalC: number): Uint8ClampedArray {
  const px = new Uint8ClampedArray(grid.length * 4);
  for (let i = 0; i < grid.length; i++) {
    const k = coolingColor(globalC * grid[i]!);
    px[i * 4] = k[0];
    px[i * 4 + 1] = k[1];
    px[i * 4 + 2] = k[2];
    px[i * 4 + 3] = k[3];
  }
  return px;
}

function ring(ctx: CanvasRenderingContext2D, pts: Position[]): void {
  pts.forEach((p, i) => {
    const x = ((p[0]! + 180) / 360) * GLOBAL_W;
    const y = ((90 - p[1]!) / 180) * GLOBAL_H;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

/**
 * 1 for land cells, rasterised from Natural Earth land polygons (browser only: uses a 2D canvas). The data files are
 * GeometryCollections despite their FeatureCollection type, so any GeoJSON object is accepted.
 */
export function landMask(land: FeatureCollection | GeoJSON): Uint8Array {
  const canvas = document.createElement('canvas');
  canvas.width = GLOBAL_W;
  canvas.height = GLOBAL_H;
  const ctx = canvas.getContext('2d');
  const mask = new Uint8Array(GLOBAL_W * GLOBAL_H);
  if (!ctx) return mask;
  ctx.fillStyle = '#fff';
  const draw = (g: Geometry): void => {
    if (g.type === 'Polygon') {
      ctx.beginPath();
      g.coordinates.forEach((r) => ring(ctx, r));
      ctx.fill('evenodd');
    } else if (g.type === 'MultiPolygon') {
      for (const poly of g.coordinates) {
        ctx.beginPath();
        poly.forEach((r) => ring(ctx, r));
        ctx.fill('evenodd');
      }
    } else if (g.type === 'GeometryCollection') g.geometries.forEach(draw);
  };
  const visit = (o: GeoJSON): void => {
    if (o.type === 'FeatureCollection') o.features.forEach(visit);
    else if (o.type === 'Feature') {
      if (o.geometry) draw(o.geometry);
    } else draw(o);
  };
  visit(land as GeoJSON);
  const img = ctx.getImageData(0, 0, GLOBAL_W, GLOBAL_H).data;
  for (let i = 0; i < mask.length; i++) mask[i] = img[i * 4 + 3]! > 127 ? 1 : 0;
  return mask;
}

/** The cooling image as a layer (a fresh canvas per change, so deck.gl uploads it again). */
export function buildGlobalLayer(pixels: Uint8ClampedArray): Layer {
  const canvas = document.createElement('canvas');
  canvas.width = GLOBAL_W;
  canvas.height = GLOBAL_H;
  canvas.getContext('2d')?.putImageData(new ImageData(pixels as Uint8ClampedArray<ArrayBuffer>, GLOBAL_W, GLOBAL_H), 0, 0);
  return withHorizon(
    new BitmapLayer({
      id: 'global-cooling',
      image: canvas,
      bounds: [-180, -90, 180, 90],
      _imageCoordinateSystem: COORDINATE_SYSTEM.LNGLAT,
      pickable: false,
      // Lies on the same surface as the land: without this it loses the depth test on the globe.
      parameters: { depthCompare: 'always' },
    }),
  );
}
