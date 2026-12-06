import { en } from './en';
import { de } from './de';
import { hu } from './hu';

export type Locale = 'en' | 'de' | 'hu';
export type LocalizedText = Record<Locale, string>;
export type Dict = typeof en;

export const LOCALES: readonly Locale[] = ['en', 'de', 'hu'];
const STORAGE_KEY = 'aws.locale';
const dicts: Record<Locale, Dict> = { en, de, hu };
const intlTag: Record<Locale, string> = { en: 'en-US', de: 'de-DE', hu: 'hu-HU' };

function isLocale(v: unknown): v is Locale {
  return v === 'en' || v === 'de' || v === 'hu';
}

function readStored(): Locale {
  try {
    const v = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (isLocale(v)) return v;
  } catch {
    /* storage unavailable */
  }
  return 'en';
}

let current: Locale = readStored();
const listeners = new Set<(l: Locale) => void>();

export function getLocale(): Locale {
  return current;
}

export function setLocale(l: Locale): void {
  current = l;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, l);
  } catch {
    /* storage unavailable */
  }
  for (const cb of [...listeners]) cb(l);
}

export function onLocaleChange(cb: (l: Locale) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function lookup(dict: unknown, key: string): string | undefined {
  let node: unknown = dict;
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

export function t(key: string, params?: Record<string, string | number>): string {
  const raw = lookup(dicts[current], key) ?? lookup(dicts.en, key) ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

export function loc(text: LocalizedText): string {
  return text[current] || text.en;
}

/** Dot-paths present in `a` (a leaf string) but missing or empty in `b`. */
export function missingKeys(a: unknown, b: unknown, prefix = ''): string[] {
  const out: string[] = [];
  if (a === null || typeof a !== 'object') return out;
  const bo = b !== null && typeof b === 'object' ? (b as Record<string, unknown>) : {};
  for (const [k, av] of Object.entries(a as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${k}` : k;
    const bv = bo[k];
    if (typeof av === 'string') {
      if (typeof bv !== 'string' || bv.trim() === '') out.push(path);
    } else {
      out.push(...missingKeys(av, bv, path));
    }
  }
  return out;
}

export function fmtNumber(n: number, opts?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(intlTag[current], opts).format(n);
}

export function fmtCompact(n: number): string {
  return new Intl.NumberFormat(intlTag[current], {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n);
}

/** Seconds -> `T+HH:MM:SS`. */
export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const p = (n: number) => String(n).padStart(2, '0');
  return `T+${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}
