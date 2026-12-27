import { fmtDuration, fmtUtcDate, getLocale, loc, LOCALES, setLocale, t, type Locale } from '../i18n';
import type { Scenario, SimState } from '../sim/types';
import { h, setAttr, TextSlot } from './dom';
import { createModeSwitch, type AppMode } from './modeSwitch';

export type Quality = 'high' | 'normal';

const DAY_MS = 86_400_000;
const PAD2: readonly string[] = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

/** `HH:MM:SS` of an epoch-millisecond timestamp in UTC (integer arithmetic, no Date object). */
export function utcClock(ms: number): string {
  const s = Math.floor((((ms % DAY_MS) + DAY_MS) % DAY_MS) / 1000);
  return `${PAD2[Math.floor(s / 3600)]}:${PAD2[Math.floor(s / 60) % 60]}:${PAD2[s % 60]}`;
}

export interface TopBarOptions {
  getQuality(): Quality;
  onQuality(q: Quality): void;
  getAudio(): boolean;
  onAudio(on: boolean): void;
  /** Reopens the splash screen. */
  onAbout(): void;
  /** Opens the methodology panel. */
  onMethodology(): void;
  /** Copies a link to what is on screen. */
  onShare(): void;
  /** Prints a report of what is on screen. */
  onReport(): void;
  getMode(): AppMode;
  /** The viewer picked the other mode in the "Playback | Decision" switch. */
  onMode(m: AppMode): void;
}

export interface TopBar {
  readonly el: HTMLElement;
  /** Per-frame update; writes to the DOM only when a displayed value changes. */
  update(s: SimState, scenario: Scenario): void;
  /** Re-applies every translated string (call after a locale change). */
  relabel(): void;
}

export function createTopBar(opts: TopBarOptions): TopBar {
  const label = h('span', 'tb-label');
  const title = h('span', 'tb-title');
  const date = h('span', 'tb-date');
  const utc = h('span', 'tb-utc');
  const elapsed = h('span', 'tb-elapsed');
  const defcon = h('div', 'tb-defcon', { 'data-level': '5', role: 'status' });
  const defconText = h('span', 'tb-defcon-text');
  defcon.append(defconText);

  const langButtons = new Map<Locale, HTMLButtonElement>();
  const lang = h('div', 'tb-lang', { role: 'group' });
  LOCALES.forEach((l, i) => {
    if (i > 0) lang.append(h('span', 'tb-sep', { 'aria-hidden': 'true' }, ['|']));
    const b = h('button', 'tb-lang-btn', { type: 'button', lang: l }, [l.toUpperCase()]);
    b.addEventListener('click', () => {
      if (getLocale() !== l) setLocale(l);
    });
    langButtons.set(l, b);
    lang.append(b);
  });

  const toggle = (cls: string) => {
    const k = h('span', 'tb-toggle-k');
    const v = h('span', 'tb-toggle-v');
    const b = h('button', `tb-toggle ${cls}`, { type: 'button' }, [k, v]);
    return { b, k, v };
  };
  const quality = toggle('tb-quality');
  const sound = toggle('tb-sound');
  quality.b.addEventListener('click', () => {
    opts.onQuality(opts.getQuality() === 'high' ? 'normal' : 'high');
    relabel();
  });
  sound.b.addEventListener('click', () => {
    opts.onAudio(!opts.getAudio());
    relabel();
  });

  const mode = createModeSwitch({ getMode: opts.getMode, onMode: opts.onMode });

  const about = h('button', 'tb-info', { type: 'button' });
  const method = h('button', 'tb-info', { type: 'button' });
  const share = h('button', 'tb-info tb-share', { type: 'button' });
  share.addEventListener('click', () => opts.onShare());
  const report = h('button', 'tb-info tb-report', { type: 'button' });
  report.addEventListener('click', () => opts.onReport());
  about.addEventListener('click', () => opts.onAbout());
  method.addEventListener('click', () => opts.onMethodology());

  const el = h('header', 'topbar', {}, [
    h('div', 'tb-scenario', {}, [h('span', 'tb-dot', { 'aria-hidden': 'true' }), label, title]),
    h('div', 'tb-time', {}, [date, h('span', 'tb-utc-k', {}, ['UTC']), utc, elapsed]),
    defcon,
    h('div', 'tb-controls', {}, [mode.el, lang, share, report, method, about, quality.b, sound.b]),
  ]);

  const titleSlot = new TextSlot(title);
  const dateSlot = new TextSlot(date);
  const utcSlot = new TextSlot(utc);
  const elapsedSlot = new TextSlot(elapsed);
  const defconSlot = new TextSlot(defconText);

  let scenarioRef: Scenario | null = null;
  let startMs = 0;
  let lastSec = -1;
  let lastDay = Number.NaN;
  let lastDefcon = 0;

  function relabel(): void {
    label.textContent = t('topbar.scenario');
    setAttr(utc.parentElement!, 'title', t('topbar.clock'));
    setAttr(elapsed, 'title', t('timeline.elapsed'));
    setAttr(lang, 'aria-label', t('topbar.language'));
    const cur = getLocale();
    for (const [l, b] of langButtons) {
      b.classList.toggle('is-active', l === cur);
      setAttr(b, 'aria-pressed', String(l === cur));
    }
    mode.relabel();
    about.textContent = t('topbar.about');
    method.textContent = t('topbar.methodology');
    share.textContent = t('share.button');
    setAttr(share, 'title', t('share.title'));
    report.textContent = t('report.button');
    setAttr(report, 'title', t('report.title'));
    const q = opts.getQuality();
    quality.k.textContent = t('topbar.quality');
    quality.v.textContent = t(q === 'high' ? 'quality.high' : 'quality.normal');
    setAttr(quality.b, 'aria-pressed', String(q === 'high'));
    const on = opts.getAudio();
    sound.k.textContent = t('topbar.sound');
    sound.v.textContent = t(on ? 'topbar.on' : 'topbar.off');
    setAttr(sound.b, 'aria-pressed', String(on));
    // Force every dynamic value to be rewritten on the next update.
    scenarioRef = null;
    lastSec = -1;
    lastDay = Number.NaN;
    lastDefcon = 0;
    for (const s of [titleSlot, dateSlot, utcSlot, elapsedSlot, defconSlot]) s.invalidate();
  }

  function update(s: SimState, scenario: Scenario): void {
    if (scenario !== scenarioRef) {
      scenarioRef = scenario;
      startMs = Date.parse(scenario.startUtc);
      titleSlot.set(loc(scenario.title));
      lastSec = -1;
      lastDay = Number.NaN;
    }
    const sec = Math.floor(s.t);
    if (sec !== lastSec) {
      lastSec = sec;
      const ms = startMs + sec * 1000;
      utcSlot.set(utcClock(ms));
      elapsedSlot.set(fmtDuration(sec));
      const day = Math.floor(ms / DAY_MS);
      if (day !== lastDay) {
        lastDay = day;
        dateSlot.set(fmtUtcDate(ms));
      }
    }
    if (s.defcon !== lastDefcon) {
      lastDefcon = s.defcon;
      defcon.dataset.level = String(s.defcon);
      defconSlot.set(t('topbar.defcon', { n: s.defcon }));
    }
  }

  relabel();
  return { el, update, relabel };
}
