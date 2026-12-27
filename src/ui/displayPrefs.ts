// Display settings for accessibility: reduced motion and high contrast. They start from the system settings
// (prefers-reduced-motion, prefers-contrast) and, once changed in the Display section, are kept in localStorage.
// Applied as classes on the app root (`is-reduced-motion`, `is-high-contrast`); main.css does the rest.
import { t } from '../i18n';
import { h } from './dom';

export interface DisplayPrefs {
  reducedMotion: boolean;
  highContrast: boolean;
}

const KEY = 'aws.display';

type Query = (q: string) => boolean;
const systemQuery: Query = (q) => typeof matchMedia === 'function' && matchMedia(q).matches;

/** Saved settings, or the system's when none were saved (or the saved value is unreadable). */
export function loadDisplayPrefs(storage: Pick<Storage, 'getItem'> | null = safeStorage(), query: Query = systemQuery): DisplayPrefs {
  const sys: DisplayPrefs = {
    reducedMotion: query('(prefers-reduced-motion: reduce)'),
    highContrast: query('(prefers-contrast: more)') || query('(forced-colors: active)'),
  };
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return sys;
    const v = JSON.parse(raw) as Partial<DisplayPrefs>;
    return {
      reducedMotion: typeof v.reducedMotion === 'boolean' ? v.reducedMotion : sys.reducedMotion,
      highContrast: typeof v.highContrast === 'boolean' ? v.highContrast : sys.highContrast,
    };
  } catch {
    return sys;
  }
}

export function saveDisplayPrefs(p: DisplayPrefs, storage: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  try {
    storage?.setItem(KEY, JSON.stringify(p));
  } catch {
    // Private mode or storage full: the setting still applies for this visit.
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function applyDisplayPrefs(root: HTMLElement, p: DisplayPrefs): void {
  root.classList.toggle('is-reduced-motion', p.reducedMotion);
  root.classList.toggle('is-high-contrast', p.highContrast);
}

export interface DisplayPanel {
  readonly el: HTMLElement;
  readonly prefs: DisplayPrefs;
  relabel(): void;
}

/** The Display section (left panel): two switches, applied and saved at once. */
export function createDisplayPanel(root: HTMLElement, prefs: DisplayPrefs = loadDisplayPrefs()): DisplayPanel {
  const state: DisplayPrefs = { ...prefs };
  applyDisplayPrefs(root, state);
  const heading = h('h2', 'pn-heading');
  const keys: (keyof DisplayPrefs)[] = ['reducedMotion', 'highContrast'];
  const texts = keys.map(() => h('span', 'ly-text'));
  const rows = keys.map((key, i) => {
    const input = h('input', 'ly-input', { type: 'checkbox', 'data-pref': key });
    input.checked = state[key];
    input.addEventListener('change', () => {
      state[key] = input.checked;
      applyDisplayPrefs(root, state);
      saveDisplayPrefs(state);
    });
    return h('label', 'ly-row', {}, [input, h('span', 'ly-box', { 'aria-hidden': 'true' }), texts[i]!]);
  });
  const el = h('section', 'pn-section ly dp', {}, [heading, h('div', 'ly-list', {}, rows)]);
  const relabel = (): void => {
    heading.textContent = t('display.title');
    texts[0]!.textContent = t('display.reducedMotion');
    texts[1]!.textContent = t('display.highContrast');
  };
  relabel();
  return { el, prefs: state, relabel };
}
