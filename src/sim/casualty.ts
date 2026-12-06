import { type Burst, initialDoseRem, overpressurePsi, thermalFluence } from './effects';
import {
  AFFECTED_FLUENCE_CAL_CM2,
  AFFECTED_PSI,
  BLAST_DEATH_ANCHORS,
  BLAST_INJURY_ANCHORS,
  RADIATION_DEATH_ANCHORS,
  RADIATION_INJURY_ANCHORS,
  THERMAL_DEATH_ANCHORS,
  THERMAL_EXPOSURE_FRACTION,
  THERMAL_INJURY_ANCHORS,
  interpLogAnchors,
} from './params';

export interface CellProb {
  death: number;
  injury: number;
}

/** Uninjured / injured fractions of the original population; dead = 1 - u - i. */
export interface CellState {
  u: number;
  i: number;
}

export function promptProbabilities(distKm: number, yieldKt: number, burst: Burst): CellProb {
  const psi = overpressurePsi(distKm, yieldKt, burst);
  const q = thermalFluence(distKm, yieldKt, burst);
  const rem = initialDoseRem(distKm, yieldKt);
  const deaths = [
    interpLogAnchors(psi, BLAST_DEATH_ANCHORS),
    THERMAL_EXPOSURE_FRACTION * interpLogAnchors(q, THERMAL_DEATH_ANCHORS),
    interpLogAnchors(rem, RADIATION_DEATH_ANCHORS),
  ];
  const injuries = [
    interpLogAnchors(psi, BLAST_INJURY_ANCHORS),
    THERMAL_EXPOSURE_FRACTION * interpLogAnchors(q, THERMAL_INJURY_ANCHORS),
    interpLogAnchors(rem, RADIATION_INJURY_ANCHORS),
  ];
  let surv = 1;
  let noInjury = 1;
  deaths.forEach((d, k) => {
    surv *= 1 - d;
    noInjury *= 1 - (d >= 1 ? 1 : Math.min(1, injuries[k]! / (1 - d)));
  });
  const death = 1 - surv;
  return { death, injury: surv * (1 - noInjury) };
}

/** Clamped at 0 so float error (death + injury marginally above 1) never yields negative fractions. */
export function applyProb(s: CellState, p: CellProb): CellState {
  return {
    u: Math.max(0, s.u * (1 - p.death - p.injury)),
    i: Math.max(0, s.i * (1 - p.death) + s.u * p.injury),
  };
}

export function isAffected(distKm: number, yieldKt: number, burst: Burst): boolean {
  return (
    overpressurePsi(distKm, yieldKt, burst) >= AFFECTED_PSI ||
    thermalFluence(distKm, yieldKt, burst) >= AFFECTED_FLUENCE_CAL_CM2
  );
}
