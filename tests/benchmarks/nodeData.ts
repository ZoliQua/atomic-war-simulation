// Node access to the real data in public/data (built by `npm run data`, never committed) for the published-study
// comparison. The app reads the same files over HTTP.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import type { FeatureCollection } from 'geojson';
import { buildCountryIndex, countryAt } from '../../src/data/countryLookup';
import { TILE_CELLS, type PopTile, type PopTileProvider } from '../../src/data/population';
import type { CasualtyOptions } from '../../src/sim/casualtyEngine';

const DATA = join(process.cwd(), 'public', 'data');

export const hasRealData = (): boolean => existsSync(join(DATA, 'pop', 'index.json')) && existsSync(join(DATA, 'basemap', 'countries-50m.json'));

export function fileTileProvider(): PopTileProvider {
  const index = JSON.parse(readFileSync(join(DATA, 'pop', 'index.json'), 'utf8')) as { tiles: string[] };
  const known = new Set(index.tiles);
  return {
    has: (key) => known.has(key),
    async get(key): Promise<PopTile | null> {
      if (!known.has(key)) return null;
      const raw = gunzipSync(readFileSync(join(DATA, 'pop', `${key}.bin.gz`)));
      if (raw.byteLength !== TILE_CELLS * TILE_CELLS * 4) throw new Error(`tile ${key}: unexpected size`);
      const [latIdx, lonIdx] = key.split('_').map(Number) as [number, number];
      const data = new Uint32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
      return { latIdx, lonIdx, data };
    },
  };
}

export function countryOptions(): CasualtyOptions {
  const index = buildCountryIndex(JSON.parse(readFileSync(join(DATA, 'basemap', 'countries-50m.json'), 'utf8')) as FeatureCollection);
  return { countryOf: (at) => countryAt(index, at) };
}

export interface CityRow {
  n: { en: string };
  lng: number;
  lat: number;
  pop: number;
}

export const loadCities = (): CityRow[] => JSON.parse(readFileSync(join(DATA, 'basemap', 'cities.json'), 'utf8')) as CityRow[];
