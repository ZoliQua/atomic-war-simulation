import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles/main.css';
import { loadBasemap, loadCities } from './data/basemap';
import { getLocale, onLocaleChange, setLocale, LOCALES, type Locale } from './i18n';
import { createDeck } from './render/deck';
import { basemapLodKey, buildBasemapLayers, loadMapFonts } from './render/basemapLayers';

async function boot(): Promise<void> {
  const params = new URLSearchParams(location.search);
  // Temporary until the top-bar language switch exists (Task 14): ?lang=hu
  const lang = params.get('lang');
  if (lang && (LOCALES as readonly string[]).includes(lang)) setLocale(lang as Locale);

  const root = document.getElementById('app')!;
  const mapEl = document.createElement('div');
  mapEl.className = 'map';
  root.append(mapEl);

  const map = createDeck(mapEl, { logFps: params.has('fps') });
  const [basemap, cities] = await Promise.all([loadBasemap(), loadCities(), loadMapFonts()]);

  let lodKey = '';
  const render = (force: boolean) => {
    const { zoom } = map.getViewState();
    const key = basemapLodKey(zoom);
    if (!force && key === lodKey) return;
    lodKey = key;
    map.setLayers(
      buildBasemapLayers(basemap, cities, {
        zoom,
        locale: getLocale(),
        showLabels: true,
        showDensity: params.has('density'),
      }),
    );
  };
  map.onViewStateChange(() => render(false));
  onLocaleChange(() => render(true));
  render(true);

  if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__map = map;
}

void boot();
