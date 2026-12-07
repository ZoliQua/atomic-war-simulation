// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createMethodology } from '../../src/ui/methodology';
import { createPlaybackGate, createSplash } from '../../src/ui/splash';

const mkPlayer = (playing: boolean) => ({ playing, play() { this.playing = true; }, pause() { this.playing = false; } });

/** The same wiring as `startApp`: one gate shared by the splash and the methodology panel. */
function wire(playing: boolean) {
  const player = mkPlayer(playing);
  const gate = createPlaybackGate(() => player);
  const methodology = createMethodology({ onOpen: () => gate.hold(), onClose: () => gate.release() });
  const splash = createSplash({ onOpenMethodology: () => methodology.open(), onOpen: () => gate.hold(), onClose: () => gate.release() });
  document.body.replaceChildren(splash.el, methodology.el);
  return { player, gate, methodology, splash };
}

describe('dialogs hold playback', () => {
  it('the methodology panel pauses playback and restores it on close', () => {
    const { player, methodology } = wire(true);
    methodology.open();
    expect(player.playing).toBe(false);
    methodology.open(); // re-opening while open takes no second hold
    methodology.close();
    expect(player.playing).toBe(true);
  });

  it('splash → methodology keeps playback paused until the methodology closes', () => {
    const { player, gate, methodology, splash } = wire(false);
    splash.open();
    gate.requestPlay(); // the startup scenario finished computing behind the splash
    expect(player.playing).toBe(false);
    splash.el.querySelector<HTMLButtonElement>('.splash-link')!.click();
    expect(splash.isOpen).toBe(false);
    expect(methodology.isOpen).toBe(true);
    expect(player.playing).toBe(false);
    methodology.close();
    expect(player.playing).toBe(true);
  });
});
