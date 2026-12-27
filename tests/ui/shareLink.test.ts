import { describe, expect, it } from 'vitest';
import { playablePrefix, playGame } from '../../src/decision/game';
import { mildestPath } from '../../src/decision/autoplay';
import { getCrisis } from '../../src/decision/crises';
import type { Decision } from '../../src/decision/types';
import { SCENARIOS } from '../../src/scenarios';
import { DEFAULT_VARIANT } from '../../src/scenarios/variant';
import { formatLink, parseLink, shareUrl, type LinkState } from '../../src/ui/shareLink';

describe('share links', () => {
  it('round-trips a playback state with a variant', () => {
    const s: LinkState = {
      kind: 'playback',
      scenarioId: 'nato-russia',
      t: 3600,
      variant: { share: { usa: 50, russia: 0 }, yieldPct: 150, burst: 'surface', windDeg: 270 },
    };
    const hash = formatLink(s);
    expect(hash).toBe('s=nato-russia&t=3600&n.usa=50&n.russia=0&y=150&b=surface&w=270');
    expect(parseLink(`#${hash}`)).toEqual(s);
  });

  it('round-trips every registry scenario and actor id', () => {
    for (const sc of SCENARIOS) {
      const share = Object.fromEntries(sc.actors.map((a) => [a.id, 50]));
      const s: LinkState = { kind: 'playback', scenarioId: sc.id, t: 60, variant: { ...DEFAULT_VARIANT, share } };
      expect(parseLink(formatLink(s))).toEqual(s);
    }
  });

  it('a default variant adds nothing to the link', () => {
    expect(formatLink({ kind: 'playback', scenarioId: 'india-pakistan', t: 12.6, variant: DEFAULT_VARIANT })).toBe('s=india-pakistan&t=13');
  });

  it('drops values outside the editor steps and bad ids', () => {
    const p = parseLink('#s=india-pakistan&t=-5&n.india=33&n.Bad!=50&y=999&b=nuke&w=10');
    expect(p).toEqual({ kind: 'playback', scenarioId: 'india-pakistan', t: 0, variant: DEFAULT_VARIANT });
    expect(parseLink('#s=../../etc')).toBeNull();
    expect(parseLink('')).toBeNull();
    expect(parseLink('#foo=bar')).toBeNull();
  });

  it('round-trips a decision run', () => {
    const decisions: Decision[] = [
      { level: 1 },
      { level: 3, picks: [{ siteId: 'sargodha', weaponId: 'agni', yieldKt: 40, burst: 'surface' }, { siteId: 'kamra', weaponId: 'prithvi', yieldKt: 12, burst: 'air' }] },
      { level: 0 },
    ];
    const s: LinkState = { kind: 'decision', crisisId: 'india-pakistan', sideId: 'india', decisions };
    const hash = formatLink(s);
    expect(hash).toBe('c=india-pakistan&side=india&d=1.3~sargodha,agni,40,s~kamra,prithvi,12,a.0');
    expect(parseLink(hash)).toEqual(s);
  });

  it('stops reading decisions at the first malformed entry', () => {
    const p = parseLink('#c=india-pakistan&side=india&d=1.9.0');
    expect(p).toEqual({ kind: 'decision', crisisId: 'india-pakistan', sideId: 'india', decisions: [{ level: 1 }] });
    const q = parseLink('#c=india-pakistan&side=india&d=3');
    expect(q && q.kind === 'decision' ? q.decisions : null).toEqual([]);
  });

  it('builds a full URL on the page origin', () => {
    const url = shareUrl({ kind: 'decision', crisisId: 'false-alarm', sideId: 'usa', decisions: [] }, { origin: 'https://x.test', pathname: '/aws/', search: '' });
    expect(url).toBe('https://x.test/aws/#c=false-alarm&side=usa&d=');
  });
});

describe('playablePrefix', () => {
  const c = getCrisis('india-pakistan')!;

  it('keeps decisions the run accepts', () => {
    const ds: Decision[] = [{ level: 0 }, { level: 0 }];
    expect(playablePrefix(c, 'india', ds)).toEqual(playGame(c, 'india', ds).points.length >= 2 ? ds : ds.slice(0, 1));
  });

  it('cuts at an invalid pick and ignores decisions after the end', () => {
    expect(playablePrefix(c, 'india', [{ level: 3, picks: [{ siteId: 'nowhere', weaponId: 'agni', yieldKt: 40, burst: 'air' }] }])).toEqual([]);
    const ended = mildestPath(c, 'india');
    expect(ended.run.ended).not.toBeNull();
    const full: Decision[] = [...ended.decisions, { level: 0 }, { level: 0 }];
    expect(playablePrefix(c, 'india', full)).toEqual(ended.decisions);
    // A level the point does not offer ends the list.
    expect(playablePrefix(c, 'india', [{ level: 5 }])).toEqual(playGame(c, 'india', []).pending!.levels.includes(5) ? [{ level: 5 }] : []);
  });
});

describe('global-effects map in links', () => {
  it('round-trips estimate and years for both kinds, and is absent when the map is off', () => {
    const pb = { kind: 'playback' as const, scenarioId: 'india-pakistan', t: 100, variant: DEFAULT_VARIANT, global: { estimate: 'high' as const, years: 2.5 } };
    expect(formatLink(pb)).toContain('g=high&gy=2.5');
    expect(parseLink(formatLink(pb))).toEqual(pb);
    const dc = { kind: 'decision' as const, crisisId: 'false-alarm', sideId: 'usa', decisions: [{ level: 0 as const }], global: { estimate: 'low' as const, years: 0 } };
    expect(parseLink(formatLink(dc))).toEqual(dc);
    expect(parseLink('#s=india-pakistan&t=5')).not.toHaveProperty('global');
  });

  it('drops unknown estimates and falls back to year 2 for years outside the slider steps', () => {
    expect(parseLink('#s=india-pakistan&g=worst&gy=3')).not.toHaveProperty('global');
    expect(parseLink('#s=india-pakistan&g=central&gy=11')).toMatchObject({ global: { estimate: 'central', years: 2 } });
    expect(parseLink('#s=india-pakistan&g=central&gy=1.3')).toMatchObject({ global: { years: 2 } });
    expect(parseLink('#s=india-pakistan&g=central&gy=10')).toMatchObject({ global: { years: 10 } });
  });
});

describe('shelter in links', () => {
  it('round-trips the shelter option and ignores other values', () => {
    const s = { kind: 'playback' as const, scenarioId: 'india-pakistan', t: 0, variant: { ...DEFAULT_VARIANT, shelter: true } };
    expect(formatLink(s)).toContain('sh=1');
    expect(parseLink(formatLink(s))).toEqual(s);
    expect(parseLink('#s=india-pakistan&sh=yes')).toMatchObject({ variant: { share: {} } });
    expect((parseLink('#s=india-pakistan&sh=yes') as { variant: object }).variant).not.toHaveProperty('shelter');
  });
});
