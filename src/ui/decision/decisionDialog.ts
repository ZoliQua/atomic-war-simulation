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
  /**
   * Yes/no confirmation inside the open dialog (replaces the level list until answered). A promised text shows an
   * "estimating" line with Yes disabled until it arrives. Resolves false on No, or when the dialog closes or re-opens.
   */
  ask(text: string | Promise<string>): Promise<boolean>;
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
  const askText = h('p', 'dd-confirm-text');
  const yes = h('button', 'dd-yes', { type: 'button' });
  const no = h('button', 'dd-no', { type: 'button' });
  const confirmBox = h('div', 'dd-confirm', {}, [askText, h('div', 'dd-confirm-actions', {}, [no, yes])]);
  confirmBox.hidden = true;
  const el = h('div', 'dd', { role: 'dialog', 'aria-live': 'polite' }, [title, prompt, timeEl, list, confirmBox]);
  el.hidden = true;

  let point: DecisionPoint | null = null;
  let gen = 0;
  let isOpen = false;
  let picking = false;
  let busy = false;
  /** Pending `ask`: its answer callback, and the text once known (null while estimating). */
  let asking: { answer: (ok: boolean) => void; text: string | null } | null = null;

  const unlimited = (): boolean => opts.noLimit();

  function renderTime(sec: number): void {
    time.set(t(picking ? 'decision.dialog.compact' : 'decision.dialog.time', { s: sec }));
  }

  /** The time line: the countdown with a limit; without one, only a "choosing targets" label while picking. */
  function renderTimeLine(): void {
    if (!isOpen) return;
    if (!unlimited()) {
      timeEl.hidden = false;
      renderTime(opts.countdown.remaining);
    } else {
      timeEl.hidden = !picking;
      if (picking) time.set(t('decision.dialog.picking'));
    }
  }

  function setPicking(on: boolean): void {
    picking = on;
    el.classList.toggle('is-compact', on);
    renderTimeLine();
  }

  function renderAsk(): void {
    if (!asking) return;
    askText.textContent = asking.text ?? t('decision.dialog.estimating');
    yes.disabled = asking.text === null;
  }

  function endAsk(ok: boolean): void {
    const a = asking;
    if (!a) return;
    asking = null;
    confirmBox.hidden = true;
    list.hidden = false;
    a.answer(ok);
  }
  yes.addEventListener('click', () => endAsk(true));
  no.addEventListener('click', () => endAsk(false));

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
    setAttr(el, 'aria-label', t('decision.dialog.title'));
    yes.textContent = t('decision.dialog.yes');
    no.textContent = t('decision.dialog.no');
    renderAsk();
    if (!point) return;
    prompt.textContent = loc(point.prompt);
    time.invalidate();
    renderTimeLine();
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
    endAsk(false);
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
      endAsk(false);
      gen++;
      point = p;
      isOpen = true;
      busy = false;
      picking = false;
      el.classList.remove('is-compact');
      el.hidden = false;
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
    ask(text) {
      endAsk(false);
      if (!isOpen) return Promise.resolve(false);
      return new Promise<boolean>((resolve) => {
        const a = { answer: resolve, text: typeof text === 'string' ? text : null };
        asking = a;
        list.hidden = true;
        confirmBox.hidden = false;
        renderAsk();
        if (typeof text !== 'string') {
          void text.then((s) => {
            if (asking !== a) return;
            a.text = s;
            renderAsk();
          });
        }
        yes.focus();
      });
    },
    get isOpen() {
      return isOpen;
    },
  };
}
