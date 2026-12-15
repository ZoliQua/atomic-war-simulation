// Mode B game loop: crisis + side -> playGame -> showScenario, a playback limit at each decision point, the dialog
// there, and a same-timeline refresh after every decision. The game itself stays in src/decision (pure); this file
// only drives the app, the dialog and the picker.
import { getCrisis } from '../../decision/crises';
import { playablePrefix, playGame } from '../../decision/game';
import { cityCount } from '../../decision/strikes';
import type { Crisis, CrisisSide, Decision, DecisionPoint, GameRun, StrikePick } from '../../decision/types';
import { t } from '../../i18n';
import type { Player, Speed } from '../../player';
import { expandScenario } from '../../sim/expand';
import type { CasualtyResult, Scenario, ScenarioEvent, Warhead } from '../../sim/types';
import type { CasualtySession } from '../../workers/casualtySession';
import type { AppHandle } from '../app';
import type { Countdown } from '../countdown';
import { fullStrikeConfirmText } from './targetPicker';

/** Warheads in flight, or launching within this many sim-seconds, slow playback down. */
const FLIGHT_LOOKAHEAD_SEC = 600;
/** Playback speed between decision points with nothing in the air. */
const CRUISE_SPEED: Speed = 60;
/** Playback speed while warheads are (about to be) in flight. */
const FLIGHT_SPEED: Speed = 10;

/** What the controller gives the dialog. */
export interface DialogHooks {
  onDecide(d: Decision): void;
  onPickTargets(): Promise<StrikePick[] | null>;
  confirmFull(): Promise<boolean>;
}

/** The part of `DecisionDialog` the controller uses. */
export interface ControllerDialog {
  open(p: DecisionPoint): void;
  close(): void;
  ask(text: string | Promise<string>): Promise<boolean>;
  readonly isOpen: boolean;
}

/** The part of `TargetPicker` the controller uses; `dispose` (optional) unhooks a per-side picker. */
export interface ControllerPicker {
  pick(max: 3): Promise<StrikePick[] | null>;
  cancel(): void;
  dispose?(): void;
}

export interface DecisionControllerDeps {
  /** Shared casualty session; never disposed here. */
  session: Pick<CasualtySession, 'compute'>;
  /** Builds the (single) dialog with the controller's hooks; called once. */
  dialog: (hooks: DialogHooks) => ControllerDialog;
  /** Builds the target picker for the player's side; called on every `start`. */
  picker: (side: CrisisSide) => ControllerPicker;
  countdown: Pick<Countdown, 'cancel'>;
  /** The run ended and was played to the end (Task 14 opens the review here). */
  onEnded?(run: GameRun, decisions: Decision[]): void;
  /** Running crisis id, or null when stopped or ended (for the crisis panel). */
  onRunning?(crisisId: string | null): void;
}

export interface DecisionController {
  /**
   * Starts a run. With `decisions` (from a shared link) the run is replayed up to the longest prefix the game
   * accepts; `jump` then moves straight to the pending point, or to the end (and the review) of a finished run.
   */
  start(crisisId: string, sideId: string, decisions?: Decision[], opts?: { jump?: boolean }): void;
  stop(): void;
  readonly decisions: Decision[];
  readonly run: GameRun | null;
  /** Id and player side of the current (or last started) run; null when stopped. */
  readonly crisisId: string | null;
  readonly sideId: string | null;
}

/** 10x while any warhead is in flight or launches within the next 10 sim-minutes, else 60x. Allocation-free. */
export function autoSpeed(warheads: readonly Pick<Warhead, 'launchT' | 'detT'>[], t: number): Speed {
  const horizon = t + FLIGHT_LOOKAHEAD_SEC;
  for (let i = 0; i < warheads.length; i++) {
    const w = warheads[i]!;
    if (w.launchT <= horizon && w.detT > t) return FLIGHT_SPEED;
  }
  return CRUISE_SPEED;
}

const isSuperseded = (err: unknown): boolean => err instanceof Error && err.message === 'superseded';

/**
 * Total deaths of a casualty result: prompt effects plus 48 h of fallout. Used for the full-strike estimate, which
 * covers only the player's own launches, so it differs from the stats panel (both sides, overlap, earlier damage).
 */
const totalDeaths = (r: CasualtyResult): number =>
  r.impacts.reduce((s, i) => s + i.deaths + (i.falloutDeathsByHour[i.falloutDeathsByHour.length - 1] ?? 0), 0);

export function createDecisionController(app: Pick<AppHandle, 'showScenario' | 'player'>, deps: DecisionControllerDeps): DecisionController {
  let crisis: Crisis | null = null;
  let sideId = '';
  let decisions: Decision[] = [];
  let run: GameRun | null = null;
  /** Expanded warheads of the current run, for the speed rule. */
  let warheads: Warhead[] = [];
  let player: Player | null = null;
  let offPlayer: (() => void) | null = null;
  let picker: ControllerPicker | null = null;
  /** Bumped by every show/stop: results of older loads are ignored. */
  let token = 0;
  /** A showScenario is in progress (casualties computing); no point is opened meanwhile. */
  let loading = false;
  let endedNotified = false;
  /** The speed the controller last set; null once the user changed it (until the next decision). */
  let autoSet: Speed | null = null;
  /** Full-strike consequences for the current point, computed once per point. */
  let fullEstimate: { round: number; value: Promise<{ cities: number; deaths: number | null }> } | null = null;

  const dialog = deps.dialog({
    onDecide: decide,
    onPickTargets: () => (crisis && run?.pending && picker ? picker.pick(3) : Promise.resolve(null)),
    confirmFull: () => (crisis && run?.pending ? dialog.ask(fullStrikeText()) : Promise.resolve(false)),
  });

  function applySpeed(force: boolean): void {
    if (!player) return;
    const want = autoSpeed(warheads, player.t);
    if (force) {
      autoSet = want;
      if (player.speed !== want) player.setSpeed(want);
      return;
    }
    if (autoSet === null) return;
    if (player.speed !== autoSet) {
      autoSet = null; // the viewer chose a speed: leave it alone until the next decision
      return;
    }
    if (want !== autoSet) {
      autoSet = want;
      player.setSpeed(want);
    }
  }

  function check(): void {
    if (!run || !player || loading) return;
    if (run.pending) {
      if (!dialog.isOpen && !player.playing && player.t >= run.pending.t) dialog.open(run.pending);
    } else if (run.ended && !endedNotified && !player.playing && player.t >= player.duration) {
      endedNotified = true;
      deps.onRunning?.(null);
      deps.onEnded?.(run, decisions.slice());
    }
  }

  function onTick(): void {
    applySpeed(false);
    check();
  }

  function bindPlayer(p: Player | null): void {
    if (p === player) return;
    offPlayer?.();
    player = p;
    offPlayer = p ? p.on(onTick) : null;
  }

  function show(keepT: boolean, jump = false): void {
    const r = run!;
    const my = ++token;
    fullEstimate = null;
    warheads = expandScenario(r.scenario).warheads;
    loading = true;
    // A jump to the end of a finished run stays there (playing on would rewind); the review opens instead.
    const autoplay = !(jump && !r.pending);
    const done = app.showScenario(r.scenario, { keepT, autoplay, casualties: (x, onProgress) => deps.session.compute(x, onProgress) });
    bindPlayer(app.player());
    // Wait at the next point; once the run has ended, play to the end.
    player?.setLimit(r.pending ? r.pending.t : null);
    if (jump && player) player.seek(r.pending ? r.pending.t : player.duration);
    applySpeed(true);
    done.then(
      () => {
        if (my !== token) return;
        loading = false;
        check();
      },
      (err: unknown) => {
        if (my !== token) return;
        loading = false; // the app's overlay offers Retry; playback then reaches the point as usual
        if (!isSuperseded(err)) console.error(err);
      },
    );
  }

  function decide(d: Decision): void {
    if (!crisis || !run?.pending) return;
    dialog.close(); // already closed when the dialog itself decided; a no-op then
    picker?.cancel();
    decisions = [...decisions, d];
    run = playGame(crisis, sideId, decisions);
    show(true);
  }

  /**
   * Confirmation text for a full strike at the current point: the player's launches exactly as `playGame` would add
   * them (the current decisions plus level 5), their distinct cities, and the deaths of those launches on their own,
   * computed once in the session (one whole-plan run, about 1.5 s for 2000 warheads warm; see casualtyBudget.test).
   */
  function fullStrikeText(): Promise<string> {
    const round = decisions.length;
    if (!fullEstimate || fullEstimate.round !== round) {
      const pending = run!.pending!;
      const full = playGame(crisis!, sideId, [...decisions, { level: 5 }]);
      const mine = full.scenario.events.filter((e: ScenarioEvent) => e.kind === 'launch' && e.actor === sideId && e.t >= pending.t);
      const cities = cityCount(mine);
      const only: Scenario = { ...full.scenario, id: `${full.scenario.id}-full-plan`, events: mine };
      const entry = {
        round,
        value: deps.session.compute(expandScenario(only)).then(
          (res) => ({ cities, deaths: totalDeaths(res) as number | null }),
          () => {
            if (fullEstimate === entry) fullEstimate = null; // try again on the next click
            return { cities, deaths: null };
          },
        ),
      };
      fullEstimate = entry;
    }
    return fullEstimate.value.then(({ cities, deaths }) =>
      deaths === null ? t('decision.confirmFullNoEstimate', { cities }) : fullStrikeConfirmText(cities, deaths),
    );
  }

  function stop(): void {
    token++;
    dialog.close();
    deps.countdown.cancel();
    picker?.cancel();
    picker?.dispose?.();
    picker = null;
    // The app may already show another scenario with its own player; only lift the limit on ours.
    if (player && app.player() === player) player.setLimit(null);
    bindPlayer(null);
    crisis = null;
    run = null;
    decisions = [];
    warheads = [];
    loading = false;
    autoSet = null;
    fullEstimate = null;
    deps.onRunning?.(null);
  }

  return {
    start(crisisId, side, given = [], opts = {}) {
      const c = getCrisis(crisisId);
      if (!c) throw new Error(`Unknown crisis id: "${crisisId}"`);
      const s = c.sides.find((x) => x.actor.id === side);
      if (!s) throw new Error(`Side "${side}" is not part of crisis "${crisisId}"`);
      stop();
      crisis = c;
      sideId = side;
      decisions = given.length ? playablePrefix(c, side, given) : [];
      endedNotified = false;
      run = playGame(c, side, decisions);
      picker = deps.picker(s);
      deps.onRunning?.(crisisId);
      show(false, opts.jump === true);
    },
    stop,
    get decisions() {
      return decisions;
    },
    get run() {
      return run;
    },
    get crisisId() {
      return crisis?.id ?? null;
    },
    get sideId() {
      return crisis ? sideId : null;
    },
  };
}
