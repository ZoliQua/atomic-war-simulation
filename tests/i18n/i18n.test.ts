// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { t, loc, setLocale, getLocale, onLocaleChange, fmtNumber, fmtCompact, fmtDuration, fmtUtcDate, missingKeys } from '../../src/i18n';
import { en } from '../../src/i18n/en';
import { de } from '../../src/i18n/de';
import { hu } from '../../src/i18n/hu';

describe('i18n', () => {
  it('de and hu cover every en key with non-empty text', () => {
    expect(missingKeys(en, de)).toEqual([]);
    expect(missingKeys(en, hu)).toEqual([]);
  });
  it('missingKeys reports absent and empty paths', () => {
    expect(missingKeys({ a: { b: 'x', c: 'y' }, d: 'z' }, { a: { b: '' }, d: 'z' })).toEqual(['a.b', 'a.c']);
  });
  it('defaults to en, persists and translates', () => {
    expect(getLocale()).toBe('en');
    setLocale('hu');
    expect(localStorage.getItem('aws.locale')).toBe('hu');
    expect(t('stats.deaths')).toBe(hu.stats.deaths);
    expect(t('no.such.key')).toBe('no.such.key');
  });
  it('interpolates params and notifies listeners', () => {
    setLocale('en');
    expect(t('log.detonation', { name: 'X', yield: '3 kt' })).toContain('X');
    let seen = '';
    const off = onLocaleChange((l) => (seen = l));
    setLocale('de');
    expect(seen).toBe('de');
    off();
    setLocale('en');
    expect(seen).toBe('de');
  });
  it('loc picks current locale', () => {
    setLocale('de');
    expect(loc({ en: 'a', de: 'b', hu: 'c' })).toBe('b');
    setLocale('en');
  });
  it('formats durations and numbers', () => {
    expect(fmtDuration(2832)).toBe('T+00:47:12');
    setLocale('de');
    expect(fmtNumber(1234567)).toBe('1.234.567');
    expect(fmtCompact(34_100_000)).toMatch(/^34,1\s?Mio/);
    setLocale('en');
    expect(fmtCompact(34_100_000)).toBe('34.1M');
    expect(fmtCompact(2_500_000_000)).toBe('2.5B');
  });
  it('formats a UTC date per locale', () => {
    const ms = Date.UTC(2030, 2, 14, 23, 59);
    setLocale('en');
    expect(fmtUtcDate(ms)).toBe('Mar 14, 2030');
    setLocale('de');
    expect(fmtUtcDate(ms)).toBe('14. März 2030');
    setLocale('hu');
    expect(fmtUtcDate(ms)).toBe('2030. márc. 14.');
    setLocale('en');
  });
});
