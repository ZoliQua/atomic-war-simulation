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
