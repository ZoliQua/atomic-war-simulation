import { describe, expect, it } from 'vitest';
import { CameraDirector } from '../../src/render/camera';
import type { DeckHandle, FlyToOptions } from '../../src/render/deck';
import type { ScenarioEvent } from '../../src/sim/types';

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
  return { deck, flights, listeners, userMoves: () => listeners.forEach((cb) => cb()) };
}

const meta: ScenarioEvent[] = [
  { kind: 'defcon', t: 0, level: 3 },
  { kind: 'camera', t: 100, center: [10, 50], zoom: 4, durationSec: 3 },
  { kind: 'camera', t: 50, center: [0, 0], zoom: 2, durationSec: 2 },
];

describe('CameraDirector', () => {
  it('flies to a camera event when forward playback crosses it', () => {
    const { deck, flights } = fakeDeck();
    const cam = new CameraDirector(deck, meta);
    cam.update(0);
    cam.update(40);
    expect(flights).toEqual([]);
    cam.update(51);
    expect(flights).toEqual([{ center: [0, 0], zoom: 2, durationSec: 2 }]);
    cam.update(52);
    expect(flights).toHaveLength(1);
    cam.update(101);
    expect(flights[1]).toEqual({ center: [10, 50], zoom: 4, durationSec: 3 });
  });

  it('jumps without animation on an explicit seek, even a small forward one', () => {
    const { deck, flights } = fakeDeck();
    const cam = new CameraDirector(deck, meta);
    cam.update(40);
    cam.update(55, true);
    expect(flights).toEqual([{ center: [0, 0], zoom: 2, durationSec: 0 }]);
  });

  it('jumps without animation on a seek (backwards or a large forward jump)', () => {
    const { deck, flights } = fakeDeck();
    const cam = new CameraDirector(deck, meta);
    cam.update(0);
    cam.update(5000);
    expect(flights).toEqual([{ center: [10, 50], zoom: 4, durationSec: 0 }]);
    cam.update(60);
    expect(flights[1]).toEqual({ center: [0, 0], zoom: 2, durationSec: 0 });
  });

  it('stops after the user interacts and picks up again on resume()', () => {
    const { deck, flights, userMoves } = fakeDeck();
    const cam = new CameraDirector(deck, meta);
    cam.update(0);
    userMoves();
    expect(cam.userTookOver).toBe(true);
    cam.update(60);
    cam.update(120);
    expect(flights).toEqual([]);
    cam.resume();
    expect(cam.userTookOver).toBe(false);
    expect(flights).toEqual([{ center: [10, 50], zoom: 4, durationSec: 3 }]);
  });

  it('reports take-over changes (once per change) so the UI can offer "follow scenario camera"', () => {
    const { deck, userMoves } = fakeDeck();
    const cam = new CameraDirector(deck, meta);
    const seen: boolean[] = [];
    const off = cam.onTakeoverChange((v) => seen.push(v));
    userMoves();
    userMoves(); // a continuing drag reports no new change
    expect(seen).toEqual([true]);
    cam.resume();
    expect(seen).toEqual([true, false]);
    cam.resume(); // already following
    expect(seen).toEqual([true, false]);
    off();
    userMoves();
    expect(seen).toEqual([true, false]);
  });

  it('resume(t) on restart flies to the camera event in force at t, and the following seek does not jump again', () => {
    const { deck, flights, userMoves } = fakeDeck();
    const cam = new CameraDirector(deck, meta);
    cam.update(120);
    userMoves();
    cam.resume(60);
    expect(flights.at(-1)).toEqual({ center: [0, 0], zoom: 2, durationSec: 2 });
    const n = flights.length;
    cam.update(60, true);
    expect(flights).toHaveLength(n);
  });

  it('dispose() removes its user-interaction listener', () => {
    const { deck, listeners, userMoves } = fakeDeck();
    const cam = new CameraDirector(deck, meta);
    expect(listeners.size).toBe(1);
    cam.dispose();
    expect(listeners.size).toBe(0);
    userMoves();
    expect(cam.userTookOver).toBe(false);
  });
});
