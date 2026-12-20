import { _GlobeView as GlobeView, Deck, FlyToInterpolator, LinearInterpolator, MapView, type Layer, type PickingInfo } from '@deck.gl/core';
import type { Projection } from './globe';

export interface MapViewState {
  longitude: number;
  latitude: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface FlyToOptions {
  center: [number, number];
  zoom: number;
  durationSec: number;
}

export interface DeckHandle {
  readonly deck: Deck<MapView | GlobeView>;
  /** Current projection: flat Web Mercator map or the 3D globe. */
  getProjection(): Projection;
  /** Switches between the flat map and the globe, keeping the view centre and zoom. */
  setProjection(p: Projection): void;
  setLayers(layers: Layer[]): void;
  getViewState(): MapViewState;
  flyTo(o: FlyToOptions): void;
  /** Fires on user-initiated view changes (drag, pan, wheel/keyboard zoom), also during a `flyTo`, never because of one. Returns an unsubscribe. */
  onUserInteract(cb: () => void): () => void;
  onClick(cb: (info: PickingInfo) => void): () => void;
  /** Fires on every view change (user or programmatic). Returns an unsubscribe. */
  onViewStateChange(cb: (vs: MapViewState) => void): () => void;
  destroy(): void;
}

export interface CreateDeckOptions {
  /** Render every frame and log frames per second to the console (perf checks). */
  logFps?: boolean;
  /** Initial projection (default: flat map). */
  projection?: Projection;
}

export const INITIAL_VIEW_STATE: MapViewState = { longitude: 15, latitude: 30, zoom: 1.6, pitch: 0, bearing: 0 };
const MIN_ZOOM = 0.8;
const MAX_ZOOM = 9;
/** The globe may zoom out further so the whole sphere fits with a margin. */
const GLOBE_MIN_ZOOM = 1.3;
/** Mesh resolution (degrees) for flat features on the globe; finer than deck's 10° default so coasts hug the sphere. */
const GLOBE_RESOLUTION = 5;

const minZoomFor = (p: Projection): number => (p === 'globe' ? GLOBE_MIN_ZOOM : MIN_ZOOM);
const makeView = (p: Projection): MapView | GlobeView =>
  p === 'globe' ? new GlobeView({ resolution: GLOBE_RESOLUTION }) : new MapView({ repeat: true });
/** Longitude in [-180, 180). */
const wrapLng = (lng: number): number => ((((lng + 180) % 360) + 360) % 360) - 180;

function subscribe<T>(set: Set<T>, cb: T): () => void {
  set.add(cb);
  return () => {
    set.delete(cb);
  };
}

export function createDeck(container: HTMLElement, options: CreateDeckOptions = {}): DeckHandle {
  let viewState: MapViewState = { ...INITIAL_VIEW_STATE };
  let projection: Projection = options.projection ?? 'map';
  const limits = () => ({ minZoom: minZoomFor(projection), maxZoom: MAX_ZOOM });
  const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(minZoomFor(projection), z));
  const userListeners = new Set<() => void>();
  const clickListeners = new Set<(info: PickingInfo) => void>();
  const viewListeners = new Set<(vs: MapViewState) => void>();

  let frames = 0;
  let windowStart = performance.now();
  const countFrame = () => {
    frames++;
    const now = performance.now();
    if (now - windowStart >= 1000) {
      console.info(`[fps] ${Math.round((frames * 1000) / (now - windowStart))} @ zoom ${viewState.zoom.toFixed(2)}`);
      frames = 0;
      windowStart = now;
    }
  };

  const deck = new Deck<MapView | GlobeView>({
    parent: container as HTMLDivElement,
    views: makeView(projection),
    initialViewState: { ...viewState, ...limits() },
    controller: { dragRotate: false, touchRotate: false, keyboard: true },
    layers: [],
    useDevicePixels: true,
    // A fingertip is less precise than a mouse: on touch screens picking also finds objects a few pixels away.
    pickingRadius: globalThis.matchMedia?.('(pointer: coarse)').matches ? 14 : 0,
    _animate: Boolean(options.logFps),
    // Deck calls onAfterRender unconditionally: pass it only when used (undefined would replace the default no-op).
    ...(options.logFps ? { onAfterRender: countFrame } : {}),
    onViewStateChange: ({ viewState: next, interactionState }) => {
      viewState = {
        longitude: next.longitude,
        latitude: next.latitude,
        zoom: next.zoom,
        pitch: 'pitch' in next ? (next.pitch ?? 0) : 0,
        bearing: 'bearing' in next ? (next.bearing ?? 0) : 0,
      };
      // Gesture flags are only set by controller input (a programmatic flyTo reports just `inTransition`),
      // so a drag/zoom DURING a flyTo is reported too; that first gesture also cancels the flight.
      const userGesture =
        interactionState.isDragging || interactionState.isPanning || interactionState.isZooming || interactionState.isRotating;
      if (userGesture) {
        for (const cb of [...userListeners]) cb();
      }
      for (const cb of [...viewListeners]) cb(viewState);
    },
    onClick: (info) => {
      for (const cb of [...clickListeners]) cb(info);
    },
  });

  return {
    deck,
    setLayers(layers) {
      deck.setProps({ layers });
    },
    getViewState() {
      return { ...viewState };
    },
    getProjection: () => projection,
    setProjection(p) {
      if (p === projection) return;
      projection = p;
      viewState = { ...viewState, longitude: wrapLng(viewState.longitude), zoom: clampZoom(viewState.zoom), pitch: 0, bearing: 0 };
      deck.setProps({ views: makeView(p), initialViewState: { ...viewState, ...limits() } });
      for (const cb of [...viewListeners]) cb(viewState);
    },
    flyTo({ center, zoom, durationSec }) {
      const target = {
        ...viewState,
        // On the globe, rotate the short way round (the target copy nearest to the current centre).
        longitude: projection === 'globe' ? viewState.longitude + wrapLng(center[0] - viewState.longitude) : center[0],
        latitude: center[1],
        zoom: clampZoom(zoom),
      };
      if (durationSec > 0) {
        deck.setProps({
          initialViewState: {
            ...target,
            ...limits(),
            transitionDuration: durationSec * 1000,
            // FlyToInterpolator is Web Mercator maths; on the globe a linear centre/zoom move reads as a rotation.
            transitionInterpolator:
              projection === 'globe' ? new LinearInterpolator({ transitionProps: ['longitude', 'latitude', 'zoom'] }) : new FlyToInterpolator(),
          },
        });
        return;
      }
      // Instant jump: deck does not emit onViewStateChange for an initialViewState reset, so notify here.
      viewState = target;
      deck.setProps({ initialViewState: { ...target, ...limits() } });
      for (const cb of [...viewListeners]) cb(viewState);
    },
    onUserInteract: (cb) => subscribe(userListeners, cb),
    onClick: (cb) => subscribe(clickListeners, cb),
    onViewStateChange: (cb) => subscribe(viewListeners, cb),
    destroy() {
      userListeners.clear();
      clickListeners.clear();
      viewListeners.clear();
      deck.finalize();
    },
  };
}
