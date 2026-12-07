// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { setLocale } from '../../src/i18n';
import { de } from '../../src/i18n/de';
import { en } from '../../src/i18n/en';
import { CameraDirector } from '../../src/render/camera';
import type { DeckHandle, FlyToOptions } from '../../src/render/deck';
import type { ScenarioEvent } from '../../src/sim/types';
import { createFollowCamera } from '../../src/ui/followCamera';

function fakeDeck() {
  const flights: FlyToOptions[] = [];
  const listeners = new Set<() => void>();
  const deck = {
    flyTo: (o: FlyToOptions) => flights.push(o),
    onUserInteract: (cb: () => void) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  } as unknown as DeckHandle;
  return { deck, flights, userMoves: () => listeners.forEach((cb) => cb()) };
}

const meta: ScenarioEvent[] = [{ kind: 'camera', t: 50, center: [10, 50], zoom: 4, durationSec: 3 }];

afterEach(() => setLocale('en'));

describe('follow-scenario-camera control', () => {
  it('appears only after the user takes over, and a click hands the camera back to the scenario', () => {
    const { deck, flights, userMoves } = fakeDeck();
    const cam = new CameraDirector(deck, meta);
    const follow = createFollowCamera();
    follow.bind(cam);
    cam.update(60);
    expect(follow.el.hidden).toBe(true);
    userMoves();
    expect(follow.el.hidden).toBe(false);
    const before = flights.length;
    follow.el.click();
    expect(cam.userTookOver).toBe(false);
    expect(follow.el.hidden).toBe(true);
    expect(flights.slice(before)).toEqual([{ center: [10, 50], zoom: 4, durationSec: 3 }]);
  });

  it('rebinding to a new scenario camera drops the old one', () => {
    const a = fakeDeck();
    const b = fakeDeck();
    const camA = new CameraDirector(a.deck, meta);
    const camB = new CameraDirector(b.deck, meta);
    const follow = createFollowCamera();
    follow.bind(camA);
    a.userMoves();
    expect(follow.el.hidden).toBe(false);
    follow.bind(camB);
    expect(follow.el.hidden).toBe(true);
    a.userMoves();
    expect(follow.el.hidden).toBe(true);
    follow.el.click();
    expect(camA.userTookOver).toBe(true);
  });

  it('is labelled in the current locale', () => {
    const follow = createFollowCamera();
    expect(follow.el.textContent).toBe(en.camera.follow);
    setLocale('de');
    follow.relabel();
    expect(follow.el.textContent).toBe(de.camera.follow);
    expect(follow.el.title).toBe(de.camera.followTitle);
  });
});
