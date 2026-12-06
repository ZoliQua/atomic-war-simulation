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

const plainFmt = new Map<Locale, Intl.NumberFormat>();
const compactFmt = new Map<Locale, Intl.NumberFormat>();

/** Locale-formatted number. Without `opts` the formatter is cached per locale (cheap for per-frame counters). */
export function fmtNumber(n: number, opts?: Intl.NumberFormatOptions): string {
  if (opts) return new Intl.NumberFormat(intlTag[current], opts).format(n);
  let f = plainFmt.get(current);
  if (!f) plainFmt.set(current, (f = new Intl.NumberFormat(intlTag[current])));
  return f.format(n);
}

export function fmtCompact(n: number): string {
  let f = compactFmt.get(current);
  if (!f) {
    f = new Intl.NumberFormat(intlTag[current], { notation: 'compact', maximumFractionDigits: 1 });
    compactFmt.set(current, f);
  }
  return f.format(n);
}

/** Calendar date of a UTC timestamp (ms), formatted per locale, e.g. `Mar 14, 2030`. */
export function fmtUtcDate(ms: number): string {
  return new Intl.DateTimeFormat(intlTag[current], { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(ms);
}

/** Seconds -> `T+HH:MM:SS`. */
export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const p = (n: number) => String(n).padStart(2, '0');
  return `T+${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

/** Yield as `300 kt` below 1000 kt, otherwise `1.2 Mt`, numbers formatted per locale. */
export function fmtYield(kt: number, locale: Locale = current): string {
  const f = (n: number, max: number) => new Intl.NumberFormat(intlTag[locale], { maximumFractionDigits: max }).format(n);
  return kt >= 1000 ? `${f(kt / 1000, 1)} Mt` : `${f(kt, 1)} kt`;
}

/** Pure: render a template key in every locale at once (params may be LocalizedText or numbers). */
export function tAll(key: string, params?: Record<string, string | number | LocalizedText>): LocalizedText {
  const out = {} as LocalizedText;
  for (const l of LOCALES) {
    const raw = lookup(dicts[l], key) ?? lookup(dicts.en, key) ?? key;
    out[l] = params
      ? raw.replace(/\{(\w+)\}/g, (m, name: string) => {
          if (!(name in params)) return m;
          const v = params[name]!;
          if (typeof v === 'number') return new Intl.NumberFormat(intlTag[l]).format(v);
          if (typeof v === 'string') return v;
          return v[l] || v.en;
        })
      : raw;
  }
  return out;
}
