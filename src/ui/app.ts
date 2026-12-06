import type { Layer } from '@deck.gl/core';
import { loadBasemap, loadCities, type Basemap, type City } from '../data/basemap';
import { fmtNumber, getLocale, onLocaleChange, t } from '../i18n';
import { Player } from '../player';
import { basemapLodKey, buildBasemapLayers, loadMapFonts } from '../render/basemapLayers';
import { CameraDirector } from '../render/camera';
import { createDeck } from '../render/deck';
import { createFx, detonationFx } from '../render/fx';
import { buildSimLayers, newDetonationYieldKt, resetSimLayerCaches, type SimLayerOptions } from '../render/simLayers';
import { getScenario } from '../scenarios';
import { expandScenario } from '../sim/expand';
import { computeState } from '../sim/timeline';
import type { CasualtyResult, ExpandedScenario, Scenario } from '../sim/types';
import { runCasualtiesInWorker, type CasualtyRun } from '../workers/casualtyClient';
import { h } from './dom';
import { createTimelineBar } from './timelineBar';
import { createTopBar, type Quality } from './topBar';

export interface AppHandle {
  /** Loads a scenario from the registry, computes its casualties in the worker, then starts playback. */
  loadScenario(id: string): Promise<void>;
  destroy(): void;
}

/**
 * On every locale change, re-renders the frame at the player's current time. It never seeks or
 * pauses, so playback continues through a language switch. Returns an unsubscribe.
 */
export function bindLocaleRerender(player: Pick<Player, 't'>, render: (t: number) => void): () => void {
  return onLocaleChange(() => render(player.t));
}

/** Largest forward step of one playback frame (600× speed × 1 s step cap); bigger jumps are seeks and get no screen flash. */
const MAX_FRAME_STEP_SEC = 600;
// Layer toggles arrive with the side panels (Task 15); until then everything is shown.
const SHOW: SimLayerOptions['show'] = { trajectories: true, rings: true, fallout: true };

interface Loaded {
  scenario: Scenario;
  x: ExpandedScenario;
  casualties: CasualtyResult | null;
  player: Player;
  camera: CameraDirector;
  actorColors: Record<string, [number, number, number]>;
  unbind: () => void;
}

type OverlayState = { kind: 'loading' } | { kind: 'computing'; f: number } | { kind: 'error' } | null;

export function startApp(root: HTMLElement): AppHandle {
  let quality: Quality = 'high';
  let audio = false;

  // ---- layout (spec §8.5): top bar / left panel · map · right panel / timeline
  root.classList.add('shell');
  const topBar = createTopBar({
    getQuality: () => quality,
    onQuality: (q) => {
      quality = q;
      fx.setScanlines(q === 'high');
      dirty = true;
    },
    getAudio: () => audio,
    // Audio output arrives in Task 16; the toggle only records the choice for now.
    onAudio: (on) => {
      audio = on;
    },
  });
  const left = h('aside', 'panel panel-left');
  const right = h('aside', 'panel panel-right');
  const mapEl = h('div', 'map');
  const ovText = h('div', 'ov-text');
  const ovFill = h('div', 'ov-fill');
  const overlay = h('div', 'overlay', { role: 'status', 'aria-live': 'polite' }, [
    h('div', 'ov-box', {}, [ovText, h('div', 'ov-bar', {}, [ovFill])]),
  ]);
  const stage = h('main', 'stage', {}, [mapEl, overlay]);
  const timeline = createTimelineBar();
  root.append(topBar.el, left, stage, right, timeline.el);

  const map = createDeck(mapEl);
  const fx = createFx(root, mapEl);
  fx.setScanlines(quality === 'high');

  // ---- overlay
  let overlayState: OverlayState = { kind: 'loading' };
  const paintOverlay = () => {
    const s = overlayState;
    overlay.hidden = s === null;
    if (!s) return;
    overlay.classList.toggle('is-error', s.kind === 'error');
    if (s.kind === 'loading') ovText.textContent = t('app.loading');
    else if (s.kind === 'error') ovText.textContent = t('app.error');
    else ovText.textContent = t('app.computing', { pct: fmtNumber(s.f, { style: 'percent' }) });
    ovFill.style.transform = `scaleX(${s.kind === 'computing' ? s.f : s.kind === 'error' ? 0 : 1})`;
  };
  const setOverlay = (s: OverlayState) => {
    overlayState = s;
    paintOverlay();
  };
  paintOverlay();

  // ---- layers
  let basemap: Basemap | null = null;
  let cities: City[] = [];
  let lodKey = '';
  let base: Layer[] = [];
  let sim: Layer[] = [];
  const pushLayers = () => map.setLayers([...base, ...sim]);
  /** Rebuilds the basemap when the zoom LOD bucket changes (or when forced); returns whether it did. */
  const rebuildBase = (force: boolean): boolean => {
    if (!basemap) return false;
    const { zoom } = map.getViewState();
    const key = basemapLodKey(zoom);
    if (!force && key === lodKey) return false;
    lodKey = key;
    base = buildBasemapLayers(basemap, cities, { zoom, locale: getLocale(), showLabels: true, showDensity: false });
    return true;
  };
  map.onViewStateChange(() => {
    if (rebuildBase(false)) pushLayers();
  });
  Promise.all([loadBasemap(), loadCities(), loadMapFonts()])
    .then(([b, c]) => {
      basemap = b;
      cities = c;
      rebuildBase(true);
      pushLayers();
      if (overlayState?.kind === 'loading') setOverlay(null);
    })
    .catch((err: unknown) => {
      console.error(err);
      setOverlay({ kind: 'error' });
    });

  // ---- frame loop: renders only when the player emitted (step/seek/play/speed) or something else changed
  let cur: Loaded | null = null;
  let run: CasualtyRun | null = null;
  let loadToken = 0;
  let dirty = false;
  let prevT = 0;

  const perf = import.meta.env.DEV && new URLSearchParams(location.search).has('perf') ? createPerfReadout(stage) : null;

  function renderAt(tNow: number): void {
    if (!cur) return;
    const t0 = perf ? performance.now() : 0;
    const s = computeState(cur.x, cur.casualties, tNow);
    topBar.update(s, cur.scenario);
    timeline.update();
    cur.camera.update(tNow);
    if (cur.player.playing && tNow - prevT <= MAX_FRAME_STEP_SEC) detonationFx(fx, newDetonationYieldKt(s, prevT), quality);
    prevT = tNow;
    sim = buildSimLayers(s, { quality, show: SHOW, actorColors: cur.actorColors, windOverrideDeg: cur.scenario.windOverrideDeg });
    pushLayers();
    if (perf) perf.sample(performance.now() - t0, s.inFlight.length);
  }

  let last = performance.now();
  let raf = 0;
  const frame = (now: number) => {
    const dt = (now - last) / 1000;
    last = now;
    if (cur) {
      cur.player.step(dt);
      if (dirty) {
        dirty = false;
        renderAt(cur.player.t);
      }
    }
    perf?.frame(now);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  // ---- locale: chrome strings and basemap labels here; the sim frame via bindLocaleRerender (registered later, runs after)
  const offChrome = onLocaleChange((l) => {
    document.documentElement.lang = l;
    document.title = t('app.title');
    topBar.relabel();
    timeline.relabel();
    paintOverlay();
    if (rebuildBase(true)) pushLayers();
  });
  document.documentElement.lang = getLocale();
  document.title = t('app.title');

  async function loadScenario(id: string): Promise<void> {
    const scenario = getScenario(id);
    if (!scenario) throw new Error(`Unknown scenario id: "${id}"`);
    const token = ++loadToken;
    run?.cancel();
    cur?.unbind();

    resetSimLayerCaches();
    const x = expandScenario(scenario);
    const player = new Player(scenario.durationSec);
    const offPlayer = player.on(() => {
      dirty = true;
    });
    const offLocale = bindLocaleRerender(player, renderAt);
    cur = {
      scenario,
      x,
      casualties: null,
      player,
      camera: new CameraDirector(map, x.meta),
      actorColors: Object.fromEntries(scenario.actors.map((a) => [a.id, a.color])),
      unbind: () => {
        offPlayer();
        offLocale();
      },
    };
    prevT = 0;
    timeline.setScenario(player, scenario.durationSec, x.warheads.map((w) => w.detT));
    timeline.setEnabled(false);
    setOverlay({ kind: 'computing', f: 0 });
    dirty = true;

    const thisRun = runCasualtiesInWorker(x);
    run = thisRun;
    thisRun.onProgress((f) => {
      if (token === loadToken) setOverlay({ kind: 'computing', f });
    });
    let result: CasualtyResult;
    try {
      result = await thisRun.promise;
    } catch (err) {
      if (token !== loadToken) return; // superseded by a newer load
      setOverlay({ kind: 'error' });
      throw err;
    }
    if (token !== loadToken) return;
    run = null;
    cur.casualties = result;
    setOverlay(null);
    timeline.setEnabled(true);
    dirty = true;
    player.play();
  }

  return {
    loadScenario,
    destroy() {
      cancelAnimationFrame(raf);
      run?.cancel();
      cur?.unbind();
      offChrome();
      timeline.destroy();
      fx.destroy();
      map.destroy();
      root.replaceChildren();
      root.classList.remove('shell');
    },
  };
}

/** DEV-only `?perf` readout: frames per second, sim+layer build time and objects in flight, refreshed once a second. */
function createPerfReadout(parent: HTMLElement) {
  const el = h('div', 'perf');
  parent.append(el);
  let frames = 0;
  let busy = 0;
  let renders = 0;
  let inFlight = 0;
  let windowStart = performance.now();
  return {
    sample(ms: number, n: number) {
      busy += ms;
      renders++;
      inFlight = n;
    },
    frame(now: number) {
      frames++;
      if (now - windowStart < 1000) return;
      el.textContent = `${Math.round((frames * 1000) / (now - windowStart))} fps · ${(renders ? busy / renders : 0).toFixed(1)} ms · ${inFlight}`;
      frames = 0;
      busy = 0;
      renders = 0;
      windowStart = now;
    },
  };
}
