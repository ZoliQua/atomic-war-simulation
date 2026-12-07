// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { AUDIO_KEY, createThrottle, isPlaybackStep, readAudioPref, writeAudioPref, MAX_THUMPS_PER_SEC } from '../../src/ui/audio';
import { createPlaybackGate, markSplashSeen, shouldShowSplash } from '../../src/ui/splash';

describe('createThrottle', () => {
  it('allows at most 4 events in any one-second window', () => {
    const th = createThrottle(MAX_THUMPS_PER_SEC);
    let ok = 0;
    for (let ms = 0; ms < 1000; ms += 10) if (th.allow(ms)) ok++;
    expect(ok).toBe(4);
  });
  it('allows again after the gap and rejects a burst at one instant', () => {
    const th = createThrottle(4);
    expect([th.allow(0), th.allow(0), th.allow(100), th.allow(250)]).toEqual([true, false, false, true]);
  });
});

describe('isPlaybackStep', () => {
  it('is true only for small forward steps while playing', () => {
    expect(isPlaybackStep(true, 10, 10.5, 600)).toBe(true);
    expect(isPlaybackStep(false, 10, 10.5, 600)).toBe(false); // paused seek
    expect(isPlaybackStep(true, 10, 5, 600)).toBe(false); // backwards
    expect(isPlaybackStep(true, 10, 5000, 600)).toBe(false); // big jump
    expect(isPlaybackStep(true, 10, 10, 600)).toBe(false);
  });
});

describe('audio preference', () => {
  beforeEach(() => localStorage.clear());
  it('is muted by default and persists the choice', () => {
    expect(readAudioPref()).toBe(false);
    writeAudioPref(true);
    expect(localStorage.getItem(AUDIO_KEY)).toBe('on');
    expect(readAudioPref()).toBe(true);
    writeAudioPref(false);
    expect(readAudioPref()).toBe(false);
  });
});

describe('splash first visit', () => {
  beforeEach(() => localStorage.clear());
  it('shows until marked seen, then stays hidden', () => {
    expect(shouldShowSplash()).toBe(true);
    markSplashSeen();
    expect(localStorage.getItem('aws.seenSplash')).toBe('1');
    expect(shouldShowSplash()).toBe(false);
  });
});

describe('createPlaybackGate', () => {
  const mk = (playing: boolean) => ({ playing, play() { this.playing = true; }, pause() { this.playing = false; } });
  it('pauses while held and resumes only if it was playing', () => {
    const p = mk(true);
    const g = createPlaybackGate(() => p);
    g.hold();
    expect(p.playing).toBe(false);
    g.release();
    expect(p.playing).toBe(true);
    const q = mk(false);
    const g2 = createPlaybackGate(() => q);
    g2.hold();
    g2.release();
    expect(q.playing).toBe(false);
  });
  it('nests holds: playback resumes only when the last hold is released', () => {
    const p = mk(true);
    const g = createPlaybackGate(() => p);
    g.hold(); // splash
    g.hold(); // methodology opened from the splash
    g.release(); // splash closes
    expect(p.playing).toBe(false);
    expect(g.held).toBe(true);
    g.release(); // methodology closes
    expect(p.playing).toBe(true);
    expect(g.held).toBe(false);
    g.release(); // unbalanced release is ignored
    expect(g.held).toBe(false);
    expect(p.playing).toBe(true);
  });
  it('a play request during nested holds waits for the last release', () => {
    const p = mk(false);
    const g = createPlaybackGate(() => p);
    g.hold();
    g.hold();
    g.requestPlay();
    g.release();
    expect(p.playing).toBe(false);
    g.release();
    expect(p.playing).toBe(true);
  });
  it('defers a play request made while held', () => {
    const p = mk(false);
    const g = createPlaybackGate(() => p);
    g.hold();
    g.requestPlay();
    expect(p.playing).toBe(false);
    g.release();
    expect(p.playing).toBe(true);
    g.requestPlay();
    expect(p.playing).toBe(true);
  });
});
