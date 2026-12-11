/**
 * Optional sound, synthesised with WebAudio only (no audio files): a quiet ambient hum, an alert tone
 * on a DEFCON change and a low thump per detonation batch. Muted by default; the choice is persisted.
 *
 * The AudioContext is created only after a user gesture. Nodes are created per event (thump, alert),
 * never per frame, and events are driven by detonation counts and DEFCON changes during forward
 * playback, so a seek is silent.
 */

export const AUDIO_KEY = 'aws.audio';
export const SEEN_SPLASH_KEY = 'aws.seenSplash';

/** At most this many detonation thumps per second. */
export const MAX_THUMPS_PER_SEC = 4;

/** Reads the persisted sound choice; anything but `'on'` (including unavailable storage) means muted. */
export function readAudioPref(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): boolean {
  try {
    return storage?.getItem(AUDIO_KEY) === 'on';
  } catch {
    return false;
  }
}

export function writeAudioPref(on: boolean, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(AUDIO_KEY, on ? 'on' : 'off');
  } catch {
    /* storage unavailable */
  }
}

/** Rate limiter: `allow(nowMs)` is true at most `maxPerSec` times in any one-second window. */
export function createThrottle(maxPerSec: number): { allow(nowMs: number): boolean } {
  const minGapMs = 1000 / maxPerSec;
  let last = -Infinity;
  return {
    allow(nowMs) {
      if (nowMs - last < minGapMs) return false;
      last = nowMs;
      return true;
    },
  };
}

/**
 * Whether a frame step is a forward playback crossing that may make sound. Seeks (backwards, large
 * jumps, or while paused) are silent. `maxStepSec` is the largest single playback frame step.
 */
export function isPlaybackStep(playing: boolean, prevT: number, t: number, maxStepSec: number): boolean {
  return playing && t > prevT && t - prevT <= maxStepSec;
}

export interface Audio {
  /** Current user choice (not whether a context exists yet). */
  readonly enabled: boolean;
  /** Applies the choice immediately; call from a click handler so the context may start. */
  setEnabled(on: boolean): void;
  /** Detonation batch of `yieldKt` total; throttled. Call only for forward playback crossings. */
  thump(yieldKt: number): void;
  /** DEFCON level changed during forward playback. */
  alert(level: number): void;
  /** One soft tone: a decision point has opened (Decision mode). */
  cue(): void;
  destroy(): void;
}

export function createAudio(initial: boolean): Audio {
  let enabled = initial;
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  const throttle = createThrottle(MAX_THUMPS_PER_SEC);

  const startHum = (c: AudioContext, out: AudioNode): void => {
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const hum = c.createGain();
    hum.gain.value = 0.05;
    lp.connect(hum).connect(out);
    for (const f of [55, 82.4, 110.3]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(lp);
      o.start();
    }
    // Slow tremor on the hum level.
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = 0.12;
    depth.gain.value = 0.015;
    lfo.connect(depth).connect(hum.gain);
    lfo.start();
  };

  const ensure = (): boolean => {
    if (!enabled) return false;
    if (!ctx) {
      const Ctor = globalThis.AudioContext ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return false;
      try {
        ctx = new Ctor();
      } catch {
        return false;
      }
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      startHum(ctx, master);
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    master!.gain.setTargetAtTime(0.8, ctx.currentTime, 0.05);
    return true;
  };

  // A persisted "on" cannot start audio until the first gesture of this visit.
  const gesture = (): void => {
    window.removeEventListener('pointerdown', gesture, true);
    window.removeEventListener('keydown', gesture, true);
    ensure();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('pointerdown', gesture, true);
    window.addEventListener('keydown', gesture, true);
  }

  const envelope = (c: AudioContext, peak: number, attack: number, decay: number): GainNode => {
    const g = c.createGain();
    const t0 = c.currentTime;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
    return g;
  };

  return {
    get enabled() {
      return enabled;
    },
    setEnabled(on) {
      enabled = on;
      if (on) {
        ensure();
      } else if (ctx && master) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(0, ctx.currentTime); // mute at once
        void ctx.suspend().catch(() => undefined);
      }
    },
    thump(yieldKt) {
      if (!enabled || !ctx || !master || ctx.state !== 'running') return;
      if (!throttle.allow(performance.now())) return;
      // Louder and longer for bigger batches, saturating (log scale).
      const k = Math.min(1, Math.log10(1 + Math.max(0, yieldKt)) / 4);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(95, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(32, ctx.currentTime + 0.5);
      const g = envelope(ctx, 0.35 + 0.55 * k, 0.01, 0.55 + 0.9 * k);
      o.connect(g).connect(master);
      o.start();
      o.stop(ctx.currentTime + 1.6);
    },
    alert(level) {
      if (!enabled || !ctx || !master || ctx.state !== 'running') return;
      // Two short tones; lower DEFCON number (more severe) means a higher pitch and more pulses.
      const pulses = level <= 2 ? 3 : 2;
      const f = level <= 2 ? 660 : 440;
      for (let i = 0; i < pulses; i++) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = f;
        const g = ctx.createGain();
        const t0 = ctx.currentTime + i * 0.28;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.18, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
        o.connect(g).connect(master);
        o.start(t0);
        o.stop(t0 + 0.25);
      }
    },
    cue() {
      if (!enabled || !ctx || !master || ctx.state !== 'running') return;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 392;
      const g = envelope(ctx, 0.12, 0.04, 0.9);
      o.connect(g).connect(master);
      o.start();
      o.stop(ctx.currentTime + 1);
    },
    destroy() {
      window.removeEventListener('pointerdown', gesture, true);
      window.removeEventListener('keydown', gesture, true);
      void ctx?.close().catch(() => undefined);
      ctx = null;
      master = null;
    },
  };
}
