import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles/main.css';
import { loadBasemap, loadCities } from './data/basemap';
import { getLocale, onLocaleChange, setLocale, LOCALES, type Locale, type LocalizedText } from './i18n';
import { createDeck } from './render/deck';
import { basemapLodKey, buildBasemapLayers, loadMapFonts } from './render/basemapLayers';
import type { Layer } from '@deck.gl/core';
import type { DeckHandle } from './render/deck';
import { buildSimLayers, newDetonationYieldKt } from './render/simLayers';
import { CameraDirector } from './render/camera';
import { createFx, detonationFx } from './render/fx';
import { Player } from './player';
import { expandScenario } from './sim/expand';
import { computeState } from './sim/timeline';
import type { LngLat } from './sim/geo';
import type { CasualtyResult, Scenario, Target } from './sim/types';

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
  let base: Layer[] = [];
  let extra: () => Layer[] = () => [];
  const render = (force: boolean) => {
    const { zoom } = map.getViewState();
    const key = basemapLodKey(zoom);
    if (!force && key === lodKey) return;
    lodKey = key;
    base = buildBasemapLayers(basemap, cities, {
      zoom,
      locale: getLocale(),
      showLabels: true,
      showDensity: params.has('density'),
    });
    map.setLayers([...base, ...extra()]);
  };
  map.onViewStateChange(() => render(false));
  onLocaleChange(() => render(true));
  render(true);

  if (params.has('demo')) {
    extra = startDemo(map, mapEl, root, params, () => base);
  }

  if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__map = map;
}

// DEV HARNESS – replaced in Task 14
// ?demo=1[&n=3000][&q=normal][&t=sec][&speed=60]: synthetic salvoes between real city pairs, driven at 60× by rAF.
function startDemo(map: DeckHandle, mapEl: HTMLElement, root: HTMLElement, params: URLSearchParams, base: () => Layer[]): () => Layer[] {
  const n = Number(params.get('n') ?? 3000);
  const quality = params.get('q') === 'normal' ? 'normal' : 'high';
  const T = (en: string): LocalizedText => ({ en, de: en, hu: en });
  const tg = (name: string, at: LngLat): Target => ({ at, name: T(name) });
  const usT = [tg('Washington', [-77.04, 38.9]), tg('New York', [-74.0, 40.71]), tg('Chicago', [-87.63, 41.88]), tg('Los Angeles', [-118.24, 34.05]), tg('Seattle', [-122.33, 47.61]), tg('Minot', [-101.3, 48.4]), tg('Honolulu', [-157.86, 21.31]), tg('Anchorage', [-149.9, 61.22])];
  const ruT = [tg('Moscow', [37.62, 55.76]), tg('St Petersburg', [30.31, 59.94]), tg('Novosibirsk', [82.93, 55.03]), tg('Vladivostok', [131.89, 43.12]), tg('Petropavlovsk', [158.65, 53.02]), tg('Anadyr', [177.5, 64.73])];
  const cnT = [tg('Beijing', [116.4, 39.9]), tg('Shanghai', [121.47, 31.23]), tg('Guangzhou', [113.26, 23.13])];
  const euT = [tg('London', [-0.13, 51.51]), tg('Paris', [2.35, 48.86]), tg('Berlin', [13.4, 52.52]), tg('Warsaw', [21.01, 52.23])];
  const usSilos: LngLat[] = [[-101.3, 48.4], [-111.2, 47.5], [-104.8, 41.1]];
  const ruSilos: LngLat[] = [[35.8, 54.0], [89.8, 55.3], [59.8, 51.0]];
  const cnSilos: LngLat[] = [[105.7, 39.0], [112.4, 34.6]];
  const share = (f: number) => Math.max(1, Math.round(n * f));
  const scenario: Scenario = {
    id: 'demo', type: 'fictional', year: 2030, title: T('Demo'), summary: T('Demo'),
    startUtc: '2030-01-01T00:00:00Z', durationSec: 4 * 3600, seed: 7,
    actors: [
      { id: 'east', name: T('East'), color: [255, 74, 46], countries: [], warheads: n },
      { id: 'west', name: T('West'), color: [255, 190, 96], countries: [], warheads: n },
      { id: 'pac', name: T('Pacific'), color: [255, 120, 70], countries: [], warheads: n },
    ],
    events: [
      { kind: 'camera', t: 0, center: [20, 35], zoom: 1.6, durationSec: 0 },
      { kind: 'salvo', t: 60, actor: 'east', carrier: 'icbm', from: ruSilos, targets: usT, count: share(0.3), yieldKt: [300, 800], burst: 'air', spreadSec: 240 },
      { kind: 'salvo', t: 90, actor: 'west', carrier: 'icbm', from: usSilos, targets: ruT, count: share(0.3), yieldKt: [300, 455], burst: 'surface', spreadSec: 240 },
      { kind: 'salvo', t: 120, actor: 'pac', carrier: 'icbm', from: cnSilos, targets: usT, count: share(0.12), yieldKt: 1000, burst: 'air', spreadSec: 200 },
      { kind: 'salvo', t: 150, actor: 'west', carrier: 'slbm', from: [[-170, 35], [175, 40]], targets: [...cnT, ...ruT.slice(3)], count: share(0.13), yieldKt: 100, burst: 'surface', spreadSec: 200 },
      { kind: 'salvo', t: 200, actor: 'east', carrier: 'srbm', from: [[20.5, 54.7], [30.3, 53.9]], targets: euT, count: share(0.15), yieldKt: [10, 50, 300], burst: 'air', spreadSec: 300 },
      { kind: 'camera', t: 1500, center: [10, 50], zoom: 3.2, durationSec: 4 },
    ],
  };
  const x = expandScenario(scenario);
  const zeros = new Float32Array(49);
  const casualties: CasualtyResult = { impacts: x.warheads.map((w) => ({ warheadId: w.id, deaths: 0, injured: 0, affected: 0, falloutDeathsByHour: zeros, falloutInjuredByHour: zeros })) };
  const actorColors = Object.fromEntries(scenario.actors.map((a) => [a.id, a.color]));
  const player = new Player(scenario.durationSec);
  player.speed = Number(params.get('speed') ?? 60) as Player['speed'];
  player.seek(Number(params.get('t') ?? 0));
  const camera = new CameraDirector(map, x.meta);
  const fx = createFx(root, mapEl);
  fx.setScanlines(quality === 'high');
  let sim: Layer[] = [];
  let prevT = player.t;
  let last = performance.now();
  let logAt = last;
  let maxInFlight = 0;
  const perfLog: string[] = [];
  let busy = 0;
  let frames = 0;
  const frame = (now: number) => {
    const t0 = performance.now();
    player.step((now - last) / 1000);
    last = now;
    const s = computeState(x, casualties, player.t);
    maxInFlight = Math.max(maxInFlight, s.inFlight.length);
    detonationFx(fx, newDetonationYieldKt(s, prevT), quality);
    prevT = player.t;
    camera.update(player.t);
    sim = buildSimLayers(s, { quality, show: { trajectories: true, rings: true, fallout: true }, actorColors, windOverrideDeg: scenario.windOverrideDeg });
    map.setLayers([...base(), ...sim]);
    busy += performance.now() - t0;
    frames++;
    if (now - logAt > 1000) {
      const m = (map.deck as unknown as { metrics: { cpuTimePerFrame: number; updateAttributesTime: number } }).metrics;
      const line =
        `[demo] fps=${Math.round((frames * 1000) / (now - logAt))} t=${player.t.toFixed(0)} inFlight=${s.inFlight.length} (max ${maxInFlight}) detonated=${s.detonated.length}/${x.warheads.length} sim=${(busy / frames).toFixed(1)}ms deck=${m.cpuTimePerFrame.toFixed(1)}ms attrs=${m.updateAttributesTime.toFixed(0)}ms/s`;
      perfLog.push(line);
      console.info(line);
      logAt = now;
      busy = 0;
      frames = 0;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  if (!params.has('paused')) player.play();
  (globalThis as Record<string, unknown>).__demo = { player, camera, fx, x, perfLog, map };
  return () => sim;
}

void boot();
