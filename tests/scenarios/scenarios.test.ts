import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../../src/scenarios';
import type { LngLat } from '../../src/sim/geo';
import { expandScenario } from '../../src/sim/expand';
import { haversineKm } from '../../src/sim/geo';
import type { Scenario } from '../../src/sim/types';

/** Every object in `v` that looks like a LocalizedText (has an `en` key), with its path. */
function localizedTexts(v: unknown, path = '$', out: { path: string; value: Record<string, unknown> }[] = []) {
  if (Array.isArray(v)) v.forEach((x, i) => localizedTexts(x, `${path}[${i}]`, out));
  else if (v !== null && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('en' in o) out.push({ path, value: o });
    else for (const [k, x] of Object.entries(o)) localizedTexts(x, `${path}.${k}`, out);
  }
  return out;
}

function coordinates(s: Scenario): LngLat[] {
  const out: LngLat[] = [];
  for (const e of s.events) {
    if (e.kind === 'launch') out.push(e.from, e.to.at);
    else if (e.kind === 'salvo') out.push(...e.from, ...e.targets.map((t) => t.at));
    else if (e.kind === 'camera') out.push(e.center);
  }
  return out;
}

describe('scenario registry', () => {
  it('is non-empty with unique ids', () => {
    expect(SCENARIOS.length).toBeGreaterThan(0);
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
  });
});

describe.each(SCENARIOS.map((s) => [s.id, s] as const))('scenario %s', (_id, s) => {
  it('has non-empty en/de/hu for every localized text', () => {
    const texts = localizedTexts(s);
    // title, summary and every actor name at least
    expect(texts.length).toBeGreaterThanOrEqual(2 + s.actors.length);
    for (const { path, value } of texts) {
      for (const l of ['en', 'de', 'hu']) {
        const str = value[l];
        expect(typeof str === 'string' && str.trim().length > 0, `${path}.${l}`).toBe(true);
      }
    }
  });

  it('references only declared actors', () => {
    const ids = new Set(s.actors.map((a) => a.id));
    for (const e of s.events) if (e.kind === 'launch' || e.kind === 'salvo') expect(ids.has(e.actor), e.actor).toBe(true);
  });

  it('never uses more warheads than an actor holds', () => {
    const used: Record<string, number> = {};
    for (const w of expandScenario(s).warheads) used[w.actor] = (used[w.actor] ?? 0) + 1;
    for (const a of s.actors) expect(used[a.id] ?? 0, a.id).toBeLessThanOrEqual(a.warheads);
  });

  it('keeps every event and every detonation inside [0, durationSec]', () => {
    for (const e of s.events) {
      expect(e.t).toBeGreaterThanOrEqual(0);
      expect(e.t).toBeLessThanOrEqual(s.durationSec);
    }
    for (const w of expandScenario(s).warheads) expect(w.detT, w.id).toBeLessThanOrEqual(s.durationSec);
  });

  it('names every detonation target', () => {
    for (const w of expandScenario(s).warheads) {
      for (const l of ['en', 'de', 'hu'] as const) expect(w.targetName?.[l]?.trim(), `${w.id}.${l}`).toBeTruthy();
    }
  });

  it('classes ballistic missiles truthfully by range', () => {
    for (const w of expandScenario(s).warheads) {
      const km = haversineKm(w.from, w.to);
      if (w.carrier === 'srbm' || w.carrier === 'tactical') expect(km, w.id).toBeLessThanOrEqual(1000);
      if (w.carrier === 'mrbm') {
        expect(km, w.id).toBeGreaterThan(1000);
        expect(km, w.id).toBeLessThan(5500);
      }
    }
  });

  it('has valid coordinates', () => {
    for (const [lng, lat] of coordinates(s)) {
      expect(Number.isFinite(lng) && Number.isFinite(lat)).toBe(true);
      expect(Math.abs(lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(lng)).toBeLessThanOrEqual(180);
    }
  });

  it('expands deterministically', () => {
    expect(expandScenario(s)).toEqual(expandScenario(s));
  });

  it('opens with a caption in the first 60 s', () => {
    expect(s.events.some((e) => e.kind === 'caption' && e.t <= 60)).toBe(true);
  });

  it('has at least one defcon event', () => {
    expect(s.events.some((e) => e.kind === 'defcon')).toBe(true);
  });
});

describe('Cuba, October 1962: forces of the time', () => {
  it('fires at most eight R-12s from Cuba, each within the R-12 range of ~2,080 km', async () => {
    const { cuba1962 } = await import('../../src/scenarios/cuba-1962');
    const { expandScenario } = await import('../../src/sim/expand');
    const { haversineKm } = await import('../../src/sim/geo');
    const fromCuba = expandScenario(cuba1962).warheads.filter((w) => w.actor === 'ussr' && w.yieldKt === 1000 && w.from[1] < 24 && w.from[0] > -85 && w.from[0] < -79);
    expect(fromCuba.length).toBeGreaterThan(0);
    expect(fromCuba.length).toBeLessThanOrEqual(8);
    for (const w of fromCuba) expect(haversineKm(w.from, w.to)).toBeLessThanOrEqual(2080);
  });
});
