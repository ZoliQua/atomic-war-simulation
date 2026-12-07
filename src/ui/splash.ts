import { getLocale, LOCALES, setLocale, t, type Locale } from '../i18n';
import { SEEN_SPLASH_KEY } from './audio';
import { h, setAttr } from './dom';

/** True until the splash has been dismissed once on this browser. */
export function shouldShowSplash(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): boolean {
  try {
    return storage?.getItem(SEEN_SPLASH_KEY) !== '1';
  } catch {
    return true;
  }
}

export function markSplashSeen(storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(SEEN_SPLASH_KEY, '1');
  } catch {
    /* storage unavailable */
  }
}

/** Minimal player surface the gate needs. */
export interface Pausable {
  playing: boolean;
  play(): void;
  pause(): void;
}

/**
 * Pauses playback while any overlay is open and restores the previous state when the last one closes. Holds nest
 * (reference-counted): the first `hold()` records whether the player was playing and pauses it; playback resumes
 * only when every hold has been released, and only if it was playing (or a play was requested) meanwhile.
 */
export function createPlaybackGate(getPlayer: () => Pausable | null): {
  hold(): void;
  release(): void;
  /** Start playback now, or when the gate is fully released if it is held. */
  requestPlay(): void;
  readonly held: boolean;
} {
  let holds = 0;
  let wasPlaying = false;
  return {
    hold() {
      if (holds++ > 0) return;
      const p = getPlayer();
      wasPlaying = !!p?.playing;
      if (wasPlaying) p!.pause();
    },
    release() {
      if (holds === 0) return;
      if (--holds > 0) return;
      if (wasPlaying) getPlayer()?.play();
      wasPlaying = false;
    },
    requestPlay() {
      if (holds > 0) wasPlaying = true;
      else getPlayer()?.play();
    },
    get held() {
      return holds > 0;
    },
  };
}

export interface Splash {
  readonly el: HTMLElement;
  open(): void;
  close(): void;
  readonly isOpen: boolean;
  relabel(): void;
}

export function createSplash(opts: { onOpenMethodology(): void; onOpen?(): void; onClose?(): void }): Splash {
  const title = h('h1', 'splash-title');
  const sub = h('p', 'splash-sub');
  const heading = h('h2', 'splash-heading');
  const body = h('p', 'splash-body');
  const sources = h('p', 'splash-sources');
  const langButtons = new Map<Locale, HTMLButtonElement>();
  const lang = h('div', 'splash-lang', { role: 'group' });
  for (const l of LOCALES) {
    const b = h('button', 'splash-lang-btn', { type: 'button', lang: l }, [l.toUpperCase()]);
    b.addEventListener('click', () => {
      if (getLocale() !== l) setLocale(l);
    });
    langButtons.set(l, b);
    lang.append(b);
  }
  const method = h('button', 'splash-link', { type: 'button' });
  const enter = h('button', 'splash-enter', { type: 'button' });
  const box = h('div', 'splash-box', { role: 'dialog', 'aria-modal': 'true' }, [
    title, sub, lang, heading, body, sources, h('div', 'splash-actions', {}, [method, enter]),
  ]);
  const el = h('div', 'splash', {}, [box]);
  el.hidden = true;

  let open = false;
  const close = (): void => {
    if (!open) return;
    open = false;
    el.hidden = true;
    markSplashSeen();
    opts.onClose?.();
  };
  enter.addEventListener('click', close);
  // Open the methodology first, so its playback hold is taken before the splash releases its own.
  method.addEventListener('click', () => {
    opts.onOpenMethodology();
    close();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });

  function relabel(): void {
    title.textContent = t('app.title');
    sub.textContent = t('app.subtitle');
    heading.textContent = t('splash.heading');
    body.textContent = t('splash.body');
    sources.textContent = t('splash.sources');
    method.textContent = t('splash.method');
    enter.textContent = t('splash.enter');
    setAttr(lang, 'aria-label', t('topbar.language'));
    setAttr(box, 'aria-label', t('app.title'));
    const cur = getLocale();
    for (const [l, b] of langButtons) {
      b.classList.toggle('is-active', l === cur);
      setAttr(b, 'aria-pressed', String(l === cur));
    }
  }
  relabel();

  return {
    el,
    open() {
      if (open) return;
      open = true;
      el.hidden = false;
      relabel();
      enter.focus();
      opts.onOpen?.();
    },
    close,
    get isOpen() {
      return open;
    },
    relabel,
  };
}
