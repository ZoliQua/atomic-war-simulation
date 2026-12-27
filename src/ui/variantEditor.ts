// "Modify scenario" section of the left panel: what-if settings for the loaded registry scenario (share of each
// side's launches, yield, burst height, fallout wind). It never offers targets: see src/scenarios/variant.ts.
import { loc, t } from '../i18n';
import {
  BURST_OPTIONS,
  DEFAULT_VARIANT,
  isDefaultVariant,
  normalizeVariant,
  SHARE_STEPS,
  WIND_STEPS,
  YIELD_STEPS,
  type BurstOverride,
  type Variant,
} from '../scenarios/variant';
import type { Scenario } from '../sim/types';
import { h, setAttr } from './dom';

export interface VariantEditorOptions {
  /** The viewer asked to show `v` (the default variant: the original scenario). */
  onApply(v: Variant): void;
}

export interface VariantEditor {
  readonly el: HTMLElement;
  /** The registry scenario on screen and the variant it is shown with; null hides the section. */
  setScenario(s: Scenario | null, v: Variant): void;
  relabel(): void;
}

const sameVariant = (s: Scenario, a: Variant, b: Variant): boolean =>
  JSON.stringify(normalizeVariant(s, a)) === JSON.stringify(normalizeVariant(s, b));

function select(onChange: () => void): HTMLSelectElement {
  const el = h('select', 've-select');
  el.addEventListener('change', onChange);
  return el;
}

function fill(el: HTMLSelectElement, options: { value: string; label: string }[], value: string): void {
  el.replaceChildren(...options.map((o) => h('option', '', { value: o.value }, [o.label])));
  el.value = value;
}

export function createVariantEditor(opts: VariantEditorOptions): VariantEditor {
  let scenario: Scenario | null = null;
  /** Variant on screen. */
  let applied: Variant = DEFAULT_VARIANT;
  /** Variant being edited. */
  let draft: Variant = DEFAULT_VARIANT;

  const heading = h('h2', 'pn-heading');
  const intro = h('p', 've-intro');
  const shares = h('div', 've-rows');
  const yieldSel = select(() => {
    draft = { ...draft, yieldPct: Number(yieldSel.value) };
    sync();
  });
  const burstSel = select(() => {
    draft = { ...draft, burst: burstSel.value as BurstOverride };
    sync();
  });
  const windSel = select(() => {
    draft = { ...draft, windDeg: windSel.value === '' ? null : Number(windSel.value) };
    sync();
  });
  const shelterSel = select(() => {
    draft = { ...draft, shelter: shelterSel.value === '1' };
    sync();
  });
  const shelterLabel = h('span', 've-label');
  const yieldLabel = h('span', 've-label');
  const burstLabel = h('span', 've-label');
  const windLabel = h('span', 've-label');
  const apply = h('button', 've-btn ve-apply', { type: 'button' });
  const reset = h('button', 've-btn', { type: 'button' });
  const status = h('p', 've-status', { role: 'status' });
  apply.addEventListener('click', () => {
    if (scenario && !sameVariant(scenario, draft, applied)) opts.onApply(normalizeVariant(scenario, draft));
  });
  reset.addEventListener('click', () => {
    draft = DEFAULT_VARIANT;
    if (scenario && !isDefaultVariant(normalizeVariant(scenario, applied))) opts.onApply(DEFAULT_VARIANT);
    render();
  });

  const el = h('section', 'pn-section ve', {}, [
    heading,
    intro,
    shares,
    h('label', 've-row', {}, [yieldLabel, yieldSel]),
    h('label', 've-row', {}, [burstLabel, burstSel]),
    h('label', 've-row', {}, [windLabel, windSel]),
    h('label', 've-row', {}, [shelterLabel, shelterSel]),
    h('div', 've-actions', {}, [apply, reset]),
    status,
  ]);
  el.hidden = true;

  function sync(): void {
    if (!scenario) return;
    const changed = !sameVariant(scenario, draft, applied);
    apply.disabled = !changed;
    reset.disabled = isDefaultVariant(normalizeVariant(scenario, draft)) && isDefaultVariant(normalizeVariant(scenario, applied));
    status.hidden = isDefaultVariant(normalizeVariant(scenario, applied));
  }

  function render(): void {
    if (!scenario) return;
    const s = scenario;
    shares.replaceChildren(
      ...s.actors.map((a) => {
        const sel = select(() => {
          draft = { ...draft, share: { ...draft.share, [a.id]: Number(sel.value) } };
          sync();
        });
        fill(
          sel,
          [...SHARE_STEPS].reverse().map((p) => ({
            value: String(p),
            label: p === 100 ? `${t('editor.shareAll')} (100 %)` : p === 0 ? t('editor.shareNone') : `${p} %`,
          })),
          String(draft.share[a.id] ?? 100),
        );
        return h('label', 've-row', {}, [h('span', 've-label', {}, [t('editor.share', { name: loc(a.name) })]), sel]);
      }),
    );
    fill(yieldSel, YIELD_STEPS.map((p) => ({ value: String(p), label: `${p} %` })), String(draft.yieldPct));
    const burstKey = { keep: 'editor.burstKeep', air: 'editor.burstAir', surface: 'editor.burstSurface' } as const;
    fill(burstSel, BURST_OPTIONS.map((b) => ({ value: b, label: t(burstKey[b]) })), draft.burst);
    const dirs = t('editor.dirs').split('|');
    fill(
      windSel,
      [{ value: '', label: t('editor.windKeep') }, ...WIND_STEPS.map((d, i) => ({ value: String(d), label: t('editor.windTo', { dir: dirs[i] ?? `${d}°` }) }))],
      draft.windDeg === null ? '' : String(draft.windDeg),
    );
    fill(
      shelterSel,
      [
        { value: '', label: t('editor.shelterNone') },
        { value: '1', label: t('editor.shelterMost') },
      ],
      draft.shelter ? '1' : '',
    );
    sync();
  }

  function relabel(): void {
    heading.textContent = t('editor.title');
    intro.textContent = t('editor.intro');
    yieldLabel.textContent = t('editor.yield');
    burstLabel.textContent = t('editor.burst');
    windLabel.textContent = t('editor.wind');
    shelterLabel.textContent = t('editor.shelter');
    apply.textContent = t('editor.apply');
    reset.textContent = t('editor.reset');
    status.textContent = t('editor.modified');
    setAttr(el, 'aria-label', t('editor.title'));
    render();
  }

  relabel();

  return {
    el,
    setScenario(s, v) {
      scenario = s;
      applied = s ? normalizeVariant(s, v) : DEFAULT_VARIANT;
      draft = applied;
      el.hidden = s === null;
      render();
    },
    relabel,
  };
}
