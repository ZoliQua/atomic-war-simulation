/** What the app is waiting for: the basemap (once per session) and the current scenario's casualty run. */
export interface LoadStatus {
  basemap: 'pending' | 'ok' | 'failed';
  casualties: { kind: 'idle' } | { kind: 'computing'; f: number; quiet?: boolean } | { kind: 'ok' } | { kind: 'failed' };
}

export type OverlayState =
  | { kind: 'loading' }
  | { kind: 'computing'; f: number }
  | { kind: 'error'; reason: 'basemap' | 'casualties'; retry: boolean }
  | null;

export const initialLoadStatus = (): LoadStatus => ({ basemap: 'pending', casualties: { kind: 'idle' } });

/**
 * The map overlay for a load status. A basemap failure wins over everything and stays (the map cannot be drawn
 * without it; a reload is the remedy). A failed casualty run offers a retry. Otherwise casualty progress, then the
 * basemap's loading state, then nothing. A quiet computation (a same-timeline refresh in Decision mode) has no
 * overlay; the stats panel shows that it is updating instead.
 */
export function overlayFor(s: LoadStatus): OverlayState {
  if (s.basemap === 'failed') return { kind: 'error', reason: 'basemap', retry: false };
  if (s.casualties.kind === 'failed') return { kind: 'error', reason: 'casualties', retry: true };
  if (s.casualties.kind === 'computing' && !s.casualties.quiet) return { kind: 'computing', f: s.casualties.f };
  if (s.basemap === 'pending') return { kind: 'loading' };
  return null;
}
