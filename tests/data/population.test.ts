import { describe, expect, it, vi } from 'vitest';
import { gzipSync } from 'node:zlib';
import { cellAreaKm2, haversineKm } from '../../src/sim/geo';
import {
  CELL_DEG,
  cellCenter,
  cellIndex,
  localDensity,
  fetchTileProvider,
  memoryTileProvider,
  tileKeyFor,
  tilesInRadius,
} from '../../src/data/population';
import { tileWithOne } from '../fixtures/population';

describe('tile keys', () => {
  it('computes keys and clamps at the edges', () => {
    expect(tileKeyFor(19.04, 47.5)).toBe('27_39');
    expect(tileKeyFor(180, 90)).toBe('35_71');
    expect(tileKeyFor(-180, -90)).toBe('0_0');
  });

  it('maps a coordinate to a cell whose centre is within a cell of it', () => {
    const t = tileWithOne(27, 39, 19.04, 47.5, 1000);
    const idx = cellIndex(t, 19.04, 47.5);
    expect(t.data[idx]).toBe(1000);
    expect(haversineKm(cellCenter(t, idx), [19.04, 47.5])).toBeLessThan(0.7);
  });
});

describe('tilesInRadius', () => {
  it('wraps longitudes across the antimeridian', () => {
    expect(tilesInRadius([179.9, 0], 30)).toEqual(expect.arrayContaining(['18_71', '18_0']));
  });
  it('clamps at the poles and covers all longitudes there', () => {
    const keys = tilesInRadius([10, 89.9], 200);
    expect(keys.every((k) => Number(k.split('_')[0]) <= 35)).toBe(true);
    expect(keys.filter((k) => k.startsWith('35_'))).toHaveLength(72);
  });
  it('returns one tile for a small radius inside a tile', () => {
    expect(tilesInRadius([19.04, 47.5], 5)).toEqual(['27_39']);
  });
});

describe('providers', () => {
  it('memoryTileProvider answers has/get', async () => {
    const t = tileWithOne(27, 39, 19.04, 47.5, 5);
    const p = memoryTileProvider([t]);
    expect(p.has('27_39')).toBe(true);
    expect(p.has('0_0')).toBe(false);
    expect(await p.get('27_39')).toBe(t);
    expect(await p.get('0_0')).toBeNull();
  });

  it('fetchTileProvider decodes, caches, and never fetches unknown keys', async () => {
    const src = tileWithOne(1, 2, -170, -80, 42);
    const gz = gzipSync(Buffer.from(src.data.buffer));
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('index.json')) {
        return new Response(JSON.stringify({ cellDeg: 1 / 120, tileDeg: 5, tiles: ['1_2'], total: 42, source: 'x' }));
      }
      return new Response(new Uint8Array(gz));
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      const p = await fetchTileProvider('/data/pop/');
      expect(p.has('1_2')).toBe(true);
      expect(p.has('9_9')).toBe(false);
      const [a, b] = await Promise.all([p.get('1_2'), p.get('1_2')]);
      expect(a).toBe(b);
      expect(a!.data[cellIndex(a!, -170, -80)]).toBe(42);
      expect(await p.get('9_9')).toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(2); // index + one tile
      expect(fetchMock.mock.calls[1]![0]).toBe('/data/pop/1_2.bin.gz');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('localDensity', () => {
  it('is the ground-zero cell population per km² of the cell', async () => {
    const t = tileWithOne(27, 39, 19.04, 47.5, 1000);
    const d = await localDensity(memoryTileProvider([t]), [19.04, 47.5]);
    const lat = cellCenter(t, cellIndex(t, 19.04, 47.5))[1];
    expect(d).toBeCloseTo(1000 / cellAreaKm2(lat, CELL_DEG), 6);
    expect(d).toBeGreaterThan(1000 / 0.6);
  });
  it('is zero where no tile exists (unpopulated)', async () => {
    expect(await localDensity(memoryTileProvider([]), [-30, 0])).toBe(0);
  });
});
