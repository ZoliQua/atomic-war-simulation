import { describe, expect, it } from 'vitest';
import { adversaryEscalated, comparisonText, mildestPath } from '../../src/decision/autoplay';
import { playGame } from '../../src/decision/game';
import { de } from '../../src/i18n/de';
import { en } from '../../src/i18n/en';
import { hu } from '../../src/i18n/hu';
import type { GameRun } from '../../src/decision/types';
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

const hand = (adversaryLevels: GameRun['adversaryLevels']): GameRun => ({
  scenario: playGame(makeCrisis(), 'india', []).scenario,
  points: [],
  pending: null,
  ended: 'ceasefire',
  adversaryLevels,
  arsenalLeft: {},
});

describe('adversaryEscalated (hand-built runs)', () => {
  it('is true once the adversary used a nuclear weapon, a demonstration shot included', () => {
    expect(adversaryEscalated(hand([0, 1, 1]))).toBe(false);
    expect(adversaryEscalated(hand([1, 2, 0]))).toBe(true);
    expect(adversaryEscalated(hand([5]))).toBe(true);
    expect(adversaryEscalated(hand([]))).toBe(false);
  });
});

describe('comparisonText', () => {
  it('picks the key by escalation and passes numbers', () => {
    expect(comparisonText({ deaths: 5, allHeld: false }, { deaths: 3, escalated: true })).toEqual({ key: 'review.compare.escalated', params: { mild: 3, mine: 5 } });
    expect(comparisonText({ deaths: 5, allHeld: false }, { deaths: 3, escalated: false })).toEqual({ key: 'review.compare.calm', params: { mild: 3, mine: 5 } });
  });
  it('when the viewer held at every point, says that this is the same path', () => {
    expect(comparisonText({ deaths: 7, allHeld: true }, { deaths: 7, escalated: true })).toEqual({ key: 'review.compare.held', params: { mine: 7 } });
    expect(en.review.compare.held).toBe('You held at every point; this is that path: {mine} deaths.');
  });
  it('the escalated line says nuclear weapons were used, without "too" / "auch" / "is"', () => {
    expect(en.review.compare.escalated).not.toMatch(/\btoo\b|\balso\b/);
    expect(de.review.compare.escalated).not.toMatch(/\bauch\b/i);
    expect(hu.review.compare.escalated).not.toMatch(/\bis\b/);
    expect(en.review.compare.escalated).toMatch(/nuclear weapons/);
  });
  it('has no evaluative words in EN/DE/HU', () => {
    for (const key of ['review.compare.calm', 'review.compare.escalated', 'review.compare.held']) {
      for (const d of [en, de, hu]) {
        const s = get(d, key);
        if (key !== 'review.compare.held') expect(s).toMatch(/\{mild\}/);
        expect(s).toMatch(/\{mine\}/);
        expect(s).not.toMatch(BANNED);
      }
    }
  });
});
