// Orchestrator for `npm run data [-- --only=basemap|population]`.
import { fetchBasemap } from './fetch-basemap.mjs';
import { buildBasemap } from './build-basemap.mjs';

const only = process.argv.find((a) => a.startsWith('--only='))?.split('=')[1];
if (only && !['basemap', 'population'].includes(only)) {
  console.error(`unknown --only=${only} (expected basemap|population)`);
  process.exit(1);
}

if (!only || only === 'basemap') {
  await fetchBasemap();
  await buildBasemap();
}
if (!only || only === 'population') {
  console.log('population: not yet implemented, skipping');
}
