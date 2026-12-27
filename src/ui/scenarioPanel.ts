import { loc, t } from '../i18n';
import { loadFilter, saveFilter, visibleList, type ScenarioFilter } from '../scenarios';
import type { Scenario } from '../sim/types';
import { h, setAttr } from './dom';

export interface LayerToggles {
  trajectories: boolean;
  rings: boolean;
  fallout: boolean;
  /** Areas assumed to burn (mass fires). */
  fires: boolean;
  labels: boolean;
  density: boolean;
}

export const DEFAULT_LAYERS: LayerToggles = { trajectories: true, rings: true, fallout: true, fires: true, labels: true, density: false };

const LAYER_KEYS: { key: keyof LayerToggles; label: string }[] = [
  { key: 'trajectories', label: 'layers.trajectories' },
  { key: 'rings', label: 'layers.rings' },
  { key: 'fallout', label: 'layers.fallout' },
  { key: 'fires', label: 'layers.fires' },
  { key: 'labels', label: 'layers.labels' },
  { key: 'density', label: 'layers.population' },
];

export interface ScenarioPanelOptions {
  scenarios: Scenario[];
  onSelect(id: string): void;
  layers: LayerToggles;
  onLayers(layers: LayerToggles): void;
  /** Section inserted between the list and the layer toggles (the parties' arsenal bars). */
  partiesEl: HTMLElement;
  /** Section shown right below the list (the "Modify scenario" editor). */
  editorEl?: HTMLElement;
}

export interface ScenarioPanel {
  readonly el: HTMLElement;
  setLoaded(id: string | null): void;
  relabel(): void;
}

/**
 * Left panel (spec §8.5): Real/Mixed filter, scenario list with the loaded scenario's summary, parties and
 * layer toggles. Changing the filter never unloads the running scenario; when it is filtered out, a note says so.
 */
export function createScenarioPanel(opts: ScenarioPanelOptions): ScenarioPanel {
  let mode: ScenarioFilter = loadFilter();
  let loadedId: string | null = null;
  const layers: LayerToggles = { ...opts.layers };

  // ---- filter (segmented switch)
  const filterBtns = new Map<ScenarioFilter, HTMLButtonElement>();
  const filter = h('div', 'sp-filter', { role: 'group' });
  for (const m of ['real', 'mixed'] as const) {
    const b = h('button', 'sp-filter-btn', { type: 'button' });
    b.addEventListener('click', () => {
      if (mode === m) return;
      mode = m;
      saveFilter(m);
      renderList();
    });
    filterBtns.set(m, b);
    filter.append(b);
  }

  // ---- list
  const heading = h('h2', 'pn-heading');
  const list = h('ul', 'sp-list');
  const hidden = h('p', 'sp-hidden');
  const empty = h('p', 'sp-empty');

  function renderList(): void {
    for (const [m, b] of filterBtns) {
      b.textContent = t(`filter.${m}`);
      b.classList.toggle('is-active', m === mode);
      setAttr(b, 'aria-pressed', String(m === mode));
    }
    const v = visibleList(opts.scenarios, mode, loadedId);
    hidden.hidden = !v.loadedHidden;
    empty.hidden = v.list.length > 0;
    list.replaceChildren(
      ...v.list.map((s) => {
        const loaded = s.id === loadedId;
        const meta = h('span', 'sp-meta', {}, [`${s.year} · ${t(s.historical ? 'scenario.historical' : s.type === 'real' ? 'scenario.real' : 'scenario.fictional')}`]);
        const btn = h('button', `sp-item${loaded ? ' is-loaded' : ''}`, { type: 'button', 'aria-current': String(loaded) }, [
          h('span', 'sp-title', {}, [loc(s.title)]),
          meta,
        ]);
        if (loaded) meta.append(h('span', 'sp-badge', {}, [t('scenario.loaded')]));
        btn.addEventListener('click', () => {
          if (s.id !== loadedId) opts.onSelect(s.id);
        });
        const li = h('li', 'sp-li', {}, [btn]);
        if (loaded) li.append(h('p', 'sp-summary', {}, [loc(s.summary)]));
        return li;
      }),
    );
  }

  // ---- layer toggles
  const layersHeading = h('h2', 'pn-heading');
  const layerLabels: HTMLElement[] = [];
  const layerList = h(
    'div',
    'ly-list',
    {},
    LAYER_KEYS.map(({ key }) => {
      const input = h('input', 'ly-input', { type: 'checkbox' });
      input.checked = layers[key];
      input.addEventListener('change', () => {
        layers[key] = input.checked;
        opts.onLayers({ ...layers });
      });
      const text = h('span', 'ly-text');
      layerLabels.push(text);
      return h('label', 'ly-row', {}, [input, h('span', 'ly-box', { 'aria-hidden': 'true' }), text]);
    }),
  );

  const el = h('div', 'sp', {}, [
    h('section', 'pn-section sp-scenarios', {}, [heading, filter, hidden, list, empty]),
    opts.editorEl,
    opts.partiesEl,
    h('section', 'pn-section ly', {}, [layersHeading, layerList]),
  ]);

  function relabel(): void {
    heading.textContent = t('panel.scenarios');
    setAttr(filter, 'aria-label', t('filter.label'));
    hidden.textContent = t('filter.hidden');
    empty.textContent = t('filter.empty');
    layersHeading.textContent = t('layers.title');
    LAYER_KEYS.forEach(({ label }, i) => {
      layerLabels[i]!.textContent = t(label);
    });
    renderList();
  }

  relabel();

  return {
    el,
    setLoaded(id) {
      loadedId = id;
      renderList();
    },
    relabel,
  };
}
