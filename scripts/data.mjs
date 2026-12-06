// Orchestrator for `npm run data [-- --only=basemap|population]`.
import { fetchBasemap } from './fetch-basemap.mjs';
import { buildBasemap } from './build-basemap.mjs';
import { fetchPopulation } from './fetch-population.mjs';
import { buildPopulation } from './build-population.mjs';

const only = process.argv.find((a) => a.startsWith('--only='))?.split('=')[1];

async function main() {
  if (only && !['basemap', 'population'].includes(only)) {
    throw new Error(`unknown --only=${only} (expected basemap|population)`);
  }
  if (!only || only === 'basemap') {
    await fetchBasemap();
    await buildBasemap();
  }
  if (!only || only === 'population') {
    const tif = await fetchPopulation();
    await buildPopulation(tif);
  }
}

main().catch((err) => {
  console.error(`data: ${err?.message ?? err}`);
  process.exitCode = 1;
});
