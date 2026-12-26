// Decision mode shell: crisis panel (left), decision dialog (over the map), target picker (left, while picking),
// one shared casualty session, all bound to the game controller and the top-bar mode switch.
import type { Layer } from '@deck.gl/core';
import { mildestPath, adversaryEscalated } from '../../decision/autoplay';
import { getCrisis } from '../../decision/crises';
import type { GameRun, Decision } from '../../decision/types';
import { expandScenario } from '../../sim/expand';
import { burnedPopAt, computeState } from '../../sim/timeline';
import type { CasualtyResult, ExpandedScenario, Stats } from '../../sim/types';
import { onLocaleChange } from '../../i18n';
import { DECISION_SITES_LAYER_ID, type SiteMarker } from '../../render/decisionLayers';
import { createCasualtySession, type CasualtySession } from '../../workers/casualtySession';
import type { AppHandle } from '../app';
import { createCountdown, loadNoLimit } from '../countdown';
import { h } from '../dom';
import { createDecisionController, type DecisionController } from './controller';
import { createCrisisPanel } from './crisisPanel';
import { createDecisionDialog, type DecisionDialog } from './decisionDialog';
import { createReviewPanel } from './reviewPanel';
import { createTargetPicker, type TargetPicker } from './targetPicker';

/** End-of-run figures for the review: a failed computation becomes null (logged), so the review still opens. */
export function finalOrNull<T>(p: Promise<T>): Promise<T | null> {
  return p.catch((err: unknown) => {
    console.error(err);
    return null;
  });
}

export interface DecisionModeEnv {
  /** Element the dialog is placed in (the map stage, so it never covers the panels or the timeline). */
  host: HTMLElement;
  /** Quiet sound when a decision point opens. */
  cue(): void;
  /** Called when a run has ended and played to the end (the review, Task 14). */
  onEnded?(run: GameRun, decisions: Decision[]): void;
  createSession?: () => CasualtySession;
}

export interface DecisionMode {
  readonly controller: DecisionController;
  destroy(): void;
}

export function mountDecisionMode(app: AppHandle, env: DecisionModeEnv): DecisionMode {
  // The worker starts with the first crisis, then lives (with its tile cache) until the app is destroyed.
  let session: CasualtySession | null = null;
  const sess = (): CasualtySession => (session ??= (env.createSession ?? createCasualtySession)());
  const countdown = createCountdown();
  /** The latest casualty result per scenario object: the review reuses the run's own result when it is still the newest. */
  let lastResult: { scenario: object; x: ExpandedScenario; res: CasualtyResult } | null = null;
  /** Counters at the end of the run, with the people in burned areas (input of the global-effects estimate). */
  const finalStats = (x: ExpandedScenario, res: CasualtyResult): Stats & { burned: number } => ({
    ...computeState(x, res, x.scenario.durationSec).stats,
    burned: burnedPopAt(x, res, x.scenario.durationSec),
  });
  /** Bumped when a review is left or superseded: a late comparison result is then dropped. */
  let reviewToken = 0;

  /** Current picker layers; the provider hands out this same array until the picker replaces it. */
  let pickerLayers: Layer[] = [];
  let offLayers: (() => void) | null = null;
  let picker: TargetPicker | null = null;
  let dialog: DecisionDialog | null = null;

  const pickerHost = h('div', 'dm-picker');
  const crisisPanel = createCrisisPanel({ onStart: (id, side) => controller.start(id, side), onStop: () => controller.stop() });
  // The picker sits above the crisis list, so it is in view while targets are chosen.
  const panel = h('div', 'dm', {}, [pickerHost, crisisPanel.el]);

  const controller = createDecisionController(app, {
    session: {
      compute: (x, onProgress) =>
        sess()
          .compute(x, onProgress)
          .then((res) => {
            lastResult = { scenario: x.scenario, x, res };
            return res;
          }),
    },
    dialog: (hooks) => {
      const d = createDecisionDialog({ countdown, noLimit: loadNoLimit, ...hooks, cue: env.cue });
      env.host.append(d.el);
      // On a phone the dialog is on the map: bring the map back if a panel covers it.
      const open = d.open.bind(d);
      d.open = (pt) => {
        app.showMobilePanel('map');
        open(pt);
      };
      dialog = d;
      return d;
    },
    picker: (side) => {
      let offPick: (() => void) | null = null;
      const p = createTargetPicker({
        side,
        estimate: (w) => sess().estimate(w),
        setLayers: (ls) => {
          pickerLayers = ls;
          app.requestRender();
        },
        onSiteClick: (cb) => {
          offPick = app.onPick((layerId, object) => {
            if (layerId !== DECISION_SITES_LAYER_ID || !object) return false;
            cb((object as SiteMarker).siteId);
            return true;
          });
        },
      });
      pickerHost.replaceChildren(p.el);
      picker = p;
      return {
        pick: (max) => {
          // Phones: targets are tapped on the map; the choice and Confirm are in the left panel, whose tab is cued.
          app.showMobilePanel('map');
          app.mobileAttention(true);
          const r = p.pick(max);
          void r.finally(() => app.mobileAttention(false));
          p.el.scrollIntoView?.({ block: 'nearest' });
          return r;
        },
        cancel: () => p.cancel(),
        dispose: () => {
          offPick?.();
          p.el.remove();
          if (picker === p) picker = null;
          pickerLayers = [];
          app.requestRender();
        },
      };
    },
    countdown,
    onRunning: (id) => {
      crisisPanel.setRunning(id);
      if (id) leaveReview(); // a new run started (e.g. "Play again")
    },
    onEnded: (run, decisions) => {
      showReview(run, decisions);
      env.onEnded?.(run, decisions);
    },
  });

  // The review replaces the crisis list in the left panel; the map and the timeline stay free.
  const review = createReviewPanel({
    onReplay: () => {
      const { crisisId, sideId } = controller;
      if (crisisId && sideId) controller.start(crisisId, sideId);
    },
    onOpenScenario: (id) => {
      reviewToken++;
      controller.stop();
      app.setMode('playback');
      app.showMobilePanel('map');
      app.loadScenario(id).catch((err: unknown) => console.error(err));
    },
    // Stepping through the timeline needs the map: on a phone, close the panel over it.
    onClose: () => {
      leaveReview();
      app.showMobilePanel('map');
    },
    onBack: () => {
      controller.stop();
      leaveReview();
    },
  });

  function leaveReview(): void {
    reviewToken++;
    review.close();
    if (app.mode() === 'decision') app.setLeftPanel(panel);
  }

  const pick = (s: Stats & { burned: number }): { deaths: number; burned: number } => ({ deaths: s.deaths, burned: s.burned });

  function showReview(run: GameRun, decisions: Decision[]): void {
    const crisisId = controller.crisisId;
    const crisis = crisisId ? getCrisis(crisisId) : undefined;
    const sideId = controller.sideId;
    if (!crisis || !sideId || app.mode() !== 'decision') return;
    const my = ++reviewToken;
    const x = expandScenario(run.scenario);
    const base = { points: run.points, decisions, adversaryLevels: run.adversaryLevels, scenarioId: crisis.scenarioId, ended: run.ended };
    const stale = (): boolean => my !== reviewToken;
    const mild = mildestPath(crisis, sideId);
    const mx = expandScenario(mild.run.scenario);
    const escalated = adversaryEscalated(mild.run);
    const withFinal = (final: (Stats & { burned: number }) | null): void => {
      if (!final) {
        // Without our own figures there is nothing to compare; the rows and the end reason still stand.
        review.show({ ...base, final: null, comparison: null, comparisonUnavailable: true });
        app.setLeftPanel(review.el);
        app.showMobilePanel('left');
        return;
      }
      review.show({ ...base, final, comparison: null });
      app.setLeftPanel(review.el);
      app.showMobilePanel('left');
      // The comparison runs after the main result, in the same (supersede-safe) session.
      sess()
        .compute(mx)
        .then(
          (res) => {
            if (!stale()) review.show({ ...base, final, comparison: { ...pick(finalStats(mx, res)), escalated } });
          },
          () => {
            if (!stale()) review.show({ ...base, final, comparison: null, comparisonUnavailable: true });
          },
        );
    };
    if (lastResult && lastResult.scenario === run.scenario) withFinal(finalStats(lastResult.x, lastResult.res));
    else
      void finalOrNull(sess().compute(x)).then((res) => {
        if (!stale()) withFinal(res ? finalStats(x, res) : null);
      });
  }

  const offMode = app.onMode((m) => {
    if (m === 'decision') {
      app.setLeftPanel(panel);
      offLayers ??= app.addLayers(() => pickerLayers);
    } else {
      controller.stop();
      reviewToken++;
      review.close();
      offLayers?.();
      offLayers = null;
    }
  });
  const offLocale = onLocaleChange(() => {
    crisisPanel.relabel();
    review.relabel();
    dialog?.relabel();
    picker?.relabel();
  });

  return {
    controller,
    destroy() {
      offMode();
      offLocale();
      controller.stop();
      offLayers?.();
      offLayers = null;
      reviewToken++;
      dialog?.el.remove();
      session?.dispose();
      session = null;
    },
  };
}
