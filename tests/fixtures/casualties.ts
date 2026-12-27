import type { CasualtyResult, ExpandedScenario } from '../../src/sim/types';

/** Deterministic fake casualties: deaths = yieldKt*10, fallout ramps linearly over 48 h. */
export function fakeCasualties(x: ExpandedScenario): CasualtyResult {
  return {
    impacts: x.warheads.map((w) => {
      const deaths = w.yieldKt * 10;
      const injured = w.yieldKt * 20;
      const fd = new Float32Array(49);
      const fi = new Float32Array(49);
      for (let h = 0; h <= 48; h++) {
        fd[h] = (w.yieldKt * h) / 4;
        fi[h] = (w.yieldKt * h) / 2;
      }
      return { warheadId: w.id, deaths, injured, affected: w.yieldKt * 50, firePop: w.yieldKt * 20, severePop: w.yieldKt * 10, moderatePop: w.yieldKt * 15, iso: null, falloutLaterDeaths: w.burst === 'surface' ? w.yieldKt : 0, falloutDeathsByHour: fd, falloutInjuredByHour: fi };
    }),
  };
}
