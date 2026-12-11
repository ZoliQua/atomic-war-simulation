// Decision mode shell: crisis panel (left), decision dialog (over the map), target picker (left, while picking),
// one shared casualty session, all bound to the game controller and the top-bar mode switch.
import type { Layer } from '@deck.gl/core';
import type { GameRun, Decision } from '../../decision/types';
import { onLocaleChange } from '../../i18n';
import { DECISION_SITES_LAYER_ID, type SiteMarker } from '../../render/decisionLayers';
import { createCasualtySession, type CasualtySession } from '../../workers/casualtySession';
import type { AppHandle } from '../app';
import { createCountdown, loadNoLimit } from '../countdown';
import { h } from '../dom';
import { createDecisionController, type DecisionController } from './controller';
import { createCrisisPanel } from './crisisPanel';
import { createDecisionDialog, type DecisionDialog } from './decisionDialog';
import { createTargetPicker, type TargetPicker } from './targetPicker';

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

  /** Current picker layers; the provider hands out this same array until the picker replaces it. */
  let pickerLayers: Layer[] = [];
  let offLayers: (() => void) | null = null;
  let picker: TargetPicker | null = null;
  let dialog: DecisionDialog | null = null;

  const pickerHost = h('div', 'dm-picker');
  const crisisPanel = createCrisisPanel({ onStart: (id, side) => controller.start(id, side) });
  // The picker sits above the crisis list, so it is in view while targets are chosen.
  const panel = h('div', 'dm', {}, [pickerHost, crisisPanel.el]);

  const controller = createDecisionController(app, {
    session: { compute: (x, onProgress) => sess().compute(x, onProgress) },
    dialog: (hooks) => {
      const d = createDecisionDialog({ countdown, noLimit: loadNoLimit, ...hooks, cue: env.cue });
      env.host.append(d.el);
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
          const r = p.pick(max);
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
    onRunning: (id) => crisisPanel.setRunning(id),
    onEnded: (run, decisions) => env.onEnded?.(run, decisions),
  });

  const offMode = app.onMode((m) => {
    if (m === 'decision') {
      app.setLeftPanel(panel);
      offLayers ??= app.addLayers(() => pickerLayers);
    } else {
      controller.stop();
      offLayers?.();
      offLayers = null;
    }
  });
  const offLocale = onLocaleChange(() => {
    crisisPanel.relabel();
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
      dialog?.el.remove();
      session?.dispose();
      session = null;
    },
  };
}
