import { describe, expect, it, vi } from 'vitest';
import { Player } from '../src/player';

describe('Player', () => {
  it('defaults to paused at t=0 with speed 60', () => {
    const p = new Player(600);
    expect(p.t).toBe(0);
    expect(p.playing).toBe(false);
    expect(p.speed).toBe(60);
  });

  it('play then step(1) at speed 60 advances t by 60', () => {
    const p = new Player(600);
    p.play();
    p.step(1);
    expect(p.t).toBe(60);
    expect(p.playing).toBe(true);
  });

  it('seek below zero clamps to 0', () => {
    const p = new Player(600);
    p.seek(-5);
    expect(p.t).toBe(0);
  });

  it('seek beyond duration clamps to duration and auto-pauses after step', () => {
    const p = new Player(600);
    p.play();
    p.seek(1000);
    expect(p.t).toBe(600);
    p.step(0.1);
    expect(p.t).toBe(600);
    expect(p.playing).toBe(false);
  });

  it('step auto-pauses at the end of the timeline', () => {
    const p = new Player(100);
    p.setSpeed(600);
    p.play();
    p.step(0.2);
    expect(p.t).toBe(100);
    expect(p.playing).toBe(false);
  });

  it('listeners are called on seek with the new t', () => {
    const p = new Player(600);
    const cb = vi.fn();
    p.on(cb);
    p.seek(120);
    expect(cb).toHaveBeenCalledWith(120);
  });

  it('listeners fire on step while playing and not while paused', () => {
    const p = new Player(600);
    const cb = vi.fn();
    p.on(cb);
    p.step(1);
    expect(cb).not.toHaveBeenCalled();
    p.play();
    p.step(1);
    expect(cb).toHaveBeenLastCalledWith(60);
  });

  it('listeners fire on play, pause, and setSpeed with the current t', () => {
    const p = new Player(600);
    const cb = vi.fn();
    p.on(cb);
    p.play();
    expect(cb).toHaveBeenLastCalledWith(0);
    p.pause();
    expect(cb).toHaveBeenLastCalledWith(0);
    p.setSpeed(10);
    expect(cb).toHaveBeenLastCalledWith(0);
    expect(cb).toHaveBeenCalledTimes(3);
  });

  it('unsubscribe stops further notifications', () => {
    const p = new Player(600);
    const cb = vi.fn();
    const unsub = p.on(cb);
    unsub();
    p.seek(10);
    expect(cb).not.toHaveBeenCalled();
  });

  it('toggle flips playing state', () => {
    const p = new Player(600);
    p.toggle();
    expect(p.playing).toBe(true);
    p.toggle();
    expect(p.playing).toBe(false);
  });

  it('seek to NaN is ignored', () => {
    const p = new Player(600);
    p.seek(30);
    const cb = vi.fn();
    p.on(cb);
    p.seek(Number.NaN);
    expect(p.t).toBe(30);
    expect(cb).not.toHaveBeenCalled();
  });

  it('play at the end restarts from 0', () => {
    const p = new Player(600);
    p.seek(600);
    p.play();
    expect(p.t).toBe(0);
    expect(p.playing).toBe(true);
  });

  it('step ignores negative and NaN dt', () => {
    const p = new Player(600);
    p.play();
    p.step(-1);
    expect(p.t).toBe(0);
    p.step(Number.NaN);
    expect(p.t).toBe(0);
    expect(p.playing).toBe(true);
  });

  it('step caps dt at 1 s so a backgrounded tab does not jump', () => {
    const p = new Player(100000);
    p.play();
    p.step(10);
    expect(p.t).toBeCloseTo(1 * 60, 10);
  });

  it('step with dt=0 changes nothing and emits no listener call', () => {
    const p = new Player(600);
    p.play();
    const cb = vi.fn();
    p.on(cb);
    p.step(0);
    expect(p.t).toBe(0);
    expect(cb).not.toHaveBeenCalled();
  });

  it('setSpeed changes the advance rate', () => {
    const p = new Player(100000);
    p.setSpeed(600);
    p.play();
    p.step(0.1);
    expect(p.t).toBeCloseTo(60, 10);
  });

  it('pause stops advancing', () => {
    const p = new Player(600);
    p.play();
    p.step(0.5);
    p.pause();
    p.step(0.5);
    expect(p.t).toBe(30);
  });
  it('seekSeq counts seeks only (not steps), so the app can tell a seek from playback', () => {
    const p = new Player(1000);
    const s0 = p.seekSeq;
    p.play();
    p.step(0.5);
    expect(p.seekSeq).toBe(s0);
    p.seek(300);
    expect(p.seekSeq).toBe(s0 + 1);
  });
});

describe('Player limits', () => {
  it('setLimit: playback stops at the limit and is paused there', () => {
    const p = new Player(1000);
    p.setLimit(100);
    p.play();
    p.step(1); // 60
    expect(p.t).toBe(60);
    expect(p.playing).toBe(true);
    p.step(1); // would be 120
    expect(p.t).toBe(100);
    expect(p.playing).toBe(false);
  });

  it('setLimit: seeking clamps to the limit; setLimit(null) restores the full duration', () => {
    const p = new Player(1000);
    p.setLimit(100);
    p.seek(500);
    expect(p.t).toBe(100);
    p.setLimit(null);
    p.seek(5000);
    expect(p.t).toBe(1000);
  });

  it('setLimit below the current time pulls t back to the limit', () => {
    const p = new Player(1000);
    p.seek(400);
    p.setLimit(250);
    expect(p.t).toBe(250);
  });

  it('play at the limit stays paused instead of rewinding', () => {
    const p = new Player(1000);
    p.setLimit(100);
    p.seek(100);
    p.play();
    expect(p.playing).toBe(false);
    expect(p.t).toBe(100);
  });

  it('play at a limit equal to (or beyond) the duration waits instead of rewinding', () => {
    const p = new Player(300);
    p.setLimit(300);
    p.seek(300);
    p.play();
    expect(p.playing).toBe(false);
    expect(p.t).toBe(300);
    p.setLimit(1000);
    p.play();
    expect(p.t).toBe(300);
    p.setLimit(null);
    p.play();
    expect(p.t).toBe(0); // no limit: Mode A behaviour, play at the end restarts
    expect(p.playing).toBe(true);
  });

  it('raising the limit lets playback continue from where it stopped', () => {
    const p = new Player(1000);
    p.setLimit(100);
    p.play();
    p.step(1);
    p.step(1);
    expect(p.t).toBe(100);
    p.setLimit(400);
    p.play();
    p.step(1);
    expect(p.t).toBe(160);
  });

  it('a limit beyond the duration is capped by the duration', () => {
    const p = new Player(300);
    p.setLimit(1000);
    p.seek(900);
    expect(p.t).toBe(300);
  });

  it('setDuration re-clamps t and extends the seekable range', () => {
    const p = new Player(1000);
    p.seek(800);
    p.setDuration(500);
    expect(p.t).toBe(500);
    expect(p.duration).toBe(500);
    p.setDuration(2000);
    p.seek(1800);
    expect(p.t).toBe(1800);
  });
});
