import { describe, expect, it } from 'vitest';
import { adversaryEscalated, comparisonText, mildestPath } from '../../src/decision/autoplay';
import { playGame } from '../../src/decision/game';
import { de } from '../../src/i18n/de';
import { en } from '../../src/i18n/en';
import { hu } from '../../src/i18n/hu';
import { makeCrisis } from '../fixtures/crisis';

const BANNED = /win|lose|success|fail|better|worse|gewonnen|verloren|besser|schlechter|nyert|vesztett|jobb|rosszabb/i;
const get = (d: unknown, key: string): string =>
  key.split('.').reduce<unknown>((n, p) => (n as Record<string, unknown>)[p], d) as string;

describe('mildestPath', () => {
  const c = makeCrisis();
  it('ends, and every decision is level 0', () => {
    const { decisions, run } = mildestPath(c, 'india');
    expect(run.pending).toBeNull();
    expect(run.ended).not.toBeNull();
    expect(decisions.length).toBeGreaterThan(0);
    expect(decisions.every((d) => d.level === 0)).toBe(true);
  });
  it('is deterministic and matches playGame', () => {
    const a = mildestPath(c, 'india');
    const b = mildestPath(c, 'india');
    expect(a.decisions).toEqual(b.decisions);
    expect(a.run.scenario).toEqual(b.run.scenario);
    expect(playGame(c, 'india', a.decisions).scenario).toEqual(a.run.scenario);
  });
  it('adversaryEscalated reflects levels >= 2', () => {
    const run = mildestPath(c, 'india').run;
    expect(adversaryEscalated(run)).toBe(run.adversaryLevels.some((l) => l >= 2));
  });
});

describe('comparisonText', () => {
  it('picks the key by escalation and passes numbers', () => {
    expect(comparisonText({ deaths: 5 }, { deaths: 3, escalated: true })).toEqual({ key: 'review.compare.escalated', params: { mild: 3, mine: 5 } });
    expect(comparisonText({ deaths: 5 }, { deaths: 3, escalated: false })).toEqual({ key: 'review.compare.calm', params: { mild: 3, mine: 5 } });
  });
  it('has no evaluative words in EN/DE/HU', () => {
    for (const key of ['review.compare.calm', 'review.compare.escalated']) {
      for (const d of [en, de, hu]) {
        const s = get(d, key);
        expect(s).toMatch(/\{mild\}/);
        expect(s).toMatch(/\{mine\}/);
        expect(s).not.toMatch(BANNED);
      }
    }
  });
});
