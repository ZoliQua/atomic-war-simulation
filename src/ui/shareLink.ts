// Shareable links: the state worth sharing lives in the URL fragment (never sent to a server).
//   Playback:  #s=<scenario>&t=<sec>[&n.<actor>=<pct>…][&y=<pct>][&b=air|surface][&w=<deg>][&sh=1]
//   Decision:  #c=<crisis>&side=<actor>&d=<decisions>
//   Either may add the global-effects map: &g=low|central|high&gy=<years, 0–10 in quarter steps>
// Decisions are '.'-separated: a level digit, or for a limited strike `3~site,weapon,kt,a|s~…`.
// Parsing is strict: unknown ids or values outside the editor's steps are dropped, never guessed.
import type { Decision, Level, StrikePick } from '../decision/types';
import type { Estimate } from '../sim/global';
import { BURST_OPTIONS, DEFAULT_VARIANT, isDefaultVariant, SHARE_STEPS, WIND_STEPS, YIELD_STEPS, type Variant } from '../scenarios/variant';

/** The global-effects map shown with the link (src/ui/globalPanel.ts); absent when the map is off. */
export interface GlobalLink {
  estimate: Estimate;
  years: number;
}

export type LinkState = (
  | { kind: 'playback'; scenarioId: string; t: number; variant: Variant }
  | { kind: 'decision'; crisisId: string; sideId: string; decisions: Decision[] }
) & { global?: GlobalLink };

const ESTIMATES: readonly Estimate[] = ['low', 'central', 'high'];
const YEARS = /^(10|\d)(\.(25|5|75))?$/;

function parseGlobal(q: URLSearchParams): GlobalLink | undefined {
  const e = q.get('g');
  const y = q.get('gy');
  if (e === null || !ESTIMATES.includes(e as Estimate)) return undefined;
  const years = y !== null && YEARS.test(y) && Number(y) <= 10 ? Number(y) : 2;
  return { estimate: e as Estimate, years };
}

const ID = /^[a-z0-9-]{1,64}$/;
/** Scenario actor ids, some of them camelCase (`northKorea`, `northPact`). */
const ACTOR = /^[A-Za-z0-9-]{1,64}$/;
const INT = /^\d{1,7}$/;

const step = (steps: readonly number[], raw: string | null): number | undefined => {
  if (raw === null || !INT.test(raw)) return undefined;
  const n = Number(raw);
  return steps.includes(n) ? n : undefined;
};

function formatDecision(d: Decision): string {
  if (d.level !== 3 || !d.picks?.length) return String(d.level);
  return ['3', ...d.picks.map((p) => `${p.siteId},${p.weaponId},${p.yieldKt},${p.burst === 'surface' ? 's' : 'a'}`)].join('~');
}

function parseDecision(raw: string): Decision | null {
  const [head, ...picks] = raw.split('~');
  if (!head || !/^[0-5]$/.test(head)) return null;
  const level = Number(head) as Level;
  if (picks.length === 0) return level === 3 ? null : { level };
  if (level !== 3) return null;
  const out: StrikePick[] = [];
  for (const p of picks) {
    const [siteId, weaponId, kt, b] = p.split(',');
    if (!siteId || !weaponId || !kt || !ID.test(siteId) || !ID.test(weaponId) || !/^\d{1,6}(\.\d{1,3})?$/.test(kt) || (b !== 'a' && b !== 's')) return null;
    out.push({ siteId, weaponId, yieldKt: Number(kt), burst: b === 's' ? 'surface' : 'air' });
  }
  return { level, picks: out };
}

/** The fragment (without '#') for a state. */
export function formatLink(s: LinkState): string {
  const q = new URLSearchParams();
  if (s.kind === 'playback') {
    q.set('s', s.scenarioId);
    q.set('t', String(Math.max(0, Math.round(s.t))));
    const v = s.variant;
    if (!isDefaultVariant(v)) {
      for (const [actor, pct] of Object.entries(v.share)) if (pct !== 100) q.set(`n.${actor}`, String(pct));
      if (v.yieldPct !== 100) q.set('y', String(v.yieldPct));
      if (v.burst !== 'keep') q.set('b', v.burst);
      if (v.windDeg !== null) q.set('w', String(v.windDeg));
      if (v.shelter) q.set('sh', '1');
    }
  } else {
    q.set('c', s.crisisId);
    q.set('side', s.sideId);
    q.set('d', s.decisions.map(formatDecision).join('.'));
  }
  if (s.global) {
    q.set('g', s.global.estimate);
    q.set('gy', String(s.global.years));
  }
  return q.toString().replace(/%2C/g, ',').replace(/%7E/gi, '~');
}

/** The state in a fragment (with or without '#'), or null if it holds none. Ids are checked by the caller. */
export function parseLink(hash: string): LinkState | null {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const scenarioId = q.get('s');
  if (scenarioId !== null) {
    if (!ID.test(scenarioId)) return null;
    const tRaw = q.get('t');
    const t = tRaw !== null && INT.test(tRaw) ? Number(tRaw) : 0;
    const share: Record<string, number> = {};
    for (const [k, val] of q) {
      if (!k.startsWith('n.')) continue;
      const actor = k.slice(2);
      const pct = step(SHARE_STEPS, val);
      if (ACTOR.test(actor) && pct !== undefined) share[actor] = pct;
    }
    const b = q.get('b');
    const variant: Variant = {
      share,
      yieldPct: step(YIELD_STEPS, q.get('y')) ?? DEFAULT_VARIANT.yieldPct,
      burst: b !== null && BURST_OPTIONS.includes(b as Variant['burst']) && b !== 'keep' ? (b as Variant['burst']) : 'keep',
      windDeg: step(WIND_STEPS, q.get('w')) ?? null,
    };
    if (q.get('sh') === '1') variant.shelter = true;
    const global = parseGlobal(q);
    return global ? { kind: 'playback', scenarioId, t, variant, global } : { kind: 'playback', scenarioId, t, variant };
  }
  const crisisId = q.get('c');
  const sideId = q.get('side');
  if (crisisId === null || sideId === null || !ID.test(crisisId) || !ID.test(sideId)) return null;
  const raw = q.get('d') ?? '';
  const decisions: Decision[] = [];
  // A malformed entry ends the list: the run is replayed up to the last decision that could be read.
  for (const part of raw ? raw.split('.') : []) {
    const d = parseDecision(part);
    if (!d) break;
    decisions.push(d);
  }
  const global = parseGlobal(q);
  return global ? { kind: 'decision', crisisId, sideId, decisions, global } : { kind: 'decision', crisisId, sideId, decisions };
}

/** A full URL for the state, on the page's own origin and path. */
export function shareUrl(s: LinkState, loc: Pick<Location, 'origin' | 'pathname' | 'search'>): string {
  return `${loc.origin}${loc.pathname}${loc.search}#${formatLink(s)}`;
}
