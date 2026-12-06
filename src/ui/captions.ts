import { loc, type LocalizedText } from '../i18n';
import type { SimState } from '../sim/types';
import { h } from './dom';

/** Caption cross-fade time; keep in sync with `.cap-line` transition in main.css. */
const FADE_MS = 400;

export interface Captions {
  readonly el: HTMLElement;
  update(s: SimState): void;
  /** Rewrites the visible caption in the current locale. */
  relabel(): void;
  /** Removes any caption at once (scenario change). */
  reset(): void;
}

/**
 * Documentary captions, bottom-centre over the map. Shows the latest active caption; a change fades the old line
 * out and the new one in (400 ms). DOM work happens only when the caption changes.
 */
export function createCaptions(): Captions {
  const el = h('div', 'captions', { role: 'status', 'aria-live': 'polite' });
  let current: LocalizedText | null = null;
  let line: HTMLElement | null = null;

  function fadeOut(node: HTMLElement): void {
    node.classList.remove('is-in');
    window.setTimeout(() => node.remove(), FADE_MS + 50);
  }

  function show(text: LocalizedText | null): void {
    if (text === current) return;
    current = text;
    if (line) fadeOut(line);
    line = null;
    if (!text) return;
    const node = h('p', 'cap-line', {}, [loc(text)]);
    el.append(node);
    line = node;
    requestAnimationFrame(() => {
      if (line === node) node.classList.add('is-in');
    });
  }

  return {
    el,
    update(s) {
      show(s.captions.length > 0 ? s.captions[s.captions.length - 1]! : null);
    },
    relabel() {
      if (line && current) line.textContent = loc(current);
    },
    reset() {
      current = null;
      line = null;
      el.replaceChildren();
    },
  };
}
