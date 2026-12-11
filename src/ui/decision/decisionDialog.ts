import { LEVELS } from '../../decision/ladder';
import type { Decision, DecisionPoint, Level, StrikePick } from '../../decision/types';
import { loc, t } from '../../i18n';
import type { Countdown } from '../countdown';
import { h, setAttr, TextSlot } from '../dom';

export interface DecisionDialogOptions {
  countdown: Countdown;
  noLimit: () => boolean;
  onDecide(d: Decision): void;
  onPickTargets(): Promise<StrikePick[] | null>;
  confirmFull(): Promise<boolean>;
  cue?(): void;
}

export interface DecisionDialog {
  readonly el: HTMLElement;
  open(p: DecisionPoint): void;
  close(): void;
  relabel(): void;
  readonly isOpen: boolean;
}

/**
 * Non-blocking decision panel over the map (the map stays clickable for the target picker). While targets are
 * being picked it collapses to a compact bar with the remaining time. A generation token discards any promise
 * that resolves after the dialog was closed or re-opened (expiry, new decision point).
 */
export function createDecisionDialog(opts: DecisionDialogOptions): DecisionDialog {
  const title = h('h2', 'dd-title');
  const prompt = h('p', 'dd-prompt');
  const timeEl = h('p', 'dd-time', { role: 'timer' });
  const time = new TextSlot(timeEl);
  const list = h('div', 'dd-levels');
  const el = h('div', 'dd', { role: 'dialog', 'aria-live': 'polite' }, [title, prompt, timeEl, list]);
  el.hidden = true;

  let point: DecisionPoint | null = null;
  let gen = 0;
  let isOpen = false;
  let picking = false;
  let busy = false;

  const unlimited = (): boolean => opts.noLimit();

  function renderTime(sec: number): void {
    time.set(t(picking ? 'decision.dialog.compact' : 'decision.dialog.time', { s: sec }));
  }

  function setPicking(on: boolean): void {
    picking = on;
    el.classList.toggle('is-compact', on);
    if (isOpen && !unlimited()) renderTime(opts.countdown.remaining);
  }

  function finish(d: Decision): void {
    close();
    opts.onDecide(d);
  }

  async function choose(level: Level): Promise<void> {
    if (busy || !isOpen) return;
    const g = gen;
    if (level === 3) {
      busy = true;
      setPicking(true);
      const picks = await opts.onPickTargets();
      if (g !== gen) return;
      busy = false;
      setPicking(false);
      if (!picks) return;
      finish({ level: 3, picks });
    } else if (level === 5) {
      busy = true;
      const ok = await opts.confirmFull();
      if (g !== gen) return;
      busy = false;
      if (!ok) return;
      finish({ level: 5 });
    } else {
      finish({ level });
    }
  }

  function renderLevels(): void {
    if (!point) return;
    list.replaceChildren(
      ...point.levels.map((lv) => {
        const key = LEVELS.find((x) => x.level === lv)!.key;
        const b = h('button', `dd-level dd-level-${key}`, { type: 'button', 'data-level': String(lv) }, [
          h('span', 'dd-level-name', {}, [t(`decision.level.${key}`)]),
          h('span', 'dd-level-hint', {}, [t(`decision.hint.${key}`)]),
        ]);
        b.addEventListener('click', () => void choose(lv));
        return b;
      }),
    );
  }

  function relabel(): void {
    title.textContent = t('decision.dialog.title');
    if (!point) return;
    prompt.textContent = loc(point.prompt);
    time.invalidate();
    if (isOpen && !unlimited()) renderTime(opts.countdown.remaining);
    // Update level texts in place so focus and click targets survive a locale change.
    const btns = list.querySelectorAll<HTMLButtonElement>('button.dd-level');
    if (btns.length !== point.levels.length) return renderLevels();
    point.levels.forEach((lv, i) => {
      const key = LEVELS.find((x) => x.level === lv)!.key;
      const [name, hint] = btns[i]!.children;
      name!.textContent = t(`decision.level.${key}`);
      hint!.textContent = t(`decision.hint.${key}`);
    });
  }

  function close(): void {
    if (!isOpen) return;
    gen++;
    isOpen = false;
    busy = false;
    picking = false;
    el.classList.remove('is-compact');
    el.hidden = true;
    opts.countdown.cancel();
    point = null;
  }

  opts.countdown.onTick((r) => {
    if (isOpen && !unlimited()) renderTime(r);
  });
  opts.countdown.onExpire(() => {
    if (!isOpen || unlimited()) return;
    finish({ level: 0 });
  });

  return {
    el,
    open(p) {
      gen++;
      point = p;
      isOpen = true;
      busy = false;
      picking = false;
      el.classList.remove('is-compact');
      el.hidden = false;
      setAttr(el, 'aria-label', t('decision.dialog.title'));
      renderLevels();
      const lim = !unlimited();
      timeEl.hidden = !lim;
      relabel();
      if (lim) {
        opts.countdown.start(p.timeSec);
        renderTime(p.timeSec);
      } else {
        opts.countdown.cancel();
      }
      opts.cue?.();
    },
    close,
    relabel,
    get isOpen() {
      return isOpen;
    },
  };
}
