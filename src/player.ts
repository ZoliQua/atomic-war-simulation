export type Speed = 1 | 10 | 60 | 600;

/** Largest real-time step applied per call, so a backgrounded tab does not jump. */
const MAX_STEP_SEC = 1;

/**
 * Playback clock for the scripted timeline. `t` is simulated seconds in [0, end], where `end` is the duration or a
 * lower limit set with `setLimit` (Decision mode).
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
  private limitSec: number | null = null;

  constructor(private durationSec: number) {}

  /** Length of the timeline in simulated seconds. */
  get duration(): number {
    return this.durationSec;
  }

  /** Furthest reachable time: the limit if one is set (capped by the duration), else the duration. */
  get end(): number {
    return this.limitSec === null ? this.durationSec : Math.min(this.limitSec, this.durationSec);
  }

  /**
   * Caps playback and seeking at `sec` (null: the full duration again). Playback that reaches the limit stops there,
   * paused. A limit below the current time pulls `t` back to it (counted as a seek).
   */
  setLimit(sec: number | null): void {
    if (sec !== null && Number.isNaN(sec)) return;
    this.limitSec = sec === null ? null : Math.max(0, sec);
    this.reclamp();
  }

  /** Changes the timeline length; `t` is clamped into the new range (counted as a seek if it moves). */
  setDuration(sec: number): void {
    if (Number.isNaN(sec)) return;
    this.durationSec = Math.max(0, sec);
    this.reclamp();
  }

  play(): void {
    const end = this.end;
    if (this.t >= end) {
      // With any limit set (Decision mode), wait at it for the limit to be raised or lifted instead of rewinding.
      if (this.limitSec !== null) return;
      this.t = 0;
    }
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
    this.t = clamp(t, 0, this.end);
    this.seekSeq++;
    this.emit();
  }

  step(realDtSec: number): void {
    if (!this.playing) return;
    if (Number.isNaN(realDtSec) || realDtSec < 0) return;
    const dt = Math.min(realDtSec, MAX_STEP_SEC);
    if (dt === 0) return;
    const next = this.t + dt * this.speed;
    const end = this.end;
    if (next >= end) {
      this.t = end;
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

  private reclamp(): void {
    const end = this.end;
    if (this.t <= end) return;
    this.t = end;
    this.playing = false;
    this.seekSeq++;
    this.emit();
  }

  private emit(): void {
    for (const cb of this.listeners) cb(this.t);
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
