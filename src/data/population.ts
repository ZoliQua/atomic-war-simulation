import { cellAreaKm2, type LngLat } from '../sim/geo';

/** Cell size in degrees (GHSL 30 arc-seconds). */
export const CELL_DEG = 1 / 120;
/** Tile size in degrees. */
export const TILE_DEG = 5;
/** Cells per tile side (600). */
export const TILE_CELLS = Math.round(TILE_DEG / CELL_DEG);

const LAT_TILES = 180 / TILE_DEG; // 36
const LON_TILES = 360 / TILE_DEG; // 72
const KM_PER_DEG = 111.195;

export interface PopTile {
  latIdx: number;
  lonIdx: number;
  /** TILE_CELLS x TILE_CELLS people per cell, row 0 = northern edge. */
  data: Uint32Array;
}

export interface PopTileProvider {
  has(key: string): boolean;
  get(key: string): Promise<PopTile | null>;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export const tileKey = (latIdx: number, lonIdx: number): string => `${latIdx}_${lonIdx}`;

export function tileKeyFor(lng: number, lat: number): string {
  const latIdx = clamp(Math.floor((lat + 90) / TILE_DEG), 0, LAT_TILES - 1);
  const lonIdx = clamp(Math.floor((lng + 180) / TILE_DEG), 0, LON_TILES - 1);
  return tileKey(latIdx, lonIdx);
}

/** Index into `tile.data` of the cell containing (lng, lat); coordinates outside the tile clamp to its edge. */
export function cellIndex(tile: PopTile, lng: number, lat: number): number {
  const west = tile.lonIdx * TILE_DEG - 180;
  const north = (tile.latIdx + 1) * TILE_DEG - 90;
  const col = clamp(Math.floor((lng - west) / CELL_DEG), 0, TILE_CELLS - 1);
  const row = clamp(Math.floor((north - lat) / CELL_DEG), 0, TILE_CELLS - 1);
  return row * TILE_CELLS + col;
}

export function cellCenter(tile: PopTile, idx: number): LngLat {
  const row = Math.floor(idx / TILE_CELLS);
  const col = idx % TILE_CELLS;
  const west = tile.lonIdx * TILE_DEG - 180;
  const north = (tile.latIdx + 1) * TILE_DEG - 90;
  return [west + (col + 0.5) * CELL_DEG, north - (row + 0.5) * CELL_DEG];
}

/** Keys of all tiles that may intersect the circle (conservative bounding box; wraps longitude, clamps poles). */
export function tilesInRadius(center: LngLat, radiusKm: number): string[] {
  const dLat = radiusKm / KM_PER_DEG;
  const minLat = Math.max(-90, center[1] - dLat);
  const maxLat = Math.min(90, center[1] + dLat);
  const latLo = clamp(Math.floor((minLat + 90) / TILE_DEG), 0, LAT_TILES - 1);
  const latHi = clamp(Math.floor((maxLat + 90) / TILE_DEG), 0, LAT_TILES - 1);

  const poleward = Math.max(Math.abs(minLat), Math.abs(maxLat));
  const cosLat = Math.cos((poleward * Math.PI) / 180);
  const dLng = center[1] - dLat <= -90 || center[1] + dLat >= 90 || cosLat < 1e-6 ? 180 : radiusKm / (KM_PER_DEG * cosLat);

  const lonIdxs: number[] = [];
  if (dLng >= 180) {
    for (let i = 0; i < LON_TILES; i++) lonIdxs.push(i);
  } else {
    const first = Math.floor((center[0] - dLng + 180) / TILE_DEG);
    const last = Math.floor((center[0] + dLng + 180) / TILE_DEG);
    const seen = new Set<number>();
    for (let i = first; i <= last; i++) seen.add(((i % LON_TILES) + LON_TILES) % LON_TILES);
    lonIdxs.push(...seen);
  }

  const keys: string[] = [];
  for (let la = latLo; la <= latHi; la++) for (const lo of lonIdxs) keys.push(tileKey(la, lo));
  return keys;
}

export function memoryTileProvider(tiles: PopTile[]): PopTileProvider {
  const map = new Map(tiles.map((t) => [tileKey(t.latIdx, t.lonIdx), t]));
  return {
    has: (key) => map.has(key),
    get: async (key) => map.get(key) ?? null,
  };
}

/** People per km² in the ~1 km GHSL cell containing `at`; 0 where no tile exists (no population). */
export async function localDensity(provider: PopTileProvider, at: LngLat): Promise<number> {
  const key = tileKeyFor(at[0], at[1]);
  if (!provider.has(key)) return 0;
  const tile = await provider.get(key);
  if (!tile) return 0;
  const idx = cellIndex(tile, at[0], at[1]);
  return tile.data[idx]! / cellAreaKm2(cellCenter(tile, idx)[1], CELL_DEG);
}

interface PopIndex {
  cellDeg: number;
  tileDeg: number;
  tiles: string[];
  total: number;
  source: string;
}

async function gunzip(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

export async function fetchTileProvider(baseUrl: string): Promise<PopTileProvider> {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const indexRes = await fetch(`${base}index.json`);
  if (!indexRes.ok) throw new Error(`population: failed to load index.json (${indexRes.status})`);
  const index = (await indexRes.json()) as PopIndex;
  const known = new Set(index.tiles);
  const cache = new Map<string, Promise<PopTile | null>>();

  async function load(key: string): Promise<PopTile | null> {
    const res = await fetch(`${base}${key}.bin.gz`);
    if (!res.ok) throw new Error(`population: failed to load tile ${key} (${res.status})`);
    let buf = await res.arrayBuffer();
    // A server may already have removed the gzip layer (Content-Encoding); only decompress when still gzipped.
    const head = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
    if (head[0] === 0x1f && head[1] === 0x8b) buf = await gunzip(buf);
    if (buf.byteLength !== TILE_CELLS * TILE_CELLS * 4) throw new Error(`population: tile ${key} has unexpected size`);
    const [latIdx, lonIdx] = key.split('_').map(Number) as [number, number];
    return { latIdx, lonIdx, data: new Uint32Array(buf) };
  }

  return {
    has: (key) => known.has(key),
    get(key) {
      if (!known.has(key)) return Promise.resolve(null);
      let p = cache.get(key);
      if (!p) {
        p = load(key);
        cache.set(key, p);
        p.catch(() => cache.delete(key)); // allow retry after a failure
      }
      return p;
    },
  };
}
