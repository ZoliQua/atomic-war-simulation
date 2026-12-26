// End-of-run review (left panel): one row per decision point, the final counters and a neutral comparison with the
// mildest path (hold at every point). No score, grade or verdict; numbers only.
import { comparisonText } from '../../decision/autoplay';
import { LEVELS } from '../../decision/ladder';
import type { Decision, DecisionPoint, EndReason, Level } from '../../decision/types';
import { fmtCompact, fmtDuration, fmtNumber, t } from '../../i18n';
import { globalEffects } from '../../sim/global';
import type { Stats } from '../../sim/types';
import { h } from '../dom';

export interface ReviewData {
  points: DecisionPoint[];
  decisions: Decision[];
  adversaryLevels: Level[];
  /** Final counters; null when the end-of-run computation failed. */
  final: (Stats & { burned?: number }) | null;
  /** Mildest path totals; null while computing. `burned`: people in burned areas (global-effects input). */
  comparison: { deaths: number; burned?: number; escalated: boolean } | null;
  /** The comparison failed: show the sentence without a number. */
  comparisonUnavailable?: boolean;
  /** Mode A scenario of this crisis. */
  scenarioId: string;
  /** How the run ended (null only for a run that was never finished). */
  ended: EndReason | null;
}

export interface ReviewPanel {
  readonly el: HTMLElement;
  show(r: ReviewData): void;
  relabel(): void;
  close(): void;
}

const levelName = (l: Level): string => t(`decision.level.${LEVELS[l]!.key}`);

const oneDecimal = (v: number): string => fmtNumber(Math.round(v * 10) / 10);

/** One line of central global-effect estimates for a path, or the no-marked-effect note. */
export function globalLine(burned: number): string {
  const g = globalEffects(burned);
  if (!g.measurable) return t('review.globalNone');
  return t('review.globalLine', {
    soot: t('global.tg', { n: oneDecimal(g.soot.central) }),
    cooling: t('global.deg', { n: oneDecimal(g.cooling.central) }),
    famine: fmtCompact(Math.round(g.famine.central)),
  });
}

export function createReviewPanel(opts: {
  onReplay(): void;
  onOpenScenario(scenarioId: string): void;
  /** Leaves the review open-ended: timeline free to seek. */
  onClose(): void;
  /** Back to the crisis list (the caller also stops the run). */
  onBack?(): void;
}): ReviewPanel {
  const el = h('div', 'rv');
  el.hidden = true;
  let data: ReviewData | null = null;

  const btn = (act: string, onClick: () => void, cls = 'rv-btn'): HTMLButtonElement => {
    const b = h('button', cls, { type: 'button', 'data-act': act });
    b.addEventListener('click', onClick);
    return b;
  };

  function render(): void {
    const r = data;
    if (!r) return;
    const rows = r.points.map((p, i) => {
      const d = r.decisions[i];
      const a = r.adversaryLevels[i];
      return h('li', 'rv-row', {}, [
        h('span', 'rv-t', {}, [fmtDuration(p.t)]),
        h('span', 'rv-you', {}, [`${t('review.you')}: ${d ? levelName(d.level) : '–'}`]),
        a === undefined ? null : h('span', 'rv-adv', {}, [`${t('review.adversary')}: ${levelName(a)}`]),
      ]);
    });
    const final = r.final;
    let cmp: string;
    if (final && r.comparison) {
      const allHeld = r.decisions.length > 0 && r.decisions.every((d) => d.level === 0);
      const c = comparisonText({ deaths: final.deaths, allHeld }, r.comparison);
      const n = (k: string): string => fmtNumber(Math.round(c.params[k] ?? 0));
      cmp = t(c.key, { mild: n('mild'), mine: n('mine') });
    } else cmp = r.comparisonUnavailable || !final ? t('review.unavailable') : t('review.computing');
    const stat = (k: string, v: number): HTMLElement =>
      h('div', 'rv-stat', {}, [h('span', 'rv-stat-k', {}, [t(k)]), h('span', 'rv-stat-v', {}, [fmtNumber(Math.round(v))])]);
    const scrub = btn('scrub', () => {
      close();
      opts.onClose();
    });
    scrub.textContent = t('review.scrub');
    const watch = btn('watch', () => opts.onOpenScenario(r.scenarioId));
    watch.textContent = t('review.watch');
    const replay = btn('replay', () => opts.onReplay());
    replay.textContent = t('review.replay');
    const back = btn('back', () => opts.onBack?.());
    back.textContent = t('review.back');
    el.replaceChildren(
      h('section', 'pn-section', {}, [
        h('h2', 'pn-heading', {}, [t('review.heading')]),
        r.ended ? h('p', 'rv-end', {}, [t(`review.end.${r.ended}`)]) : null,
        h('p', 'cp-intro', {}, [t('review.intro')]),
        h('ol', 'rv-rows', {}, rows),
        h('h3', 'rv-sub', {}, [t('review.final')]),
        final
          ? h('div', 'rv-stats', {}, [
              stat('stats.deaths', final.deaths),
              stat('stats.injured', final.injured),
              stat('stats.detonations', final.detonations),
            ])
          : h('p', 'rv-final-unavailable', {}, [t('review.finalUnavailable')]),
        h('h3', 'rv-sub', {}, [t('review.compareHeading')]),
        h('p', 'rv-compare', {}, [cmp]),
        final?.burned === undefined
          ? null
          : h('div', 'rv-global', {}, [
              h('h3', 'rv-sub', {}, [t('review.globalHeading')]),
              h('p', 'rv-global-line', {}, [`${t('review.globalYours')}: ${globalLine(final.burned)}`]),
              r.comparison?.burned === undefined
                ? null
                : h('p', 'rv-global-line', {}, [`${t('review.globalHold')}: ${globalLine(r.comparison.burned)}`]),
              h('p', 'rv-global-note', {}, [t('review.globalNote')]),
            ]),
        h('div', 'rv-actions', {}, [scrub, watch, replay, back]),
      ]),
    );
  }

  function close(): void {
    el.hidden = true;
  }

  return {
    el,
    show(r) {
      data = r;
      el.hidden = false;
      render();
    },
    relabel: render,
    close,
  };
}
