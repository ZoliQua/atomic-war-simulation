import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCrisis } from '../../src/decision/crises';
import { playGame } from '../../src/decision/game';
import { cityCount, weaponsInRange } from '../../src/decision/strikes';
import type { CrisisSide, Decision, DecisionPoint, StrikePick } from '../../src/decision/types';
import { Player } from '../../src/player';
import { expandScenario } from '../../src/sim/expand';
import type { CasualtyResult, ExpandedScenario, Scenario, Warhead } from '../../src/sim/types';
import type { ShowScenarioOptions } from '../../src/ui/app';
import { autoSpeed, createDecisionController, type DialogHooks } from '../../src/ui/decision/controller';

const flush = () => new Promise((r) => setTimeout(r, 0));

/** Mirrors the real app: keepT keeps the Player, a load token drops superseded results, autoplay after casualties. */
function fakeApp() {
  let player: Player | null = null;
  let token = 0;
  const st = { applied: null as Scenario | null, calls: [] as { s: Scenario; opts: ShowScenarioOptions }[] };
  const app = {
    player: () => player,
    showScenario: vi.fn(async (s: Scenario, opts: ShowScenarioOptions) => {
      const my = ++token;
      st.calls.push({ s, opts });
      if (opts.keepT && player) {
        player.pause();
        player.setDuration(s.durationSec);
      } else {
        player = new Player(s.durationSec);
      }
      const src = opts.casualties(expandScenario(s), () => {});
      const promise = 'promise' in src ? src.promise : src;
      try {
        await promise;
      } catch (err) {
        if (my !== token) return;
        throw err;
      }
      if (my !== token) return;
      st.applied = s;
      if (opts.autoplay !== false) player.play();
    }),
  };
  return { app, st };
}

/** One live compute at a time, like CasualtySession: a newer compute rejects the older with Error('superseded'). */
function fakeSession(deaths = 1000) {
  const runs: { x: ExpandedScenario; resolve(): void; reject(e: Error): void; settled: boolean }[] = [];
  const session = {
    compute: vi.fn((x: ExpandedScenario) => {
      const live = runs.find((r) => !r.settled);
      if (live) {
        live.settled = true;
        live.reject(new Error('superseded'));
      }
      return new Promise<CasualtyResult>((resolve, reject) => {
        const r = {
          x,
          settled: false,
          resolve: () => {
            r.settled = true;
            resolve(result(x, deaths));
          },
          reject,
        };
        runs.push(r);
      });
    }),
    estimate: vi.fn(async (_w: Warhead) => ({ deaths, injured: 0 })),
  };
  const resolveLast = async () => {
    runs.filter((r) => !r.settled).forEach((r) => r.resolve());
    await flush();
  };
  return { session, runs, resolveLast };
}

function result(x: ExpandedScenario, deaths: number): CasualtyResult {
  return {
    impacts: x.warheads.map((w) => ({
      warheadId: w.id,
      deaths,
      injured: 0,
      affected: 0,
      firePop: 0,
      severePop: 0,
      moderatePop: 0,
      iso: null,
      falloutLaterDeaths: 0,
      falloutDeathsByHour: new Float32Array(49),
      falloutInjuredByHour: new Float32Array(49),
    })),
  };
}

function fakeDialog() {
  const d = {
    hooks: null as DialogHooks | null,
    isOpen: false,
    point: null as DecisionPoint | null,
    open: vi.fn((p: DecisionPoint) => {
      d.isOpen = true;
      d.point = p;
    }),
    close: vi.fn(() => {
      d.isOpen = false;
    }),
    relabel: vi.fn(),
    asked: null as Promise<string> | string | null,
    answer: true,
    ask: vi.fn(async (text: Promise<string> | string) => {
      d.asked = text;
      await text;
      return d.answer;
    }),
  };
  return d;
}

function setup(deaths = 1000) {
  const { app, st } = fakeApp();
  const s = fakeSession(deaths);
  const dialog = fakeDialog();
  const picker = { el: {} as HTMLElement, pick: vi.fn(async (): Promise<StrikePick[] | null> => null), cancel: vi.fn(), relabel: vi.fn(), dispose: vi.fn() };
  const countdown = { cancel: vi.fn() };
  const onEnded = vi.fn();
  const onRunning = vi.fn();
  const ctl = createDecisionController(app, {
    session: s.session,
    dialog: (hooks) => {
      dialog.hooks = hooks;
      return dialog;
    },
    picker: () => picker,
    countdown,
    onEnded,
    onRunning,
  });
  return { app, st, ...s, dialog, picker, countdown, onEnded, onRunning, ctl };
}

/** Plays (real-time steps of 1 s) until the player stops. */
function playOut(p: Player): void {
  for (let i = 0; i < 100_000 && p.playing; i++) p.step(1);
}

const fa = getCrisis('false-alarm')!;

afterEach(() => vi.restoreAllMocks());

describe('decision controller', () => {
  it('a shared link replays its decisions and jumps to the pending point', async () => {
    const { ctl, app, dialog, resolveLast } = setup();
    const ds: Decision[] = [{ level: 0 }];
    ctl.start('false-alarm', 'usa', ds, { jump: true });
    const run = playGame(fa, 'usa', ds);
    expect(ctl.decisions).toEqual(ds);
    expect(app.player()!.t).toBe(run.pending!.t);
    await resolveLast();
    expect(dialog.open).toHaveBeenCalledWith(run.pending);
  });

  it('a link to a finished run jumps to the end and reports it ended', async () => {
    const { ctl, app, st, onEnded, resolveLast } = setup();
    const ds: Decision[] = [];
    let run = playGame(fa, 'usa', ds);
    while (run.pending) {
      ds.push({ level: Math.min(...run.pending.levels) as Decision['level'] });
      run = playGame(fa, 'usa', ds);
    }
    // Junk after the end and an invalid level are dropped.
    ctl.start('false-alarm', 'usa', [...ds, { level: 0 }], { jump: true });
    expect(ctl.decisions).toEqual(ds);
    expect(st.calls[0]!.opts.autoplay).toBe(false);
    expect(app.player()!.t).toBe(app.player()!.duration);
    await resolveLast();
    expect(onEnded).toHaveBeenCalledTimes(1);
    expect(onEnded.mock.calls[0]![1]).toEqual(ds);
  });

  it('after start, the player limit equals the pending point', () => {
    const { ctl, app, st, onRunning } = setup();
    ctl.start('false-alarm', 'usa');
    const run = playGame(fa, 'usa', []);
    expect(st.calls).toHaveLength(1);
    expect(st.calls[0]!.opts.keepT).toBeFalsy();
    expect(st.calls[0]!.opts.autoplay).toBe(true);
    expect(st.calls[0]!.s).toEqual(run.scenario);
    expect(app.player()!.end).toBe(run.pending!.t);
    expect(onRunning).toHaveBeenLastCalledWith('false-alarm');
  });

  it('reaching the limit pauses and opens the dialog with that point', async () => {
    const { ctl, app, dialog, resolveLast } = setup();
    ctl.start('false-alarm', 'usa');
    await resolveLast();
    const p = app.player()!;
    expect(p.playing).toBe(true);
    expect(dialog.open).not.toHaveBeenCalled();
    playOut(p);
    expect(p.playing).toBe(false);
    expect(p.t).toBe(300);
    expect(dialog.open).toHaveBeenCalledTimes(1);
    expect(dialog.open.mock.calls[0]![0]).toEqual(playGame(fa, 'usa', []).pending);
  });

  it('deciding hold re-runs the game and refreshes with keepT', async () => {
    const { ctl, app, st, dialog, resolveLast } = setup();
    ctl.start('false-alarm', 'usa');
    await resolveLast();
    playOut(app.player()!);
    const before = app.player();
    dialog.hooks!.onDecide({ level: 0 });
    expect(ctl.decisions).toEqual([{ level: 0 }]);
    expect(st.calls).toHaveLength(2);
    expect(st.calls[1]!.opts.keepT).toBe(true);
    expect(st.calls[1]!.opts.autoplay).toBe(true);
    const run = playGame(fa, 'usa', [{ level: 0 }]);
    expect(st.calls[1]!.s).toEqual(run.scenario);
    expect(app.player()).toBe(before);
    expect(app.player()!.end).toBe(run.pending!.t);
    await resolveLast();
    expect(app.player()!.playing).toBe(true);
  });

  it('stop while the dialog is open closes it, cancels the countdown and the picker', async () => {
    const { ctl, app, dialog, picker, countdown, resolveLast, onRunning } = setup();
    ctl.start('false-alarm', 'usa');
    await resolveLast();
    playOut(app.player()!);
    expect(dialog.isOpen).toBe(true);
    ctl.stop();
    expect(dialog.close).toHaveBeenCalled();
    expect(dialog.isOpen).toBe(false);
    expect(countdown.cancel).toHaveBeenCalled();
    expect(picker.cancel).toHaveBeenCalled();
    expect(onRunning).toHaveBeenLastCalledWith(null);
  });

  it('after stop, a late expiry (hold) never re-runs the game', async () => {
    const { ctl, app, st, dialog, resolveLast } = setup();
    ctl.start('false-alarm', 'usa');
    await resolveLast();
    playOut(app.player()!);
    const hooks = dialog.hooks!;
    ctl.stop();
    hooks.onDecide({ level: 0 });
    expect(st.calls).toHaveLength(1);
    expect(ctl.decisions).toEqual([]);
  });

  it('a decision made while a compute is pending supersedes it: only the latest result is applied', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ctl, app, st, dialog, runs, resolveLast } = setup();
    ctl.start('false-alarm', 'usa');
    dialog.hooks!.onDecide({ level: 0 });
    await flush();
    expect(runs).toHaveLength(2);
    const latest = playGame(fa, 'usa', [{ level: 0 }]);
    await resolveLast();
    expect(st.applied).toEqual(latest.scenario);
    expect(app.player()!.end).toBe(latest.pending!.t);
    expect(err).not.toHaveBeenCalled();
    // The dialog only ever opens for the latest point.
    playOut(app.player()!);
    expect(dialog.open).toHaveBeenCalledTimes(1);
    expect(dialog.open.mock.calls[0]![0]).toEqual(latest.pending);
  });

  it('when the game ends, the limit is lifted, it plays to the end, then the review opens', async () => {
    const { ctl, app, dialog, resolveLast, onEnded, onRunning } = setup();
    ctl.start('false-alarm', 'usa');
    await resolveLast();
    playOut(app.player()!);
    dialog.hooks!.onDecide({ level: 0 });
    await resolveLast();
    playOut(app.player()!);
    expect(dialog.open).toHaveBeenCalledTimes(2);
    dialog.hooks!.onDecide({ level: 0 });
    const run = playGame(fa, 'usa', [{ level: 0 }, { level: 0 }]);
    expect(run.ended).toBe('ceasefire');
    const p = app.player()!;
    expect(p.end).toBe(run.scenario.durationSec);
    await resolveLast();
    expect(onEnded).not.toHaveBeenCalled();
    playOut(p);
    expect(p.t).toBe(run.scenario.durationSec);
    expect(onEnded).toHaveBeenCalledTimes(1);
    const [r, ds] = onEnded.mock.calls[0]! as [ReturnType<typeof playGame>, Decision[]];
    expect(r.ended).toBe('ceasefire');
    expect(ds).toEqual([{ level: 0 }, { level: 0 }]);
    expect(onRunning).toHaveBeenLastCalledWith(null);
    // Replaying the finished run does not open the review again.
    p.play();
    playOut(p);
    expect(onEnded).toHaveBeenCalledTimes(1);
  });

  it('a new crisis cancels the open dialog and starts fresh', async () => {
    const { ctl, app, st, dialog, picker, resolveLast } = setup();
    ctl.start('false-alarm', 'usa');
    await resolveLast();
    playOut(app.player()!);
    ctl.start('false-alarm', 'russia');
    expect(dialog.isOpen).toBe(false);
    expect(picker.cancel).toHaveBeenCalled();
    expect(ctl.decisions).toEqual([]);
    expect(st.calls).toHaveLength(2);
    expect(st.calls[1]!.opts.keepT).toBeFalsy();
  });

  it('limited strike: picks come from the picker; the decision is cancelled in the picker when the dialog decides', async () => {
    const { ctl, app, dialog, picker, resolveLast } = setup();
    ctl.start('india-pakistan', 'pakistan');
    await resolveLast();
    playOut(app.player()!);
    const side = getCrisis('india-pakistan')!.sides.find((s) => s.actor.id === 'pakistan')!;
    const picks = [pickFor(side, 0)];
    picker.pick.mockResolvedValueOnce(picks);
    expect(await dialog.hooks!.onPickTargets()).toEqual(picks);
    expect(picker.pick).toHaveBeenCalledWith(3);
    dialog.hooks!.onDecide({ level: 3, picks });
    expect(picker.cancel).toHaveBeenCalled();
    expect(ctl.decisions).toEqual([{ level: 3, picks }]);
  });

  it('speed: 10x while own warheads fly within 10 sim-minutes, 60x otherwise; a manual change is respected', async () => {
    const { ctl, app, dialog, resolveLast } = setup();
    ctl.start('india-pakistan', 'pakistan');
    await resolveLast();
    const p = app.player()!;
    expect(p.speed).toBe(60);
    playOut(p);
    const side = getCrisis('india-pakistan')!.sides.find((s) => s.actor.id === 'pakistan')!;
    dialog.hooks!.onDecide({ level: 3, picks: [pickFor(side, 0)] });
    expect(p.speed).toBe(10);
    await resolveLast();
    // The adversary answers within 10 minutes, so it stays at 10x up to the next point.
    playOut(p);
    expect(p.speed).toBe(10);

    // Manual override: the user picks 1x; the controller leaves it alone until the next decision.
    const r = setup();
    r.ctl.start('india-pakistan', 'pakistan');
    await r.resolveLast();
    playOut(r.app.player()!);
    r.dialog.hooks!.onDecide({ level: 3, picks: [pickFor(side, 0)] });
    await r.resolveLast();
    const q = r.app.player()!;
    q.setSpeed(1);
    for (let i = 0; i < 5000 && q.playing; i++) q.step(1);
    expect(q.speed).toBe(1);
  });

  it('confirmFull asks with the city count and the estimate of the full plan computed once', async () => {
    const { ctl, app, dialog, runs, resolveLast } = setup(10);
    const tw = getCrisis('taiwan-strait')!;
    ctl.start('taiwan-strait', 'usa');
    await resolveLast();
    playOut(app.player()!);
    const answer = dialog.hooks!.confirmFull();
    await flush();
    const full = playGame(tw, 'usa', [{ level: 5 }]);
    const pending = playGame(tw, 'usa', []).pending!;
    const mine = full.scenario.events.filter((e) => e.kind === 'launch' && e.actor === 'usa' && e.t >= pending.t);
    expect(runs).toHaveLength(2);
    expect(runs[1]!.x.warheads).toHaveLength(mine.length);
    await resolveLast();
    expect(await answer).toBe(true);
    const text = await dialog.asked!;
    expect(text).toContain(String(cityCount(mine)));
    // Same point again: no second compute.
    void dialog.hooks!.confirmFull();
    await flush();
    expect(runs).toHaveLength(2);
  });

  it('confirmFull without an estimate still names the city count', async () => {
    const { ctl, app, dialog, runs, resolveLast } = setup();
    ctl.start('taiwan-strait', 'usa');
    await resolveLast();
    playOut(app.player()!);
    const answer = dialog.hooks!.confirmFull();
    await flush();
    runs[1]!.settled = true;
    runs[1]!.reject(new Error('casualty worker stalled'));
    await answer;
    expect(await dialog.asked!).toMatch(/unavailable/i);
  });
});

describe('autoSpeed', () => {
  const w = (launchT: number, detT: number) => ({ launchT, detT }) as Warhead;
  it('is 10x while a warhead is in flight or launches within 600 s, else 60x', () => {
    expect(autoSpeed([], 0)).toBe(60);
    expect(autoSpeed([w(100, 900)], 0)).toBe(10);
    expect(autoSpeed([w(700, 900)], 0)).toBe(60);
    expect(autoSpeed([w(700, 900)], 100)).toBe(10);
    expect(autoSpeed([w(100, 900)], 900)).toBe(60);
  });
});

function pickFor(side: CrisisSide, i: number): StrikePick {
  const site = side.targets.filter((s) => weaponsInRange(side.weapons, s.place.at).length > 0)[i]!;
  const wpn = weaponsInRange(side.weapons, site.place.at)[0]!;
  return { siteId: site.id, weaponId: wpn.id, yieldKt: wpn.yields[0]!, burst: site.burst };
}
