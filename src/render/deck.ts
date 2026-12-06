import { Deck, FlyToInterpolator, MapView, type Layer, type PickingInfo } from '@deck.gl/core';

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
  readonly deck: Deck<MapView>;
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
}

export const INITIAL_VIEW_STATE: MapViewState = { longitude: 15, latitude: 30, zoom: 1.6, pitch: 0, bearing: 0 };
const MIN_ZOOM = 0.8;
const MAX_ZOOM = 9;

function subscribe<T>(set: Set<T>, cb: T): () => void {
  set.add(cb);
  return () => {
    set.delete(cb);
  };
}

export function createDeck(container: HTMLElement, options: CreateDeckOptions = {}): DeckHandle {
  let viewState: MapViewState = { ...INITIAL_VIEW_STATE };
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

  const deck = new Deck({
    parent: container as HTMLDivElement,
    views: new MapView({ repeat: true }),
    initialViewState: { ...viewState, minZoom: MIN_ZOOM, maxZoom: MAX_ZOOM },
    controller: { dragRotate: false, touchRotate: false, keyboard: true },
    layers: [],
    useDevicePixels: true,
    _animate: Boolean(options.logFps),
    // Deck calls onAfterRender unconditionally: pass it only when used (undefined would replace the default no-op).
    ...(options.logFps ? { onAfterRender: countFrame } : {}),
    onViewStateChange: ({ viewState: next, interactionState }) => {
      viewState = {
        longitude: next.longitude,
        latitude: next.latitude,
        zoom: next.zoom,
        pitch: next.pitch ?? 0,
        bearing: next.bearing ?? 0,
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
    flyTo({ center, zoom, durationSec }) {
      const target = {
        ...viewState,
        longitude: center[0],
        latitude: center[1],
        zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom)),
      };
      if (durationSec > 0) {
        deck.setProps({
          initialViewState: {
            ...target,
            minZoom: MIN_ZOOM,
            maxZoom: MAX_ZOOM,
            transitionDuration: durationSec * 1000,
            transitionInterpolator: new FlyToInterpolator(),
          },
        });
        return;
      }
      // Instant jump: deck does not emit onViewStateChange for an initialViewState reset, so notify here.
      viewState = target;
      deck.setProps({ initialViewState: { ...target, minZoom: MIN_ZOOM, maxZoom: MAX_ZOOM } });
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
