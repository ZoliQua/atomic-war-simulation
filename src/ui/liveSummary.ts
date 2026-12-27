// A screen-reader summary of the counters: the visual counters change every frame and are not announced, so a
// hidden polite live region reads a short summary when playback pauses or, while playing, at most every few seconds
// after the number of detonations changes.
import { fmtCompact, fmtNumber, t } from '../i18n';
import type { Stats } from '../sim/types';
import { h } from './dom';

/** Minimum time between announcements while playing. */
export const ANNOUNCE_EVERY_MS = 8000;

export interface LiveSummary {
  readonly el: HTMLElement;
  /** Call once per rendered frame; `now` in ms (performance.now()). */
  update(stats: Stats, playing: boolean, now: number): void;
}

export function summaryText(s: Stats): string {
  return t('a11y.summary', {
    detonations: fmtNumber(s.detonations),
    deaths: fmtCompact(Math.round(s.deaths)),
    injured: fmtCompact(Math.round(s.injured)),
  });
}

export function createLiveSummary(): LiveSummary {
  const el = h('div', 'sr-only', { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  let lastSaid = '';
  let lastAt = -Infinity;
  let lastDetonations = 0;
  let wasPlaying = false;
  return {
    el,
    update(s, playing, now) {
      const paused = wasPlaying && !playing;
      wasPlaying = playing;
      const changed = s.detonations !== lastDetonations;
      if (!paused && !(changed && now - lastAt >= ANNOUNCE_EVERY_MS)) return;
      const text = summaryText(s);
      if (text === lastSaid) return;
      lastSaid = text;
      lastAt = now;
      lastDetonations = s.detonations;
      el.textContent = text;
    },
  };
}
