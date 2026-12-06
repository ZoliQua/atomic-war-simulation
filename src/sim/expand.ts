import { flightDurationSec } from './flight';
import { greatCircle, haversineKm, unwrapPath, type LngLat } from './geo';
import { mulberry32 } from './rng';
import type { Carrier, ExpandedScenario, Scenario, Target, Warhead } from './types';
import type { Burst } from './effects';

function build(id: string, actor: string, carrier: Carrier, from: LngLat, to: Target, launchT: number, yieldKt: number, burst: Burst): Warhead {
  const detT = launchT + flightDurationSec(carrier, haversineKm(from, to.at));
  const w: Warhead = { id, actor, carrier, from, to: to.at, launchT, detT, yieldKt, burst, path: unwrapPath(greatCircle(from, to.at, 64)) };
  if (to.name) w.targetName = to.name;
  return w;
}

function pickTarget(targets: Target[], rnd: () => number): Target {
  const total = targets.reduce((s, t) => s + (t.weight ?? 1), 0);
  let r = rnd() * total;
  for (const t of targets) {
    r -= t.weight ?? 1;
    if (r < 0) return t;
  }
  return targets[targets.length - 1]!;
}

export function expandScenario(s: Scenario): ExpandedScenario {
  const rnd = mulberry32(s.seed);
  const warheads: Warhead[] = [];
  s.events.forEach((e, idx) => {
    if (e.kind === 'launch') {
      warheads.push(build(`${idx}-0`, e.actor, e.carrier, e.from, e.to, e.t, e.yieldKt, e.burst));
    } else if (e.kind === 'salvo') {
      if (e.targets.length === 0) throw new Error(`salvo event ${idx} has no targets`);
      if (e.from.length === 0) throw new Error(`salvo event ${idx} has no launch sites`);
      if (Array.isArray(e.yieldKt) && e.yieldKt.length === 0) throw new Error(`salvo event ${idx} has empty yieldKt`);
      if (e.targets.some((t) => !((t.weight ?? 1) > 0))) throw new Error(`salvo event ${idx} has a non-positive target weight`);
      for (let i = 0; i < e.count; i++) {
        const y = Array.isArray(e.yieldKt) ? e.yieldKt[i % e.yieldKt.length]! : e.yieldKt;
        warheads.push(build(`${idx}-${i}`, e.actor, e.carrier, e.from[i % e.from.length]!, pickTarget(e.targets, rnd), e.t + (e.spreadSec * i) / e.count, y, e.burst));
      }
    }
  });
  warheads.sort((a, b) => a.detT - b.detT || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const meta = s.events.filter((e) => e.kind !== 'launch' && e.kind !== 'salvo').sort((a, b) => a.t - b.t);
  return { scenario: s, warheads, meta };
}
