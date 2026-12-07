import type { ScenarioEvent } from '../sim/types';
import type { DeckHandle } from './deck';

type CameraEvent = Extract<ScenarioEvent, { kind: 'camera' }>;

/**
 * Largest forward step treated as playback (max speed 600× × 1 s step cap). Bigger forward jumps and any
 * backward move are seeks: the camera jumps to the latest camera event ≤ t without animation.
 */
const PLAYBACK_STEP_SEC = 600;
/** Minimum flight time when resuming after the user took over. */
const RESUME_MIN_SEC = 1.5;

/**
 * Follows the scenario's `camera` meta events: flies to an event when playback crosses its `t`,
 * jumps on seeks, and stops as soon as the user moves the map, until `resume()`.
 */
export class CameraDirector {
  userTookOver = false;

  private readonly events: CameraEvent[];
  private lastT: number | null = null;
  private applied: CameraEvent | null = null;
  private readonly offInteract: () => void;
  private readonly takeoverListeners = new Set<(tookOver: boolean) => void>();

  constructor(
    private readonly deck: DeckHandle,
    meta: ScenarioEvent[],
  ) {
    this.events = meta.filter((e): e is CameraEvent => e.kind === 'camera').sort((a, b) => a.t - b.t);
    this.offInteract = deck.onUserInteract(() => this.setTookOver(true));
  }

  /** Called with the new value whenever `userTookOver` changes (user moved the map / `resume()`). Returns an unsubscribe. */
  onTakeoverChange(cb: (tookOver: boolean) => void): () => void {
    this.takeoverListeners.add(cb);
    return () => this.takeoverListeners.delete(cb);
  }

  /** Unsubscribes from the map's user-interaction events; call before replacing this director. */
  dispose(): void {
    this.offInteract();
    this.takeoverListeners.clear();
  }

  /** `seeked`: the move came from an explicit seek, so jump even if it looks like a playback step. */
  update(t: number, seeked = false): void {
    const prev = this.lastT;
    this.lastT = t;
    if (this.userTookOver) return;
    const target = this.latestAt(t);
    if (!target || target === this.applied) return;
    const playing = !seeked && prev !== null && t >= prev && t - prev <= PLAYBACK_STEP_SEC && target.t > prev;
    this.go(target, playing ? target.durationSec : 0);
  }

  /**
   * Hands the camera back to the scenario: flies to the camera event in force at `atT` (default: the last updated
   * time). Pass the seek target when resuming as part of a seek (e.g. Restart), so the seek itself does not jump again.
   */
  resume(atT: number | null = this.lastT): void {
    this.setTookOver(false);
    const target = atT === null ? null : this.latestAt(atT);
    if (target) this.go(target, Math.max(RESUME_MIN_SEC, target.durationSec));
    else this.applied = null;
  }

  private setTookOver(v: boolean): void {
    if (this.userTookOver === v) return;
    this.userTookOver = v;
    for (const cb of [...this.takeoverListeners]) cb(v);
  }

  private go(e: CameraEvent, durationSec: number): void {
    this.applied = e;
    this.deck.flyTo({ center: e.center, zoom: e.zoom, durationSec });
  }

  /** Latest camera event with `t <= time`, or null. */
  private latestAt(time: number): CameraEvent | null {
    let lo = 0;
    let hi = this.events.length;
    while (lo < hi) {
      const m = (lo + hi) >>> 1;
      if (this.events[m]!.t <= time) lo = m + 1;
      else hi = m;
    }
    return lo > 0 ? this.events[lo - 1]! : null;
  }
}
