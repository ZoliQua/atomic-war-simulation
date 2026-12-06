// Converts raw Natural Earth GeoJSON into slim, simplified files in public/data/basemap/.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import mapshaper from 'mapshaper';
import { RAW_DIR } from './fetch-basemap.mjs';

const OUT = 'public/data/basemap';
// Brief default is 40%; urban/roads/coast are tuned lower to keep the total < 25 MB.
const simplifyCmd = (pct) => ['-simplify', `${pct}%`, 'keep-shapes'];

const countryProps = (p) => ({
  iso: p.ISO_A3 && p.ISO_A3 !== '-99' ? p.ISO_A3 : p.ADM0_A3,
  name_en: p.NAME_EN ?? p.NAME,
  name_de: p.NAME_DE ?? p.NAME_EN ?? p.NAME,
  name_hu: p.NAME_HU ?? p.NAME_EN ?? p.NAME,
});

// [raw layer, out file, simplify % (0 = none), property mapper (null = empty properties), filter]
const JOBS = [
  ['ne_50m_land', 'land-50m.json', 0, null],
  ['ne_10m_land', 'land-10m.json', 40, null],
  ['ne_50m_admin_0_countries', 'countries-50m.json', 0, countryProps],
  ['ne_10m_admin_0_countries', 'countries-10m.json', 40, countryProps],
  ['ne_10m_coastline', 'coast-10m.json', 25, null],
  ['ne_10m_lakes', 'lakes-10m.json', 40, null],
  ['ne_10m_rivers_lake_centerlines', 'rivers-10m.json', 40, null],
  ['ne_10m_urban_areas', 'urban-10m.json', 10, null],
  ['ne_10m_roads', 'roads-10m.json', 15, () => ({}), (p) => Number(p.scalerank) <= 6],
];

async function simplify(inFile, outFile, pct) {
  // Array form: paths are passed verbatim, no shell-style splitting.
  const cmd = ['-i', inFile, ...(pct ? simplifyCmd(pct) : []), '-o', outFile, 'format=geojson', 'precision=0.0001'];
  await mapshaper.runCommands(cmd);
}

export async function buildBasemap() {
  await mkdir(OUT, { recursive: true });
  const tmp = join('data-raw', 'tmp');
  await mkdir(tmp, { recursive: true });
  for (const [layer, outName, pct, mapProps, filter] of JOBS) {
    const raw = JSON.parse(await readFile(join(RAW_DIR, `${layer}.geojson`), 'utf8'));
    let features = raw.features;
    if (filter) features = features.filter((f) => filter(f.properties ?? {}));
    features = features.map((f) => ({
      type: 'Feature',
      properties: mapProps ? mapProps(f.properties ?? {}) : {},
      geometry: f.geometry,
    }));
    const slim = join(tmp, `${layer}.slim.json`);
    await writeFile(slim, JSON.stringify({ type: 'FeatureCollection', features }));
    await simplify(slim, join(OUT, outName), pct);
    console.log(`built ${outName}`);
  }

  const places = JSON.parse(await readFile(join(RAW_DIR, 'ne_10m_populated_places.geojson'), 'utf8'));
  const cities = places.features
    .filter((f) => f.geometry?.type === 'Point')
    .map((f) => {
      const p = f.properties ?? {};
      const en = p.NAME_EN ?? p.NAME;
      return {
        n: { en, de: p.NAME_DE || en, hu: p.NAME_HU || en },
        lng: Math.round(f.geometry.coordinates[0] * 1e4) / 1e4,
        lat: Math.round(f.geometry.coordinates[1] * 1e4) / 1e4,
        pop: Number(p.POP_MAX) || 0,
        rank: Number(p.SCALERANK) || 0,
      };
    });
  await writeFile(join(OUT, 'cities.json'), JSON.stringify(cities));
  console.log(`built cities.json (${cities.length})`);
}
