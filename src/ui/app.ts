import type { Layer } from '@deck.gl/core';
import { loadBasemapCore, loadBasemapDetail, loadCities, type Basemap, type City } from '../data/basemap';
import { fetchTileProvider, localDensity, type PopTileProvider } from '../data/population';
import { fmtNumber, getLocale, loc, onLocaleChange, t, type LocalizedText } from '../i18n';
import { Player } from '../player';
import { basemapLodKey, buildBasemapLayers, loadMapFonts } from '../render/basemapLayers';
import { CameraDirector } from '../render/camera';
import { createDeck } from '../render/deck';
import { onNearSide } from '../render/globe';
import { destination } from '../sim/geo';
import { createFx, detonationFx } from '../render/fx';
import { buildSimLayers, newDetonationYieldKt, resetSimLayerCaches, type SimLayerOptions } from '../render/simLayers';
import { blocTint, getScenario, loadFilter, SCENARIOS, startupScenarioId } from '../scenarios';
import { applyVariant, DEFAULT_VARIANT, isDefaultVariant, normalizeVariant, variantBase, type Variant } from '../scenarios/variant';
import { getCrisis } from '../decision/crises';
import { LEVELS } from '../decision/ladder';
import { expandScenario } from '../sim/expand';
import { nextEventTime } from '../sim/nextEvent';
import { burnedPopAt, computeState, countryTotalsAt, falloutLaterAt, statsAt } from '../sim/timeline';
import type { CasualtyResult, ExpandedScenario, Scenario, Stats } from '../sim/types';
import { runCasualtiesInWorker, type CasualtyRun } from '../workers/casualtyClient';
import { createAudio, isPlaybackStep, readAudioPref, writeAudioPref } from './audio';
import { createCaptions } from './captions';
import { createDetailPopup, nearestCopy, pickDetonation, PICK_PX } from './detailPopup';
import { h, setAttr } from './dom';
import { createEventLog } from './eventLog';
import { createFollowCamera } from './followCamera';
import { createProjectionSwitch, readProjection, writeProjection } from './projectionSwitch';
import { initialLoadStatus, overlayFor, type LoadStatus } from './loadStatus';
import { createMethodology } from './methodology';
import { createScenarioPanel, DEFAULT_LAYERS, type LayerToggles } from './scenarioPanel';
import { createArsenalPanel, createStatsPanel } from './statsPanel';
import { createPlaybackGate, createSplash, shouldShowSplash } from './splash';
import { createTimelineBar } from './timelineBar';
import { loadMode, saveMode, type AppMode } from './modeSwitch';
import { mountDecisionMode } from './decision/decisionMode';
import { createTopBar, type Quality } from './topBar';
import { parseLink, shareUrl, type LinkState } from './shareLink';
import { createVariantEditor } from './variantEditor';
import { createComparePanel, type CompareValues } from './comparePanel';
import { createMobileNav, type MobilePanel } from './mobileNav';
import { createGlobalPanel } from './globalPanel';
import { createHealthPanel } from './healthPanel';
import { healthEffects } from '../sim/health';
import { createDisplayPanel } from './displayPrefs';
import { createLiveSummary } from './liveSummary';
import { buildReport, printReport, variantChanges, type ReportData } from './report';
import { buildGlobalLayer, coolingPixels, GLOBAL_H, GLOBAL_W, landMask } from '../render/globalLayer';
import { coolingFor, globalEffects, regionalGrid } from '../sim/global';

/** A quarter of the Earth's circumference (km): the point 90° from the view centre lies near the globe's outline. */
const QUARTER_EARTH_KM = (Math.PI * 6371.0088) / 2;

/**
 * Where a scenario's casualties come from. Called once per `showScenario`; `onProgress` receives 0..1.
 * Return either a plain promise (e.g. `CasualtySession.compute`, which rejects a superseded request itself) or a
 * cancellable run (e.g. the one-shot worker), whose `cancel()` is called when a newer `showScenario` supersedes it.
 * Either way a superseded result is never applied: every `showScenario` takes a load token and drops stale results.
 */
export type CasualtySource = (
  x: ExpandedScenario,
  onProgress: (f: number) => void,
) => Promise<CasualtyResult> | { promise: Promise<CasualtyResult>; cancel(): void };

export interface ShowScenarioOptions {
  /**
   * Keep the current player (same `Player` object: its `t`, speed and limit; duration updated) and the camera
   * takeover state, instead of a fresh player at t = 0. Such a same-timeline refresh is quiet: no computing overlay
   * over the map and no counter reset; the stats panel shows that it is updating.
   */
  keepT?: boolean;
  /** Start playback (through the dialog gate) once casualties are in. Default true. */
  autoplay?: boolean;
  casualties: CasualtySource;
}

/** Options of `loadScenario`. */
export interface LoadScenarioOptions {
  /** What-if changes (the "Modify scenario" editor); default: the original scenario. */
  variant?: Variant;
  /** Start at this scenario time (seconds), e.g. from a shared link. */
  t?: number;
  /** Keep the current time and play state (applying a variant to the scenario on screen). */
  keepT?: boolean;
}

/** A Mode A scenario: a registry scenario or a variant of one. */
export function isPlaybackScenario(s: Scenario): boolean {
  const base = variantBase(s) ?? s;
  return getScenario(base.id) === base;
}

export interface AppHandle {
  /**
   * Loads a scenario from the registry (with an optional variant), computes its casualties in the one-shot worker,
   * then starts playback.
   */
  loadScenario(id: string, opts?: LoadScenarioOptions): Promise<void>;
  /**
   * Opens the state in a shared-link fragment (Mode A scenario, or a Decision run). Returns false (and does
   * nothing) when the fragment holds no link or names an unknown scenario, crisis or side.
   */
  openLink(hash: string): boolean;
  /**
   * Shows any scenario (registry or generated): expands it, binds player, camera and panels, computes casualties
   * from `opts.casualties`, then plays unless `autoplay` is false. Playback is paused while casualties compute.
   * Rejects if the casualty source fails; resolves without effect if superseded by a newer call.
   */
  showScenario(s: Scenario, opts: ShowScenarioOptions): Promise<void>;
  /** The current playback clock, or null before the first scenario. Replaced by `showScenario` unless `keepT`. */
  player(): Player | null;
  /** Replaces the left panel's content; null restores the scenario panel. */
  setLeftPanel(el: HTMLElement | null): void;
  /** Extra deck.gl layers drawn above the sim layers on every render. Returns an unsubscribe. */
  addLayers(provider: () => Layer[]): () => void;
  /** Marks the frame dirty so it is re-rendered (and layer providers re-queried) on the next animation frame. */
  requestRender(): void;
  /** Phones only (no effect on wide screens): which panel covers the map, and a cue on the left panel's tab. */
  showMobilePanel(p: MobilePanel): void;
  mobileAttention(on: boolean): void;
  /**
   * Map click handler consulted before the detonation popup, in registration order, with the picked layer's id
   * ('' if none) and object. Returning true marks the click handled: later handlers and the popup are skipped.
   */
  onPick(cb: (layerId: string, object: unknown) => boolean): () => void;
  /** Current top-bar mode. */
  mode(): AppMode;
  /** Switches the top-bar mode as if the viewer had picked it. */
  setMode(m: AppMode): void;
  /**
   * Subscribes to the "Playback | Decision" mode: `cb` runs immediately with the current mode, then after every
   * switch (after the app has swapped the left panel). Returns an unsubscribe. This is the hook for the Decision
   * controller: on 'decision' it calls `setLeftPanel(itsPanel)` and drives `showScenario`; on 'playback' it tears down.
   */
  onMode(cb: (m: AppMode, app: AppHandle) => void): () => void;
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

interface Loaded {
  scenario: Scenario;
  x: ExpandedScenario;
  casualties: CasualtyResult | null;
  player: Player;
  camera: CameraDirector;
  actorColors: Record<string, [number, number, number]>;
  /** Basemap tint of the blocs' member countries (fictional scenarios only). */
  bloc: Record<string, [number, number, number]> | undefined;
  unbind: () => void;
}

const QUALITY_KEY = 'aws.quality';

function readQuality(): Quality {
  try {
    return globalThis.localStorage?.getItem(QUALITY_KEY) === 'normal' ? 'normal' : 'high';
  } catch {
    return 'high';
  }
}

function writeQuality(q: Quality): void {
  try {
    globalThis.localStorage?.setItem(QUALITY_KEY, q);
  } catch {
    /* storage unavailable */
  }
}

export function startApp(root: HTMLElement): AppHandle {
  let quality: Quality = readQuality();
  let mode: AppMode = loadMode();
  const modeListeners = new Set<(m: AppMode, app: AppHandle) => void>();
  const pickHandlers: Array<(layerId: string, object: unknown) => boolean> = [];
  const layerProviders: Array<() => Layer[]> = [];
  /** Last registry scenario shown in Playback mode; reloaded when switching back from Decision mode. */
  let playbackId: string | null = null;
  /** The variant it was shown with, and the scenario object that resulted. */
  let playbackVariant: Variant = DEFAULT_VARIANT;
  let playbackScenario: Scenario | null = null;
  /** The original of the registry scenario shown as a variant, with its own casualties, for the comparison panel. */
  let compareBase: { id: string; x: ExpandedScenario; casualties: CasualtyResult | null; failed: boolean; run: CasualtyRun | null } | null = null;
  /** Arguments of the latest load (incl. its autoplay predicate, mode-aware for Mode A), for the overlay's Retry. */
  let lastShow: { scenario: Scenario; opts: ShowScenarioOptions; autoplay: () => boolean } | null = null;
  const audio = createAudio(readAudioPref());
  let cur: Loaded | null = null;
  // One gate for every dialog: holds nest, so playback resumes only after the last dialog closes.
  const gate = createPlaybackGate(() => cur?.player ?? null);
  /** While a dialog is open the shell behind it is inert (no focus, no clicks) and keyboard shortcuts are off. */
  const dialogOpen = (): boolean => splash.isOpen || methodology.isOpen;
  const syncInert = (): void => {
    const on = dialogOpen();
    for (const part of [topBar.el, left, stage, right, timeline.el]) part.inert = on;
  };
  const methodology = createMethodology({
    onOpen: () => {
      gate.hold();
      syncInert();
    },
    onClose: () => {
      gate.release();
      syncInert();
    },
  });
  const splash = createSplash({
    onOpenMethodology: () => methodology.open(),
    onOpen: () => {
      gate.hold();
      syncInert();
    },
    onClose: () => {
      gate.release();
      syncInert();
    },
  });

  // ---- layout (spec §8.5): top bar / left panel · map · right panel / timeline
  root.classList.add('shell');
  const topBar = createTopBar({
    getQuality: () => quality,
    onQuality: (q) => {
      quality = q;
      writeQuality(q);
      fx.setScanlines(q === 'high');
      dirty = true;
    },
    getAudio: () => audio.enabled,
    onAudio: (on) => {
      audio.setEnabled(on);
      writeAudioPref(on);
    },
    onAbout: () => splash.open(),
    onMethodology: () => methodology.open(),
    onShare: () => share(),
    onReport: () => report(),
    getMode: () => mode,
    onMode: (m) => setMode(m),
  });
  // ---- side panels (left: scenarios, parties, layers · right: live counters, event log)
  const layers: LayerToggles = { ...DEFAULT_LAYERS };
  const show: SimLayerOptions['show'] = { trajectories: layers.trajectories, rings: layers.rings, fallout: layers.fallout, fires: layers.fires };
  const stats = createStatsPanel();
  const arsenal = createArsenalPanel();
  const eventLog = createEventLog();
  const captions = createCaptions();
  const variantEditor = createVariantEditor({
    onApply: (v) => {
      mobileNav.show('map');
      if (playbackId) loadScenario(playbackId, { variant: v, keepT: true }).catch((err: unknown) => console.error(err));
    },
  });
  const scenarioPanel = createScenarioPanel({
    editorEl: variantEditor.el,
    scenarios: SCENARIOS,
    onSelect: (id) => {
      mobileNav.show('map');
      loadScenario(id).catch((err: unknown) => console.error(err));
    },
    layers,
    onLayers: (next) => {
      const baseChanged = next.labels !== layers.labels || next.density !== layers.density;
      Object.assign(layers, next);
      show.trajectories = next.trajectories;
      show.rings = next.rings;
      show.fallout = next.fallout;
      show.fires = next.fires;
      // Re-render the current frame only: toggling never seeks or resets the player.
      if (baseChanged && rebuildBase(true)) pushLayers();
      dirty = true;
    },
    partiesEl: arsenal.el,
  });
  const display = createDisplayPanel(root);
  scenarioPanel.el.append(display.el);
  const liveSummary = createLiveSummary();
  const left = h('aside', 'panel panel-left', {}, [scenarioPanel.el]);
  const setLeftPanel = (el: HTMLElement | null): void => {
    const next = el ?? scenarioPanel.el;
    if (left.firstElementChild !== next || left.childElementCount !== 1) left.replaceChildren(next);
    left.scrollTop = 0;
  };
  const compare = createComparePanel();
  const globalPanel = createGlobalPanel({
    onMap: () => {
      dirty = true;
    },
  });
  /** ISO alpha-3 → localised country name, from the basemap's countries (the code until it has loaded). */
  let countryNames = new Map<string, LocalizedText>();
  const healthPanel = createHealthPanel({
    countryName: (iso) => {
      const n = countryNames.get(iso);
      return n ? (n[getLocale()] || n.en) : iso;
    },
  });
  let healthKey = '';
  const right = h('aside', 'panel panel-right', {}, [stats.el, compare.el, healthPanel.el, globalPanel.el, eventLog.el]);
  const mapEl = h('div', 'map', { role: 'img', 'aria-label': t('a11y.map') });
  const ovText = h('div', 'ov-text');
  const ovFill = h('div', 'ov-fill');
  const ovRetry = h('button', 'ov-retry', { type: 'button' });
  ovRetry.hidden = true;
  ovRetry.addEventListener('click', () => {
    if (lastShow) present(lastShow.scenario, lastShow.opts, lastShow.autoplay, true).catch((err: unknown) => console.error(err));
  });
  const overlay = h('div', 'overlay', { role: 'status', 'aria-live': 'polite' }, [
    h('div', 'ov-box', {}, [ovText, h('div', 'ov-bar', {}, [ovFill]), ovRetry]),
  ]);
  const popupHost = h('div', 'popup-host');
  const follow = createFollowCamera();
  let projection = readProjection();
  const projSwitch = createProjectionSwitch(projection, (p) => {
    projection = p;
    writeProjection(p);
    map.setProjection(p);
    stage.classList.toggle('is-globe', p === 'globe');
    requestAnimationFrame(paintGlobeRadius);
    if (rebuildBase(true)) pushLayers();
    dirty = true;
  });
  const toast = h('div', 'share-toast', { role: 'status', 'aria-live': 'polite' });
  toast.hidden = true;
  let toastTimer = 0;
  const showToast = (text: string): void => {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, 4000);
  };
  const stage = h('main', 'stage', {}, [mapEl, captions.el, popupHost, follow.el, projSwitch.el, overlay, toast]);
  stage.classList.toggle('is-globe', projection === 'globe');
  const timeline = createTimelineBar({
    isBlocked: dialogOpen,
    // Restart also hands the camera back to the scenario if the user had taken it over.
    onRestart: () => {
      if (cur?.camera.userTookOver) cur.camera.resume(0);
    },
  });
  // Phones: one panel at a time over the map, chosen in a tab bar under the timeline.
  const mobileNav = createMobileNav(root);
  mobileNav.relabel(mode);
  root.append(topBar.el, left, stage, right, timeline.el, mobileNav.el, splash.el, methodology.el, liveSummary.el);
  if (shouldShowSplash()) splash.open();

  const map = createDeck(mapEl, { projection });
  const fx = createFx(root, mapEl, () => display.prefs.reducedMotion);
  fx.setScanlines(quality === 'high');

  // ---- detonation detail popup (click a ground zero)
  let population: Promise<PopTileProvider> | null = null;
  const projectInView = (at: [number, number]): [number, number] | null => {
    const vp = map.deck.getViewports()[0];
    if (!vp) return null;
    if (projection === 'globe' && !onNearSide(at, map.getViewState())) return null;
    const p = vp.project([nearestCopy(at[0], map.getViewState().longitude), at[1]]);
    return [p[0]!, p[1]!];
  };
  const popup = createDetailPopup({
    project: projectInView,
    density: async (at) => {
      population ??= fetchTileProvider(`${import.meta.env.BASE_URL}data/pop/`);
      try {
        return await localDensity(await population, at);
      } catch (err) {
        population = null; // retry on the next popup
        throw err;
      }
    },
    cities: () => cities,
  });
  popupHost.append(popup.el);
  map.onClick((info) => {
    const layerId = info.layer?.id ?? '';
    for (const cb of [...pickHandlers]) {
      if (cb(layerId, info.object)) {
        popup.close();
        return;
      }
    }
    if (!cur || !info.coordinate || !info.viewport) return;
    const vp = info.viewport;
    const s = computeState(cur.x, cur.casualties, cur.player.t);
    // On the globe, ground zeros behind the horizon are never picked (they still project onto the screen).
    const center = map.getViewState();
    const far: [number, number] = [Infinity, Infinity];
    const project = (p: [number, number]): [number, number] =>
      projection === 'globe' && !onNearSide(p, center) ? far : (vp.project(p) as [number, number]);
    const i = pickDetonation(s.detonated, info.coordinate[0]!, project, info.x, info.y, PICK_PX);
    if (i < 0) {
      popup.close();
      return;
    }
    popup.open({ index: i, warhead: s.detonated[i]!, scenario: cur.scenario, startMs: Date.parse(cur.scenario.startUtc) }, cur.player.t, cur.casualties);
  });

  // ---- overlay: derived from the load status, so a basemap failure is never hidden by a later worker success
  const status: LoadStatus = initialLoadStatus();
  const paintOverlay = () => {
    const s = overlayFor(status);
    overlay.hidden = s === null;
    if (!s) return;
    overlay.classList.toggle('is-error', s.kind === 'error');
    if (s.kind === 'loading') ovText.textContent = t('app.loading');
    else if (s.kind === 'error') ovText.textContent = t(s.reason === 'basemap' ? 'app.errorBasemap' : 'app.errorCasualties');
    else ovText.textContent = t('app.computing', { pct: fmtNumber(s.f, { style: 'percent' }) });
    ovFill.style.transform = `scaleX(${s.kind === 'computing' ? s.f : s.kind === 'error' ? 0 : 1})`;
    ovRetry.hidden = !(s.kind === 'error' && s.retry);
    ovRetry.textContent = t('app.retry');
  };
  const setStatus = (next: Partial<LoadStatus>) => {
    Object.assign(status, next);
    paintOverlay();
  };
  paintOverlay();

  // ---- layers
  let basemap: Basemap | null = null;
  let cities: City[] = [];
  let lodKey = '';
  let base: Layer[] = [];
  let sim: Layer[] = [];
  /** The schematic cooling layer (global effects), rebuilt only when its inputs change. */
  let globalLayer: Layer | null = null;
  let globalKey = '';
  let regional: Float32Array | null = null;
  function updateGlobalLayer(burned: number | null): void {
    const m = globalPanel.map;
    const show = m.on && burned !== null && basemap !== null && globalEffects(burned).measurable;
    if (!show) {
      globalLayer = null;
      globalKey = '';
      return;
    }
    const c = coolingFor(burned, m.estimate, m.years);
    const key = `${Math.round(c * 20)}|${projection}`;
    if (key === globalKey) return;
    globalKey = key;
    regional ??= regionalGrid(landMask(basemap!.land50), GLOBAL_W, GLOBAL_H);
    globalLayer = buildGlobalLayer(coolingPixels(regional, c));
  }
  const pushLayers = () => {
    const under = globalLayer ? [...base, globalLayer] : base;
    if (layerProviders.length === 0) map.setLayers([...under, ...sim]);
    else map.setLayers([...under, ...sim, ...layerProviders.flatMap((p) => p())]);
  };
  /** Rebuilds the basemap when the zoom LOD bucket changes (or when forced); returns whether it did. */
  const rebuildBase = (force: boolean): boolean => {
    if (!basemap) return false;
    const { zoom } = map.getViewState();
    const key = basemapLodKey(zoom, basemap.detail);
    if (!force && key === lodKey) return false;
    lodKey = key;
    base = buildBasemapLayers(basemap, cities, { zoom, locale: getLocale(), showLabels: layers.labels, showDensity: layers.density, bloc: cur?.bloc, globe: projection === 'globe' });
    return true;
  };
  /** Globe: the sphere's on-screen radius as a CSS variable, for the atmosphere glow drawn behind it. */
  const paintGlobeRadius = (): void => {
    // Before deck.gl has its WebGL context (the first camera move can come earlier) there are no views yet.
    if (projection !== 'globe' || !map.deck.isInitialized) return;
    // Built from the current view state: deck's own viewports still describe the last rendered frame here.
    const view = map.deck.getViews()[0];
    const vs = map.getViewState();
    if (!view || mapEl.clientWidth === 0) return;
    const vp = view.makeViewport({ width: mapEl.clientWidth, height: mapEl.clientHeight, viewState: { ...vs } as never });
    if (!vp) return;
    // The outline is where points along one bearing reach their largest screen distance from the centre.
    const center: [number, number] = [vs.longitude, vs.latitude];
    const c = vp.project(center);
    let r = 0;
    for (let deg = 40; deg <= 90; deg += 1) {
      const e = vp.project(destination(center, 90, (QUARTER_EARTH_KM * deg) / 90));
      r = Math.max(r, Math.hypot(e[0]! - c[0]!, e[1]! - c[1]!));
    }
    mapEl.style.setProperty('--globe-r', `${Math.round(r)}px`);
  };
  map.onViewStateChange(() => {
    if (rebuildBase(false)) pushLayers();
    popup.reposition();
    paintGlobeRadius();
  });
  Promise.all([loadBasemapCore(), loadCities(), loadMapFonts()])
    .then(([b, c]) => {
      basemap = b;
      cities = c;
      countryNames = new Map(
        b.countries50.features.flatMap((f) => {
          const p = f.properties as { iso?: string; name_en?: string; name_de?: string; name_hu?: string } | null;
          return p?.iso && p.name_en ? [[p.iso, { en: p.name_en, de: p.name_de ?? p.name_en, hu: p.name_hu ?? p.name_en }] as const] : [];
        }),
      );
      healthKey = '';
      eventLog.setCities(c);
      rebuildBase(true);
      pushLayers();
      setStatus({ basemap: 'ok' });
      requestAnimationFrame(paintGlobeRadius);
      // The 1:10m detail follows; until then (or if it fails) the 1:50m layers are shown at every zoom.
      loadBasemapDetail(b).then(
        (full) => {
          basemap = full;
          if (rebuildBase(true)) pushLayers();
        },
        (err: unknown) => console.warn('basemap detail unavailable', err),
      );
    })
    .catch((err: unknown) => {
      console.error(err);
      setStatus({ basemap: 'failed' });
    });

  // ---- frame loop: renders only when the player emitted (step/seek/play/speed) or something else changed
  let run: { cancel(): void } | null = null;
  let loadToken = 0;
  let dirty = false;
  let prevT = 0;
  let prevDefcon = 5;
  let prevSeekSeq = 0;

  const perf = import.meta.env.DEV && new URLSearchParams(location.search).has('perf') ? createPerfReadout(stage) : null;

  /** The comparison panel's values while a modified version is on screen in Playback, else null (hidden). */
  function compareValues(now: Stats, tNow: number): CompareValues | null {
    if (mode !== 'playback' || !cur || cur.scenario !== playbackScenario || isDefaultVariant(playbackVariant)) return null;
    const b = compareBase;
    if (!b || b.id !== playbackId) return null;
    const end = cur.scenario.durationSec;
    const ready = cur.casualties !== null;
    return {
      base: b.casualties ? { ...statsAt(b.x, b.casualties, tNow), burned: burnedPopAt(b.x, b.casualties, tNow), populationYear: b.x.scenario.populationYear } : null,
      variant: ready ? { ...now, burned: burnedPopAt(cur.x, cur.casualties, tNow), populationYear: cur.scenario.populationYear } : null,
      baseEndDeaths: b.casualties ? statsAt(b.x, b.casualties, end).deaths : null,
      variantEndDeaths: ready ? statsAt(cur.x, cur.casualties, end).deaths : null,
      durationSec: end,
      failed: b.failed,
    };
  }

  /** Computes the original's casualties once per registry scenario, in its own worker, when a variant needs them. */
  function ensureCompareBase(id: string, base: Scenario): void {
    if (compareBase?.id === id) return;
    compareBase?.run?.cancel();
    const entry: NonNullable<typeof compareBase> = { id, x: expandScenario(base), casualties: null, failed: false, run: null };
    compareBase = entry;
    const r = runCasualtiesInWorker(entry.x);
    entry.run = r;
    r.promise.then(
      (res) => {
        entry.run = null;
        entry.casualties = res;
        dirty = true;
      },
      (err: unknown) => {
        entry.run = null;
        if (compareBase !== entry) return; // replaced by another scenario's original
        entry.failed = true;
        dirty = true;
        console.error(err);
      },
    );
  }

  function renderAt(tNow: number): void {
    if (!cur) return;
    const t0 = perf ? performance.now() : 0;
    const s = computeState(cur.x, cur.casualties, tNow);
    topBar.update(s, cur.scenario);
    timeline.update();
    stats.update(s, cur.casualties !== null, performance.now());
    stats.setLater(falloutLaterAt(cur.x, cur.casualties, tNow));
    compare.update(compareValues(s.stats, tNow));
    liveSummary.update(s.stats, cur.player.playing, performance.now());
    const burned = cur.casualties ? burnedPopAt(cur.x, cur.casualties, tNow) : null;
    globalPanel.update(burned, s.stats.detonations === 0, cur.scenario.populationYear);
    // Per-country totals loop over the detonations: only when the counters have moved.
    const hKey = cur.casualties ? `${s.stats.detonations}|${Math.round(s.stats.injured / 500)}|${Math.round(s.stats.deaths / 500)}|${getLocale()}` : 'pending';
    if (hKey !== healthKey || s.stats.detonations === 0) {
      healthKey = hKey;
      healthPanel.update(cur.casualties ? countryTotalsAt(cur.x, cur.casualties, tNow) : null, cur.scenario.populationYear, s.stats.detonations === 0);
    }
    updateGlobalLayer(s.stats.detonations === 0 ? null : burned);
    arsenal.update(s);
    eventLog.update(s);
    captions.update(s);
    popup.update(tNow, cur.casualties);
    const seeked = cur.player.seekSeq !== prevSeekSeq;
    prevSeekSeq = cur.player.seekSeq;
    cur.camera.update(tNow, seeked);
    // Forward playback crossings only: any seek (incl. a small forward jump) gets no flash and no sound.
    const stepping = !seeked && isPlaybackStep(cur.player.playing, prevT, tNow, MAX_FRAME_STEP_SEC);
    if (stepping) {
      const kt = newDetonationYieldKt(s, prevT);
      detonationFx(fx, kt, quality);
      if (kt > 0) audio.thump(kt);
      if (s.defcon !== prevDefcon) audio.alert(s.defcon);
    }
    prevDefcon = s.defcon;
    prevT = tNow;
    sim = buildSimLayers(s, { quality, show, actorColors: cur.actorColors, windOverrideDeg: cur.scenario.windOverrideDeg, globe: projection === 'globe' });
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
    stats.tick(now);
    perf?.frame(now);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  // ---- locale: chrome strings and basemap labels here; the sim frame via bindLocaleRerender (registered later, runs after)
  const offChrome = onLocaleChange((l) => {
    document.documentElement.lang = l;
    document.title = t('app.title');
    topBar.relabel();
    splash.relabel();
    if (methodology.isOpen) methodology.relabel();
    timeline.relabel();
    scenarioPanel.relabel();
    variantEditor.relabel();
    arsenal.relabel();
    stats.relabel();
    compare.relabel();
    globalPanel.relabel();
    healthPanel.relabel();
    healthKey = '';
    display.relabel();
    setAttr(mapEl, 'aria-label', t('a11y.map'));
    mobileNav.relabel(mode);
    eventLog.relabel();
    captions.relabel();
    popup.relabel();
    follow.relabel();
    projSwitch.relabel();
    paintOverlay();
    if (rebuildBase(true)) pushLayers();
  });
  document.documentElement.lang = getLocale();
  document.title = t('app.title');

  /** Mode A source: one dedicated worker per run, terminated when superseded. */
  const oneShotCasualties: CasualtySource = (x, onProgress) => {
    const r: CasualtyRun = runCasualtiesInWorker(x);
    r.onProgress(onProgress);
    return r;
  };

  async function loadScenario(id: string, lo: LoadScenarioOptions = {}): Promise<void> {
    const base = getScenario(id);
    if (!base) throw new Error(`Unknown scenario id: "${id}"`);
    // Shares for actors the scenario does not have (from a hand-edited link) are dropped.
    const variant = normalizeVariant(base, lo.variant ?? DEFAULT_VARIANT);
    const scenario = applyVariant(base, variant);
    // Only a refresh of the same registry scenario keeps the timeline (a variant has the same length).
    const keepT = lo.keepT === true && playbackId === id && cur !== null && isPlaybackScenario(cur.scenario);
    const wasPlaying = keepT && cur!.player.playing;
    playbackId = id;
    playbackVariant = variant;
    playbackScenario = scenario;
    if (!isDefaultVariant(variant)) ensureCompareBase(id, base);
    // Autoplay is decided when casualties arrive: a Mode A load finishing after a switch to Decision stays paused.
    const done = present(scenario, { casualties: oneShotCasualties, keepT }, () => mode === 'playback' && (!keepT || wasPlaying));
    if (lo.t !== undefined && lo.t > 0) cur?.player.seek(lo.t);
    await done;
  }

  /** The link to what is on screen: the Decision run (crisis, side, decisions) or the Mode A scenario at this time. */
  function currentLink(): LinkState | null {
    const link = currentRun();
    const m = globalPanel.map;
    return link && m.on ? { ...link, global: { estimate: m.estimate, years: m.years } } : link;
  }
  function currentRun(): LinkState | null {
    const ctl = decisionMode.controller;
    if (mode === 'decision') {
      return ctl.crisisId && ctl.sideId ? { kind: 'decision', crisisId: ctl.crisisId, sideId: ctl.sideId, decisions: ctl.decisions.slice() } : null;
    }
    if (!playbackId || !cur || cur.scenario !== playbackScenario) return null;
    return { kind: 'playback', scenarioId: playbackId, t: cur.player.t, variant: playbackVariant };
  }

  function share(): void {
    const link = currentLink();
    if (!link) return showToast(t('share.unavailable'));
    const url = shareUrl(link, location);
    // Without a clipboard the link goes into the address bar, to be copied by hand.
    const inBar = (): void => {
      history.replaceState(null, '', url);
      showToast(t('share.inBar'));
    };
    const copy = navigator.clipboard?.writeText(url);
    if (!copy) return inBar();
    copy.then(() => showToast(t('share.copied')), inBar);
  }

  /** The report's data for what is on screen, or null when there is nothing to report yet. */
  function reportData(): ReportData | null {
    if (!cur) return null;
    const run = currentLink();
    const tNow = cur.player.t;
    const s = computeState(cur.x, cur.casualties, tNow);
    const common = {
      elapsedSec: tNow,
      utcMs: Date.parse(cur.scenario.startUtc) + tNow * 1000,
      stats: s.stats,
      later: falloutLaterAt(cur.x, cur.casualties, tNow),
      burned: cur.casualties ? burnedPopAt(cur.x, cur.casualties, tNow) : null,
      populationYear: cur.scenario.populationYear,
      health: cur.casualties
        ? {
            effects: healthEffects(countryTotalsAt(cur.x, cur.casualties, tNow), cur.scenario.populationYear),
            names: Object.fromEntries([...countryNames].map(([iso, n]) => [iso, n[getLocale()] || n.en])),
          }
        : null,
      link: run ? shareUrl(run, location) : null,
      createdMs: Date.now(),
    };
    if (mode === 'decision') {
      const ctl = decisionMode.controller;
      const crisis = ctl.crisisId ? getCrisis(ctl.crisisId) : undefined;
      const side = crisis?.sides.find((x) => x.actor.id === ctl.sideId);
      if (!crisis || !side) return null;
      return {
        ...common,
        mode: 'decision',
        title: loc(crisis.title),
        meta: t('report.side', { name: loc(side.actor.name) }),
        summary: loc(crisis.summary),
        changes: ctl.decisions.map((d, i) => t('report.decisionItem', { n: i + 1, level: t(`decision.level.${LEVELS[d.level]!.key}`) })),
        originalDeaths: null,
        scenarioSources: [],
      };
    }
    const base = playbackId ? getScenario(playbackId) : undefined;
    if (!base || cur.scenario !== playbackScenario) return null;
    const cmp = compareValues(s.stats, tNow);
    return {
      ...common,
      mode: 'playback',
      title: loc(base.title),
      meta: `${base.year} · ${t(base.historical ? 'scenario.historical' : base.type === 'real' ? 'scenario.real' : 'scenario.fictional')}`,
      summary: loc(base.summary),
      changes: variantChanges(base, playbackVariant),
      originalDeaths: cmp?.base?.deaths ?? null,
      scenarioSources: base.sources ?? [],
    };
  }

  function report(): void {
    const d = reportData();
    if (!d) return showToast(t('report.unavailable'));
    printReport(buildReport(d));
  }

  function openLink(hash: string): boolean {
    const opened = applyLink(parseLink(hash));
    if (!opened && hash.replace(/^#/, '') !== '') showToast(t('share.invalid'));
    return opened;
  }

  function applyLink(link: LinkState | null): boolean {
    if (!link) return false;
    const opened = applyRun(link);
    if (opened && link.global) globalPanel.setMap({ on: true, ...link.global });
    return opened;
  }
  function applyRun(link: LinkState): boolean {
    if (link.kind === 'playback') {
      if (!getScenario(link.scenarioId)) return false;
      setMode('playback');
      loadScenario(link.scenarioId, { variant: link.variant, t: link.t }).catch((err: unknown) => console.error(err));
      return true;
    }
    const crisis = getCrisis(link.crisisId);
    if (!crisis || !crisis.sides.some((s) => s.actor.id === link.sideId)) return false;
    setMode('decision');
    decisionMode.controller.start(link.crisisId, link.sideId, link.decisions, { jump: true });
    return true;
  }

  function showScenario(scenario: Scenario, opts: ShowScenarioOptions): Promise<void> {
    return present(scenario, opts, () => opts.autoplay !== false);
  }

  /**
   * Shows `scenario`. A `retry` of the scenario already on screen keeps its player (so a controller holding that
   * player keeps driving it) but is not quiet unless the original load was.
   */
  async function present(scenario: Scenario, opts: ShowScenarioOptions, autoplay: () => boolean, retry = false): Promise<void> {
    lastShow = { scenario, opts, autoplay };
    const token = ++loadToken;
    run?.cancel();
    run = null;
    const prev = cur;
    const quiet = opts.keepT === true && prev !== null;
    const keep = quiet || (retry && prev !== null && prev.scenario === scenario);
    prev?.unbind();

    resetSimLayerCaches();
    const x = expandScenario(scenario);
    let player: Player;
    if (keep) {
      player = prev.player;
      // The limit (if any) is the caller's to manage and carries over.
      player.pause();
      player.setDuration(scenario.durationSec);
    } else {
      player = new Player(scenario.durationSec);
    }
    const camera = new CameraDirector(map, x.meta);
    // Keep a user's map takeover across a same-timeline refresh (set before follow.bind reads it).
    if (keep && prev.camera.userTookOver) camera.userTookOver = true;
    const offPlayer = player.on(() => {
      dirty = true;
    });
    const offLocale = bindLocaleRerender(player, renderAt);
    const loaded: Loaded = {
      scenario,
      x,
      casualties: null,
      player,
      camera,
      actorColors: Object.fromEntries(scenario.actors.map((a) => [a.id, a.color])),
      bloc: blocTint(scenario),
      unbind: () => {
        offPlayer();
        offLocale();
        camera.dispose();
      },
    };
    cur = loaded;
    // Tint (or clear the tint of) the blocs' countries for the new scenario.
    if (rebuildBase(true)) pushLayers();
    popup.close();
    captions.reset();
    // A quiet refresh keeps the counters where they are; casualty counters wait ("—") for the new result.
    if (!quiet) stats.reset();
    stats.setUpdating(quiet);
    arsenal.setScenario(scenario);
    eventLog.setScenario(Date.parse(scenario.startUtc));
    const playback = isPlaybackScenario(scenario);
    scenarioPanel.setLoaded(playback ? scenario.id : null);
    variantEditor.setScenario(playback ? (variantBase(scenario) ?? scenario) : null, playback ? playbackVariant : DEFAULT_VARIANT);
    follow.bind(camera);
    // With keepT, start the flash/sound edge detection at the kept time so nothing already passed replays.
    prevT = player.t;
    prevDefcon = keep ? computeState(x, null, player.t).defcon : 5;
    prevSeekSeq = player.seekSeq;
    timeline.setScenario(player, scenario.durationSec, x.warheads.map((w) => w.detT), (tt) => nextEventTime(x, tt));
    timeline.setEnabled(false);
    setStatus({ casualties: { kind: 'computing', f: 0, quiet } });
    dirty = true;

    const source = opts.casualties(x, (f) => {
      if (token === loadToken) setStatus({ casualties: { kind: 'computing', f, quiet } });
    });
    const promise = 'promise' in source ? source.promise : source;
    if ('cancel' in source) run = source;
    let result: CasualtyResult;
    try {
      result = await promise;
    } catch (err) {
      if (token !== loadToken) return; // superseded by a newer load
      run = null;
      stats.setUpdating(false);
      // Not marked as loaded any more, so clicking it in the panel (or Retry in the overlay) loads it again.
      scenarioPanel.setLoaded(null);
      setStatus({ casualties: { kind: 'failed' } });
      throw err;
    }
    if (token !== loadToken) return;
    run = null;
    loaded.casualties = result;
    stats.setUpdating(false);
    setStatus({ casualties: { kind: 'ok' } });
    syncTimeline();
    dirty = true;
    // A link to the very end stays there: playing from the end would rewind to the start.
    if (autoplay() && player.t < scenario.durationSec) gate.requestPlay();
  }

  /**
   * The timeline (and its keyboard shortcuts) works once casualties are in, except for a Mode A scenario left on
   * screen in Decision mode: that one stays paused and inert until a crisis replaces it.
   */
  function syncTimeline(): void {
    const idleBehindDecision = mode === 'decision' && cur !== null && isPlaybackScenario(cur.scenario);
    timeline.setEnabled(status.casualties.kind === 'ok' && !idleBehindDecision);
  }

  function setMode(m: AppMode): void {
    if (m === mode) return;
    mode = m;
    saveMode(m);
    // The comparison panel shows only in Playback.
    dirty = true;
    topBar.relabel();
    if (m === 'decision') {
      // The Decision controller (a mode listener) supplies the left panel.
      cur?.player.pause();
      syncTimeline();
    } else {
      setLeftPanel(null);
      // Back to Mode A: show its last registry scenario again if something else (a Decision run) replaced it.
      // A Decision link opened on a fresh load leaves no Mode A scenario yet: start from the startup one.
      const id = playbackId ?? startupScenarioId(SCENARIOS, loadFilter());
      if (id && (cur === null || cur.scenario !== playbackScenario)) loadScenario(id, { variant: playbackVariant }).catch((err: unknown) => console.error(err));
      else syncTimeline();
    }
    mobileNav.relabel(m);
    for (const cb of [...modeListeners]) cb(m, handle);
  }

  const handle: AppHandle = {
    loadScenario,
    openLink,
    showScenario,
    player: () => cur?.player ?? null,
    setLeftPanel,
    addLayers(provider) {
      layerProviders.push(provider);
      dirty = true;
      return () => {
        const i = layerProviders.indexOf(provider);
        if (i >= 0) layerProviders.splice(i, 1);
        dirty = true;
      };
    },
    requestRender() {
      dirty = true;
    },
    showMobilePanel: (p) => mobileNav.show(p),
    mobileAttention: (on) => mobileNav.attention(on),
    onPick(cb) {
      pickHandlers.push(cb);
      return () => {
        const i = pickHandlers.indexOf(cb);
        if (i >= 0) pickHandlers.splice(i, 1);
      };
    },
    mode: () => mode,
    setMode,
    onMode(cb) {
      modeListeners.add(cb);
      cb(mode, handle);
      return () => {
        modeListeners.delete(cb);
      };
    },
    destroy() {
      clearTimeout(toastTimer);
      decisionMode.destroy();
      cancelAnimationFrame(raf);
      run?.cancel();
      cur?.unbind();
      follow.bind(null);
      offChrome();
      audio.destroy();
      timeline.destroy();
      popup.destroy();
      fx.destroy();
      map.destroy();
      root.replaceChildren();
      root.classList.remove('shell');
      modeListeners.clear();
      pickHandlers.length = 0;
      layerProviders.length = 0;
    },
  };
  const decisionMode = mountDecisionMode(handle, { host: stage, cue: () => audio.cue() });
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('dev')) {
    // DEV-only `?dev` handle for manual checks in the browser console (never in a production build).
    (globalThis as { __aws?: unknown }).__aws = { app: handle, decision: decisionMode.controller };
  }
  return handle;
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
