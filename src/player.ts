export type Speed = 1 | 10 | 60 | 600;

/** Largest real-time step applied per call, so a backgrounded tab does not jump. */
const MAX_STEP_SEC = 1;

/**
 * Playback clock for the scripted timeline. `t` is simulated seconds in [0, duration].
 * The app drives `step` from requestAnimationFrame; listeners receive the current `t`
 * whenever `t` or the playing state changes.
 */
export class Player {
  t = 0;
  speed: Speed = 60;
  playing = false;
  /** Incremented by every `seek`, so a renderer can tell a seek from a playback step of the same size. */
  seekSeq = 0;

  private readonly listeners = new Set<(t: number) => void>();

  constructor(private readonly durationSec: number) {}

  play(): void {
    if (this.t >= this.durationSec) this.t = 0;
    this.playing = true;
    this.emit();
  }

  pause(): void {
    this.playing = false;
    this.emit();
  }

  toggle(): void {
    if (this.playing) this.pause();
    else this.play();
  }

  setSpeed(s: Speed): void {
    this.speed = s;
    this.emit();
  }

  seek(t: number): void {
    if (Number.isNaN(t)) return;
    this.t = clamp(t, 0, this.durationSec);
    this.seekSeq++;
    this.emit();
  }

  step(realDtSec: number): void {
    if (!this.playing) return;
    if (Number.isNaN(realDtSec) || realDtSec < 0) return;
    const dt = Math.min(realDtSec, MAX_STEP_SEC);
    if (dt === 0) return;
    const next = this.t + dt * this.speed;
    if (next >= this.durationSec) {
      this.t = this.durationSec;
      this.playing = false;
    } else {
      this.t = next;
    }
    this.emit();
  }

  on(cb: (t: number) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emit(): void {
    for (const cb of this.listeners) cb(this.t);
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
