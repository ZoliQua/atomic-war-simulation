// Phone layout (screens under 1200 px, see the max-width media queries in main.css): the map fills the screen and the
// side panels open one at a time over it from this tab bar. On wide screens the bar is hidden and changes nothing.
import { t } from '../i18n';
import { h, setAttr } from './dom';
import type { AppMode } from './modeSwitch';

/** Which panel covers the map on a phone: none (the map), the left panel or the right panel. */
export type MobilePanel = 'map' | 'left' | 'right';

export interface MobileNav {
  readonly el: HTMLElement;
  readonly panel: MobilePanel;
  show(p: MobilePanel): void;
  /** Marks the left panel's tab: something there needs the viewer (the chosen targets and Confirm). */
  attention(on: boolean): void;
  relabel(mode: AppMode): void;
}

/** `root` gets `data-mpanel`, which the phone styles read. */
export function createMobileNav(root: HTMLElement): MobileNav {
  const order: MobilePanel[] = ['map', 'left', 'right'];
  const buttons = order.map((p) => {
    const b = h('button', 'mn-btn', { type: 'button', 'data-panel': p });
    b.addEventListener('click', () => show(current === p && p !== 'map' ? 'map' : p));
    return b;
  });
  const el = h('nav', 'mobile-nav', {}, buttons);
  let current: MobilePanel = 'map';

  function show(p: MobilePanel): void {
    current = p;
    root.dataset.mpanel = p;
    buttons.forEach((b, i) => setAttr(b, 'aria-pressed', order[i] === p ? 'true' : 'false'));
  }

  function relabel(mode: AppMode): void {
    buttons[0]!.textContent = t('mobile.map');
    buttons[1]!.textContent = t(mode === 'decision' ? 'mobile.crisis' : 'mobile.scenarios');
    buttons[2]!.textContent = t('mobile.data');
    setAttr(el, 'aria-label', t('mobile.nav'));
  }

  show('map');
  return {
    el,
    get panel() {
      return current;
    },
    show,
    attention(on) {
      buttons[1]!.classList.toggle('is-attention', on);
    },
    relabel,
  };
}
