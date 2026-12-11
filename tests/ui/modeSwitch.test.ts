// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { loadMode, saveMode } from '../../src/ui/modeSwitch';

describe('loadMode / saveMode', () => {
  beforeEach(() => localStorage.clear());

  it('defaults to playback when nothing is stored', () => {
    expect(loadMode()).toBe('playback');
  });

  it('round-trips both modes under aws.mode', () => {
    saveMode('decision');
    expect(localStorage.getItem('aws.mode')).toBe('decision');
    expect(loadMode()).toBe('decision');
    saveMode('playback');
    expect(loadMode()).toBe('playback');
  });

  it('falls back to playback for an invalid stored value', () => {
    localStorage.setItem('aws.mode', 'interactive');
    expect(loadMode()).toBe('playback');
    localStorage.setItem('aws.mode', '');
    expect(loadMode()).toBe('playback');
  });
});
