import { describe, expect, it } from 'vitest';
import { availableLevels, LEVELS, type LadderContext } from '../../src/decision/ladder';

const base: LadderContext = { defcon: 5, struck: false, warheadsLeft: 100, extendedTargets: 10 };

describe('availableLevels', () => {
  it('defcon 5', () => expect(availableLevels(base)).toEqual([0, 1]));
  it('defcon 3', () => expect(availableLevels({ ...base, defcon: 3 })).toEqual([0, 1, 2, 3]));
  it('defcon 2', () => expect(availableLevels({ ...base, defcon: 2 })).toEqual([0, 1, 2, 3, 4, 5]));
  it('defcon 1 has no alert', () => expect(availableLevels({ ...base, defcon: 1 })).toEqual([0, 2, 3, 4, 5]));
  it('struck unlocks every strike level', () =>
    expect(availableLevels({ ...base, struck: true })).toEqual([0, 2, 3, 4, 5]));
  it('no warheads left', () => {
    expect(availableLevels({ ...base, warheadsLeft: 0 })).toEqual([0, 1]);
    expect(availableLevels({ ...base, warheadsLeft: 0, defcon: 1 })).toEqual([0]);
  });
  it('no extended targets', () =>
    expect(availableLevels({ ...base, defcon: 2, extendedTargets: 0 })).toEqual([0, 1, 2, 3, 5]));
  it('LEVELS covers 0..5 in order', () => expect(LEVELS.map((l) => l.level)).toEqual([0, 1, 2, 3, 4, 5]));
});
