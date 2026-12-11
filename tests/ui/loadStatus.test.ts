import { describe, expect, it } from 'vitest';
import { initialLoadStatus, overlayFor, type LoadStatus } from '../../src/ui/loadStatus';

const st = (p: Partial<LoadStatus>): LoadStatus => ({ ...initialLoadStatus(), ...p });

describe('overlayFor', () => {
  it('shows loading until the basemap is in, then nothing', () => {
    expect(overlayFor(initialLoadStatus())).toEqual({ kind: 'loading' });
    expect(overlayFor(st({ basemap: 'ok' }))).toBeNull();
  });
  it('shows casualty progress while computing', () => {
    expect(overlayFor(st({ casualties: { kind: 'computing', f: 0.4 } }))).toEqual({ kind: 'computing', f: 0.4 });
  });
  it('a quiet computation (a same-timeline refresh) shows no overlay', () => {
    expect(overlayFor(st({ basemap: 'ok', casualties: { kind: 'computing', f: 0.4, quiet: true } }))).toBeNull();
    expect(overlayFor(st({ casualties: { kind: 'computing', f: 0.4, quiet: true } }))).toEqual({ kind: 'loading' });
  });
  it('offers a retry when the casualty run failed', () => {
    expect(overlayFor(st({ basemap: 'ok', casualties: { kind: 'failed' } }))).toEqual({ kind: 'error', reason: 'casualties', retry: true });
  });
  it('keeps a basemap failure on screen whatever the casualty run does later', () => {
    for (const casualties of [{ kind: 'idle' }, { kind: 'computing', f: 0.9 }, { kind: 'ok' }, { kind: 'failed' }] as const) {
      expect(overlayFor(st({ basemap: 'failed', casualties }))).toEqual({ kind: 'error', reason: 'basemap', retry: false });
    }
  });
});
