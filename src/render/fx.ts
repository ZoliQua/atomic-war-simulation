/**
 * Screen effects (DOM/CSS, no WebGL passes): white flash overlay, map shake and scanlines.
 * Reduced motion (the system setting, or the app's Display setting): no shake and a dimmer flash.
 */
export interface Fx {
  /** Brief white flash, intensity 0..1. */
  flash(intensity: number): void;
  /** Short shake of the map container, intensity 0..1 (≤ 6 px). Ignored for reduced motion. */
  shake(intensity: number): void;
  setScanlines(on: boolean): void;
  destroy(): void;
}

const FLASH_MS = 400;
const FLASH_PEAK = 0.32; // subtle: spec asks for a fine screen flash on large waves
const FLASH_PEAK_REDUCED = 0.12;
const SHAKE_MS = 300;
const SHAKE_PX = 6;
/** A dense wave delivers batches every frame: pulse at most this often instead of holding a white veil. */
const FLASH_COOLDOWN_MS = 900;
/** Hard floor between flashes, even for a much bigger batch: at most three flashes per second (WCAG 2.3.1). */
const FLASH_MIN_GAP_MS = 334;
const SHAKE_COOLDOWN_MS = 700;

/** Flash intensity for a batch of detonations (Σ yield in kt). */
export const flashIntensity = (sumKt: number): number => Math.min(1, sumKt / 5000);

/** Screen response to a batch of new detonations: flash always, shake only on High quality. */
export function detonationFx(fx: Fx, sumKt: number, quality: 'high' | 'normal'): void {
  if (!(sumKt > 0)) return;
  const k = flashIntensity(sumKt);
  fx.flash(k);
  if (quality === 'high') fx.shake(k);
}

/**
 * @param overlayParent element that receives the full-screen overlays (flash, scanlines)
 * @param shakeTarget element shaken via CSS transform (the map container)
 * @param isReduced whether motion is reduced now (read at every effect); defaults to the system setting
 */
export function createFx(
  overlayParent: HTMLElement,
  shakeTarget: HTMLElement,
  isReduced: () => boolean = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
): Fx {

  const overlay = (cls: string, css: Partial<CSSStyleDeclaration>): HTMLDivElement => {
    const el = document.createElement('div');
    el.className = cls;
    Object.assign(el.style, { position: 'fixed', inset: '0', pointerEvents: 'none', ...css });
    overlayParent.append(el);
    return el;
  };

  const flashEl = overlay('fx-flash', {
    background: 'radial-gradient(ellipse at center, rgba(255,250,240,1) 0%, rgba(255,236,214,0.85) 55%, rgba(255,214,180,0.6) 100%)',
    opacity: '0',
    zIndex: '20',
    mixBlendMode: 'screen',
  });
  const scanEl = overlay('fx-scanlines', {
    background:
      'repeating-linear-gradient(to bottom, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,0.22) 3px, rgba(0,0,0,0) 4px)',
    display: 'none',
    zIndex: '19',
  });

  let flashAnim: Animation | null = null;
  let flashPeak = 0;
  let flashStart = -Infinity;
  let shakeAnim: Animation | null = null;
  let shakeAmp = 0;
  let shakeStart = -Infinity;

  return {
    flash(intensity) {
      const k = Math.min(1, Math.max(0, intensity));
      if (k <= 0) return;
      const peak = k * (isReduced() ? FLASH_PEAK_REDUCED : FLASH_PEAK);
      // Coalesce batches arriving every frame: pulse after the cooldown, or sooner only for a much bigger batch.
      const since = performance.now() - flashStart;
      if (since < FLASH_MIN_GAP_MS || (since < FLASH_COOLDOWN_MS && peak <= flashPeak * 1.5)) return;
      flashPeak = peak;
      flashStart = performance.now();
      flashAnim?.cancel();
      flashAnim = flashEl.animate([{ opacity: peak }, { opacity: 0 }], { duration: FLASH_MS, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' });
    },
    shake(intensity) {
      if (isReduced()) return;
      const k = Math.min(1, Math.max(0, intensity));
      if (k <= 0) return;
      const amp = k * SHAKE_PX;
      if (performance.now() - shakeStart < SHAKE_COOLDOWN_MS && amp <= shakeAmp * 1.5) return;
      shakeAmp = amp;
      shakeStart = performance.now();
      const frames: Keyframe[] = [];
      const steps = 7;
      for (let i = 0; i <= steps; i++) {
        const decay = 1 - i / steps;
        const a = amp * decay;
        const x = i === steps ? 0 : (Math.random() * 2 - 1) * a;
        const y = i === steps ? 0 : (Math.random() * 2 - 1) * a;
        frames.push({ transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)` });
      }
      shakeAnim?.cancel();
      shakeAnim = shakeTarget.animate(frames, { duration: SHAKE_MS, easing: 'linear' });
    },
    setScanlines(on) {
      scanEl.style.display = on ? 'block' : 'none';
    },
    destroy() {
      flashAnim?.cancel();
      shakeAnim?.cancel();
      flashEl.remove();
      scanEl.remove();
    },
  };
}
