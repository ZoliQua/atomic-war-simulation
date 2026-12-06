// Downloads Natural Earth GeoJSON layers into data-raw/ (skipped when present).
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson';
export const RAW_DIR = 'data-raw/naturalearth';
export const LAYERS = [
  'ne_50m_land',
  'ne_10m_land',
  'ne_50m_admin_0_countries',
  'ne_10m_admin_0_countries',
  'ne_10m_coastline',
  'ne_10m_lakes',
  'ne_10m_rivers_lake_centerlines',
  'ne_10m_urban_areas',
  'ne_10m_roads',
  'ne_10m_populated_places',
];

export async function fetchBasemap() {
  await mkdir(RAW_DIR, { recursive: true });
  for (const layer of LAYERS) {
    const dest = join(RAW_DIR, `${layer}.geojson`);
    if (existsSync(dest)) {
      console.log(`skip ${layer} (present)`);
      continue;
    }
    console.log(`download ${layer}`);
    const res = await fetch(`${BASE}/${layer}.geojson`);
    if (!res.ok) throw new Error(`${layer}: HTTP ${res.status}`);
    await writeFile(dest, Buffer.from(await res.arrayBuffer()));
  }
}
