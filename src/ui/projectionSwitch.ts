import { t } from '../i18n';
import type { Projection } from '../render/globe';
import { h, setAttr } from './dom';

const PROJECTION_KEY = 'aws.projection';

/** Saved projection; the flat map when nothing (or something unknown) is stored. */
export function readProjection(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Projection {
  try {
    return storage?.getItem(PROJECTION_KEY) === 'globe' ? 'globe' : 'map';
  } catch {
    return 'map';
  }
}

export function writeProjection(p: Projection, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(PROJECTION_KEY, p);
  } catch {
    /* storage unavailable */
  }
}

export interface ProjectionSwitch {
  readonly el: HTMLElement;
  set(p: Projection): void;
  relabel(): void;
}

/** Map / Globe segmented switch drawn over the map; works the same in both modes. */
export function createProjectionSwitch(initial: Projection, onChange: (p: Projection) => void): ProjectionSwitch {
  let current = initial;
  const el = h('div', 'proj-switch', { role: 'group' });
  const btns = new Map<Projection, HTMLButtonElement>();
  for (const p of ['map', 'globe'] as const) {
    const b = h('button', 'proj-btn', { type: 'button' });
    b.addEventListener('click', () => {
      if (current === p) return;
      set(p);
      onChange(p);
    });
    btns.set(p, b);
    el.append(b);
  }
  function paint(): void {
    for (const [p, b] of btns) {
      b.classList.toggle('is-active', p === current);
      setAttr(b, 'aria-pressed', String(p === current));
    }
  }
  function set(p: Projection): void {
    current = p;
    paint();
  }
  function relabel(): void {
    setAttr(el, 'aria-label', t('view.label'));
    for (const [p, b] of btns) {
      b.textContent = t(p === 'map' ? 'view.map' : 'view.globe');
      setAttr(b, 'title', t(p === 'map' ? 'view.mapTitle' : 'view.globeTitle'));
    }
  }
  relabel();
  paint();
  return { el, set, relabel };
}
