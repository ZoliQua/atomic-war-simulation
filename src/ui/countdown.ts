/**
 * Decision countdown. Pure UI timing: never touches the sim. Ticks are emitted on
 * whole seconds of remaining time; the countdown freezes while the page is hidden.
 */

export interface Countdown {
  readonly remaining: number;
  start(sec: number): void;
  pause(): void;
  resume(): void;
  cancel(): void;
  onTick(cb: (remaining: number) => void): () => void;
  onExpire(cb: () => void): () => void;
}

export interface CountdownOptions {
  now?: () => number;
  doc?: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>;
}

export const NO_LIMIT_KEY = 'aws.noTimeLimit';

export function loadNoLimit(): boolean {
  try {
    return globalThis.localStorage?.getItem(NO_LIMIT_KEY) === '1';
  } catch {
    /* storage unavailable */
  }
  return false;
}

export function saveNoLimit(on: boolean): void {
  try {
    globalThis.localStorage?.setItem(NO_LIMIT_KEY, on ? '1' : '0');
  } catch {
    /* storage unavailable */
  }
}

export function createCountdown(opts: CountdownOptions = {}): Countdown {
  const now = opts.now ?? (() => Date.now());
  const doc = opts.doc ?? (typeof document !== 'undefined' ? document : undefined);

  const tickCbs = new Set<(r: number) => void>();
  const expireCbs = new Set<() => void>();

  let armed = false; // started, not cancelled/expired
  let userPaused = false;
  let remainingMs = 0;
  let deadline = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const isRunning = () => armed && !userPaused && !(doc?.hidden ?? false);

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function schedule() {
    clearTimer();
    const rem = deadline - now();
    const nextSec = Math.max(0, Math.ceil(rem / 1000) - 1);
    const wait = Math.max(0, rem - nextSec * 1000);
    timer = setTimeout(fire, wait);
  }

  function fire() {
    timer = null;
    if (!isRunning()) return;
    remainingMs = Math.max(0, deadline - now());
    const secs = Math.ceil(remainingMs / 1000);
    for (const cb of [...tickCbs]) cb(secs);
    if (remainingMs <= 0) {
      armed = false;
      for (const cb of [...expireCbs]) cb();
      return;
    }
    if (isRunning()) schedule();
  }

  function freeze() {
    if (timer !== null) {
      clearTimer();
      remainingMs = Math.max(0, deadline - now());
    }
  }

  function thaw() {
    if (!isRunning() || timer !== null) return;
    deadline = now() + remainingMs;
    schedule();
  }

  const onVisibility = () => {
    if (doc?.hidden) freeze();
    else thaw();
  };
  doc?.addEventListener('visibilitychange', onVisibility);

  return {
    get remaining() {
      const ms = timer !== null ? Math.max(0, deadline - now()) : remainingMs;
      return Math.ceil(ms / 1000);
    },
    start(sec) {
      clearTimer();
      armed = true;
      userPaused = false;
      remainingMs = Math.max(0, sec) * 1000;
      thaw();
    },
    pause() {
      if (!armed || userPaused) return;
      freeze();
      userPaused = true;
    },
    resume() {
      if (!armed || !userPaused) return;
      userPaused = false;
      thaw();
    },
    cancel() {
      clearTimer();
      armed = false;
      userPaused = false;
    },
    onTick(cb) {
      tickCbs.add(cb);
      return () => void tickCbs.delete(cb);
    },
    onExpire(cb) {
      expireCbs.add(cb);
      return () => void expireCbs.delete(cb);
    },
  };
}
