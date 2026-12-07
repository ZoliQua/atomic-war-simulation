import { fmtDuration, t } from '../i18n';
import type { Player, Speed } from '../player';
import { h, setAttr, TextSlot } from './dom';

export const SPEEDS: readonly Speed[] = [1, 10, 60, 600];
/** Keyboard seek steps in simulated seconds: ←/→ one minute, with Shift ten. */
const STEP_SEC = 60;
const BIG_STEP_SEC = 600;
/** Scrubber position resolution (steps across the track), so the DOM is written only on visible moves. */
const POS_STEPS = 2000;
/** One density tick per this many CSS pixels. */
const TICK_PX = 3;
/** Tick colour: the amber alert accent (`--amber` in main.css). */
const TICK_RGB = '255, 179, 64';

/** Histogram of detonation times over [0, duration] in `bins` buckets, normalised so the busiest bucket is 1. */
export function eventDensity(detTs: ArrayLike<number>, durationSec: number, bins: number): Float64Array {
  const out = new Float64Array(bins);
  if (!(durationSec > 0) || bins <= 0) return out;
  let max = 0;
  for (let i = 0; i < detTs.length; i++) {
    const v = detTs[i]!;
    if (!(v >= 0 && v <= durationSec)) continue;
    const b = Math.min(bins - 1, Math.floor((v / durationSec) * bins));
    const c = ++out[b]!;
    if (c > max) max = c;
  }
  if (max > 0) for (let i = 0; i < bins; i++) out[i] = out[i]! / max;
  return out;
}

/** New time for a seek key (`ArrowLeft`/`ArrowRight`, ±1 min, Shift ±10 min), clamped; null for other keys. */
export function seekTarget(tNow: number, key: string, shift: boolean, durationSec: number): number | null {
  const step = shift ? BIG_STEP_SEC : STEP_SEC;
  let next: number;
  if (key === 'ArrowRight') next = tNow + step;
  else if (key === 'ArrowLeft') next = tNow - step;
  else return null;
  return Math.min(durationSec, Math.max(0, next));
}

/** The "jump to next event" shortcut (N, either case). */
export const isNextEventKey = (key: string): boolean => key === 'n' || key === 'N';

/** Elements whose own Space behaviour (activate, toggle, type) must win over the global play/pause shortcut. */
const SPACE_CONTROLS = 'button, input, select, textarea, a[href], summary, [role="button"], [role="checkbox"], [contenteditable="true"]';
const TEXT_CONTROLS = 'input, select, textarea, [contenteditable="true"]';

/**
 * True when Space on `target` should keep its native meaning: form controls always, buttons and links when
 * keyboard-focused (`:focus-visible`). A button that merely kept focus after a mouse click leaves Space to play/pause.
 */
export function spaceActivatesTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const control = target.closest(SPACE_CONTROLS);
  if (!control) return false;
  if (control.matches(TEXT_CONTROLS)) return true;
  try {
    return control.matches(':focus-visible');
  } catch {
    return true; // selector unsupported: prefer native activation
  }
}

const ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z"/></svg>';
const ICON_NEXT = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3.5l6 4.5-6 4.5zM8 3.5l6 4.5-6 4.5z"/></svg>';
const ICON_RESTART = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2.5h2v11H2zM8.5 8l6 4.5v-9zM3.5 8l6 4.5v-9z"/></svg>';

export interface TimelineBar {
  readonly el: HTMLElement;
  /**
   * Binds a scenario's player; draws the event-density ticks from the warheads' detonation times. `nextEvent`
   * gives the seek target of the "jump to next event" control (null: nothing follows).
   */
  setScenario(player: Player, durationSec: number, detTs: ArrayLike<number>, nextEvent?: (t: number) => number | null): void;
  /** Disables all input (e.g. while casualties are computed). */
  setEnabled(on: boolean): void;
  /** Per-frame update; writes to the DOM only when a displayed value changes. */
  update(): void;
  relabel(): void;
  destroy(): void;
}

export interface TimelineBarOptions {
  /** True while a modal dialog is open: the global keyboard shortcuts then do nothing. */
  isBlocked?(): boolean;
  /** Called after the Restart control seeked to 0. */
  onRestart?(): void;
}

export function createTimelineBar(opts: TimelineBarOptions = {}): TimelineBar {
  const restart = h('button', 'tl-btn tl-restart', { type: 'button' });
  restart.innerHTML = ICON_RESTART;
  const play = h('button', 'tl-btn tl-play', { type: 'button' });
  const next = h('button', 'tl-btn tl-next', { type: 'button' });
  next.innerHTML = ICON_NEXT;
  const speedLabel = h('span', 'tl-speed-k');
  const speedButtons = new Map<Speed, HTMLButtonElement>();
  const speeds = h('div', 'tl-speeds', { role: 'group' }, [speedLabel]);
  for (const s of SPEEDS) {
    const b = h('button', 'tl-speed', { type: 'button' }, [`${s}×`]);
    b.addEventListener('click', () => player?.setSpeed(s));
    speedButtons.set(s, b);
    speeds.append(b);
  }

  const canvas = h('canvas', 'tl-density');
  const fill = h('div', 'tl-fill');
  const head = h('div', 'tl-head');
  const track = h('div', 'tl-track', { role: 'slider', tabindex: '0', 'aria-valuemin': '0' }, [canvas, fill, head]);
  const cur = h('span', 'tl-cur');
  const hint = h('span', 'tl-hint');
  const end = h('span', 'tl-end');

  const el = h('footer', 'timeline', {}, [
    h('div', 'tl-controls', {}, [restart, play, next, speeds]),
    h('div', 'tl-scrub', {}, [h('div', 'tl-times', {}, [cur, hint, end]), track]),
  ]);

  const curSlot = new TextSlot(cur);
  const endSlot = new TextSlot(end);

  let player: Player | null = null;
  let duration = 0;
  let detTimes: ArrayLike<number> = [];
  let nextEventOf: (t: number) => number | null = () => null;
  let enabled = true;
  let lastSec = -1;
  let lastPos = -1;
  let lastPlaying: boolean | null = null;
  let lastSpeed: Speed | 0 = 0;

  restart.addEventListener('click', () => {
    if (!player) return;
    player.seek(0);
    opts.onRestart?.();
  });
  play.addEventListener('click', () => player?.toggle());
  /** Seeks (normal seek path: camera jumps, no flash or sound) to just before the next event, if any. */
  const jumpToNext = () => {
    if (!player) return;
    const to = nextEventOf(player.t);
    if (to !== null) player.seek(to);
  };
  next.addEventListener('click', jumpToNext);

  // ---- scrubbing
  let dragging = false;
  const seekToPointer = (e: PointerEvent) => {
    if (!player) return;
    const r = track.getBoundingClientRect();
    const f = r.width > 0 ? Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) : 0;
    player.seek(f * duration);
  };
  track.addEventListener('pointerdown', (e) => {
    if (!enabled || e.button !== 0) return;
    dragging = true;
    track.setPointerCapture(e.pointerId);
    track.classList.add('is-dragging');
    seekToPointer(e);
  });
  track.addEventListener('pointermove', (e) => {
    if (dragging) seekToPointer(e);
  });
  const stopDrag = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    track.classList.remove('is-dragging');
    if (track.hasPointerCapture(e.pointerId)) track.releasePointerCapture(e.pointerId);
  };
  track.addEventListener('pointerup', stopDrag);
  track.addEventListener('pointercancel', stopDrag);

  // ---- keyboard: capture phase on window, so the map's own arrow-key panning does not also fire.
  const onKey = (e: KeyboardEvent) => {
    if (!enabled || !player || opts.isBlocked?.()) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target as Element | null;
    if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    if (e.code === 'Space' || e.key === ' ') {
      if (spaceActivatesTarget(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) player.toggle();
      return;
    }
    if (isNextEventKey(e.key) && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      jumpToNext();
      return;
    }
    const to = seekTarget(player.t, e.key, e.shiftKey, duration);
    if (to === null) return;
    e.preventDefault();
    e.stopPropagation();
    player.seek(to);
  };
  window.addEventListener('keydown', onKey, { capture: true });

  // ---- density ticks (redrawn per scenario and on resize, never per frame)
  const drawDensity = () => {
    const cssW = track.clientWidth;
    const cssH = track.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const bins = Math.max(1, Math.floor(cssW / TICK_PX));
    const d = eventDensity(detTimes, duration, bins);
    const bw = canvas.width / bins;
    const H = canvas.height;
    for (let i = 0; i < bins; i++) {
      const v = d[i]!;
      if (v <= 0) continue;
      const k = Math.sqrt(v); // keep sparse events visible next to the main wave
      const bh = H * (0.18 + 0.72 * k);
      ctx.fillStyle = `rgba(${TICK_RGB}, ${(0.28 + 0.6 * k).toFixed(3)})`;
      ctx.fillRect(Math.floor(i * bw), H - bh, Math.max(1, Math.floor(bw) - Math.round(dpr)), bh);
    }
  };
  const resize = new ResizeObserver(drawDensity);
  resize.observe(track);

  function update(): void {
    if (!player) return;
    const tNow = player.t;
    const sec = Math.floor(tNow);
    if (sec !== lastSec) {
      lastSec = sec;
      curSlot.set(fmtDuration(sec));
      setAttr(track, 'aria-valuenow', String(sec));
      setAttr(track, 'aria-valuetext', fmtDuration(sec));
    }
    const pos = duration > 0 ? Math.round((tNow / duration) * POS_STEPS) : 0;
    if (pos !== lastPos) {
      lastPos = pos;
      const f = pos / POS_STEPS;
      fill.style.transform = `scaleX(${f})`;
      head.style.left = `${f * 100}%`;
    }
    if (player.playing !== lastPlaying) {
      lastPlaying = player.playing;
      play.innerHTML = lastPlaying ? ICON_PAUSE : ICON_PLAY;
      play.classList.toggle('is-playing', lastPlaying);
      setAttr(play, 'aria-label', t(lastPlaying ? 'timeline.pause' : 'timeline.play'));
      setAttr(play, 'title', t(lastPlaying ? 'timeline.pause' : 'timeline.play'));
    }
    if (player.speed !== lastSpeed) {
      lastSpeed = player.speed;
      for (const [s, b] of speedButtons) {
        b.classList.toggle('is-active', s === lastSpeed);
        setAttr(b, 'aria-pressed', String(s === lastSpeed));
      }
    }
  }

  function relabel(): void {
    setAttr(restart, 'aria-label', t('timeline.restart'));
    setAttr(restart, 'title', t('timeline.restart'));
    setAttr(next, 'aria-label', t('timeline.next'));
    setAttr(next, 'aria-keyshortcuts', 'N');
    setAttr(next, 'title', t('timeline.nextTitle'));
    speedLabel.textContent = t('timeline.speed');
    setAttr(speeds, 'aria-label', t('timeline.speed'));
    setAttr(track, 'aria-label', t('timeline.scrubber'));
    setAttr(canvas, 'title', t('timeline.density'));
    hint.textContent = t('timeline.hint');
    setAttr(cur, 'title', t('timeline.elapsed'));
    lastSec = -1;
    lastPlaying = null;
    lastSpeed = 0;
    curSlot.invalidate();
    endSlot.invalidate();
    endSlot.set(fmtDuration(duration));
  }

  relabel();

  return {
    el,
    setScenario(p, durationSec, detTs, nextEvent) {
      player = p;
      nextEventOf = nextEvent ?? (() => null);
      duration = durationSec;
      detTimes = detTs;
      setAttr(track, 'aria-valuemax', String(Math.floor(durationSec)));
      endSlot.set(fmtDuration(durationSec));
      lastSec = -1;
      lastPos = -1;
      lastPlaying = null;
      lastSpeed = 0;
      drawDensity();
      update();
    },
    setEnabled(on) {
      enabled = on;
      el.classList.toggle('is-disabled', !on);
      for (const b of [restart, play, next, ...speedButtons.values()]) b.disabled = !on;
    },
    update,
    relabel,
    destroy() {
      window.removeEventListener('keydown', onKey, { capture: true });
      resize.disconnect();
      el.remove();
    },
  };
}
