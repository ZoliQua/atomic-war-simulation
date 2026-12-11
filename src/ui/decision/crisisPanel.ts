import { CRISES } from '../../decision/crises';
import { loc, t } from '../../i18n';
import { loadNoLimit, saveNoLimit } from '../countdown';
import { h } from '../dom';

let warningSeen = false;

/** Test hook: forget that the warning was shown. */
export function resetDecisionWarning(): void {
  warningSeen = false;
}

/**
 * First-start warning (once per page load), reusing the splash styling. Resolves true when the viewer
 * continues, false when they step back. Resolves true at once if it was already shown.
 */
export function showDecisionWarning(): Promise<boolean> {
  if (warningSeen) return Promise.resolve(true);
  return new Promise((resolve) => {
    const enter = h('button', 'splash-enter', { type: 'button' }, [t('decision.warning.enter')]);
    const back = h('button', 'splash-link', { type: 'button' }, [t('decision.warning.cancel')]);
    const box = h('div', 'splash-box', { role: 'dialog', 'aria-modal': 'true', 'aria-label': t('decision.warning.heading') }, [
      h('h2', 'splash-heading', {}, [t('decision.warning.heading')]),
      h('p', 'splash-body', {}, [t('decision.warning.body')]),
      h('div', 'splash-actions', {}, [back, enter]),
    ]);
    const el = h('div', 'splash', {}, [box]);
    const done = (ok: boolean): void => {
      if (ok) warningSeen = true;
      el.remove();
      resolve(ok);
    };
    enter.addEventListener('click', () => done(true));
    back.addEventListener('click', () => done(false));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') done(false);
    });
    document.body.append(el);
    enter.focus();
  });
}

export interface CrisisPanel {
  readonly el: HTMLElement;
  relabel(): void;
  setRunning(crisisId: string | null): void;
}

export function createCrisisPanel(opts: { onStart(crisisId: string, sideId: string): void; onStop?(): void }): CrisisPanel {
  const heading = h('h2', 'pn-heading');
  const intro = h('p', 'cp-intro');
  const running = h('p', 'cp-running');
  running.hidden = true;
  // The only way out of a run besides switching modes: stops it and leaves the crisis list ready for a new start.
  const stop = h('button', 'rv-btn cp-stop', { type: 'button' });
  stop.hidden = true;
  stop.addEventListener('click', () => opts.onStop?.());
  const noLimitInput = h('input', 'ly-input', { type: 'checkbox' });
  noLimitInput.checked = loadNoLimit();
  noLimitInput.addEventListener('change', () => saveNoLimit(noLimitInput.checked));
  const noLimitText = h('span', 'ly-text');
  const noLimit = h('label', 'ly-row', {}, [noLimitInput, h('span', 'ly-box', { 'aria-hidden': 'true' }), noLimitText]);

  const sideBtns: { crisisId: string; actor: (typeof CRISES)[number]['sides'][number]['actor']; btn: HTMLButtonElement }[] = [];
  const crisisEls = CRISES.map((c) => {
    const ctitle = h('h3', 'cp-title');
    const summary = h('p', 'cp-summary');
    const sides = c.sides.map((s) => {
      const btn = h('button', 'cp-side', { type: 'button', 'data-crisis': c.id, 'data-side': s.actor.id });
      btn.addEventListener('click', () => {
        void showDecisionWarning().then((ok) => {
          if (ok) opts.onStart(c.id, s.actor.id);
        });
      });
      sideBtns.push({ crisisId: c.id, actor: s.actor, btn });
      return btn;
    });
    return { c, ctitle, summary, el: h('section', 'cp-crisis', {}, [ctitle, summary, h('div', 'cp-sides', {}, sides)]) };
  });

  const el = h('div', 'cp', {}, [
    h('section', 'pn-section', {}, [heading, intro, running, stop, ...crisisEls.map((x) => x.el), noLimit]),
  ]);

  function relabel(): void {
    heading.textContent = t('decision.panel.title');
    intro.textContent = t('decision.panel.intro');
    running.textContent = t('decision.panel.running');
    stop.textContent = t('decision.panel.stop');
    noLimitText.textContent = t('decision.panel.noLimit');
    for (const x of crisisEls) {
      x.ctitle.textContent = loc(x.c.title);
      x.summary.textContent = loc(x.c.summary);
    }
    for (const s of sideBtns) s.btn.textContent = t('decision.panel.start', { actor: loc(s.actor.name) });
  }
  relabel();

  return {
    el,
    relabel,
    setRunning(id) {
      running.hidden = id === null;
      stop.hidden = id === null;
      for (const s of sideBtns) {
        s.btn.disabled = id !== null;
        s.btn.classList.toggle('is-running', s.crisisId === id);
      }
    },
  };
}
