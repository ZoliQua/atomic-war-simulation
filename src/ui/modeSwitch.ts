import { t } from '../i18n';
import { h, setAttr } from './dom';

/** Scripted playback (Mode A) or the interactive Decision mode (Mode B). */
export type AppMode = 'playback' | 'decision';

const MODE_KEY = 'aws.mode';
const MODES: readonly AppMode[] = ['playback', 'decision'];

/** The saved mode; `'playback'` when nothing valid is stored or storage is unavailable. */
export function loadMode(): AppMode {
  try {
    const v = globalThis.localStorage?.getItem(MODE_KEY);
    if (v === 'playback' || v === 'decision') return v;
  } catch {
    /* storage unavailable */
  }
  return 'playback';
}

export function saveMode(m: AppMode): void {
  try {
    globalThis.localStorage?.setItem(MODE_KEY, m);
  } catch {
    /* storage unavailable */
  }
}

export interface ModeSwitch {
  readonly el: HTMLElement;
  /** Re-applies the labels and the active state (call after a locale or mode change). */
  relabel(): void;
}

/** Two-state "Playback | Decision" switch for the top bar, styled like the language switch. */
export function createModeSwitch(opts: { getMode(): AppMode; onMode(m: AppMode): void }): ModeSwitch {
  const el = h('div', 'tb-mode', { role: 'group' });
  const buttons = new Map<AppMode, HTMLButtonElement>();
  MODES.forEach((m, i) => {
    if (i > 0) el.append(h('span', 'tb-sep', { 'aria-hidden': 'true' }, ['|']));
    const b = h('button', 'tb-mode-btn', { type: 'button' });
    b.addEventListener('click', () => {
      if (opts.getMode() === m) return;
      opts.onMode(m);
      relabel();
    });
    buttons.set(m, b);
    el.append(b);
  });

  function relabel(): void {
    setAttr(el, 'aria-label', t('mode.label'));
    const cur = opts.getMode();
    for (const [m, b] of buttons) {
      b.textContent = t(m === 'playback' ? 'mode.playback' : 'mode.decision');
      b.classList.toggle('is-active', m === cur);
      setAttr(b, 'aria-pressed', String(m === cur));
    }
  }

  relabel();
  return { el, relabel };
}
