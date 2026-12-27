// Thin glue: runs computeCasualties off the main thread. Logic lives in src/sim/casualtyEngine.ts.
// The tile provider and the decoded tiles live as long as the worker, so a persistent session pays for a tile once.
import type { FeatureCollection } from 'geojson';
import { buildCountryIndex, countryAt, type CountryIndex } from '../data/countryLookup';
import { fetchTileProvider, type PopTile, type PopTileProvider } from '../data/population';
import { computeCasualties, type CasualtyOptions } from '../sim/casualtyEngine';
import type { LngLat } from '../sim/geo';
import type { ExpandedScenario, Scenario } from '../sim/types';
import type { CasualtyRequest, CasualtyResponse } from './protocol';

interface WorkerScope {
  onmessage: ((e: MessageEvent<CasualtyRequest>) => void) | null;
  postMessage(msg: CasualtyResponse, options?: StructuredSerializeOptions): void;
}
const scope = self as unknown as WorkerScope;

let provider: Promise<PopTileProvider> | null = null;
/** The engine reads only `windOverrideDeg` (none: a single-shot estimate uses the standard wind). */
const bareScenario = {} as Scenario;
const tileCache = new Map<string, PopTile | null>();

/** The basemap's admin-0 polygons (same file as the map's, so usually from the browser cache): ground-zero countries. */
let countries: Promise<CountryIndex> | null = null;
async function loadCountries(): Promise<CountryIndex> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/basemap/countries-50m.json`);
  if (!res.ok) throw new Error(`countries: failed to load (${res.status})`);
  return buildCountryIndex((await res.json()) as FeatureCollection);
}
async function casualtyOptions(): Promise<CasualtyOptions> {
  countries ??= loadCountries();
  const index = await countries;
  const memo = new Map<string, string | null>();
  return {
    countryOf(at: LngLat) {
      const key = `${at[0]},${at[1]}`;
      if (!memo.has(key)) memo.set(key, countryAt(index, at));
      return memo.get(key)!;
    },
  };
}

scope.onmessage = async (e) => {
  const req = e.data;
  try {
    provider ??= fetchTileProvider(`${import.meta.env.BASE_URL}data/pop/`);
    const p = await provider;
    if (req.type === 'run') {
      const opts = await casualtyOptions();
      const result = await computeCasualties(req.expanded, p, (f) => scope.postMessage({ type: 'progress', id: req.id, f }), tileCache, opts);
      const buffers = new Set<ArrayBuffer>();
      for (const i of result.impacts) {
        buffers.add(i.falloutDeathsByHour.buffer as ArrayBuffer);
        buffers.add(i.falloutInjuredByHour.buffer as ArrayBuffer);
      }
      scope.postMessage({ type: 'done', id: req.id, result }, { transfer: [...buffers] });
    } else {
      const one: ExpandedScenario = { scenario: bareScenario, warheads: [req.warhead], meta: [] };
      const r = await computeCasualties(one, p, undefined, tileCache);
      const i = r.impacts[0]!;
      scope.postMessage({ type: 'estimate', id: req.id, deaths: i.deaths + i.falloutDeathsByHour.at(-1)!, injured: i.injured + i.falloutInjuredByHour.at(-1)! });
    }
  } catch (err) {
    provider = null; // allow a retry to reload the index
    countries = null;
    scope.postMessage({ type: 'error', id: req.id, message: err instanceof Error ? err.message : String(err) });
  }
};
