// Model constants for the nuclear effects model. Change values here, never inline.

/**
 * Overpressure reference table at 1 kt: [psi, air-burst km, surface-burst km].
 * Source: Glasstone & Dolan, The Effects of Nuclear Weapons (1977), Figs. 3.73/3.74
 * envelopes (optimum height of burst for air; surface burst), scaled to 1 kt by W^(1/3).
 */
export const PSI_TABLE: ReadonlyArray<readonly [psi: number, airKm: number, surfaceKm: number]> = [
  [200, 0.1, 0.09],
  [100, 0.14, 0.11],
  [50, 0.18, 0.14],
  [20, 0.29, 0.21],
  [10, 0.46, 0.29],
  [5, 0.67, 0.43],
  [2, 1.2, 0.74],
  [1, 2.0, 1.2],
  [0.5, 3.4, 2.0],
];

/** Fraction of yield emitted as thermal radiation. Glasstone & Dolan 1977, Ch. 7 (air ~0.34-0.35; surface burst reduced by fireball/ground coupling ~0.18). */
export const THERMAL_FRACTION = { air: 0.34, surface: 0.18 } as const;

/** 1 kt = 1e12 cal; 1e12 / (4*pi*1e10 cm²/km²) = 7.9577 cal/cm² per kt at 1 km (no attenuation). Geometry of a point source. */
export const THERMAL_CAL_PER_KT_KM2 = 7.9577;

/** Atmospheric extinction length in km, approximating clear-day visibility. Glasstone & Dolan 1977, Sec. 7.xx (transmittance, ~18 km visibility). */
export const VISIBILITY_KM = 18;

/** Thermal fluence causing third-degree burns, cal/cm² (~8 cal/cm² for moderate yields). Glasstone & Dolan 1977, Ch. 12 (burn thresholds). */
export const THIRD_DEGREE_CAL_CM2 = 8;

/** Dose in rem that defines the lethal-radiation radius. Acute radiation syndrome ~LD50 range (Glasstone & Dolan 1977, Ch. 8). */
export const RAD_REFERENCE_REM = 500;

/** 500-rem initial-radiation range [yield kt, km], log-log interpolated. Glasstone & Dolan 1977, Ch. 8 (Fig. 8.x) approximated envelope. */
export const R500_TABLE: ReadonlyArray<readonly [kt: number, km: number]> = [
  [1, 0.7],
  [10, 1.15],
  [100, 1.6],
  [1000, 2.3],
  [10000, 3.0],
];

/** Dose relaxation length (km) beyond the 500-rem range: exponential attenuation of gamma/neutrons in air. Glasstone & Dolan 1977, Ch. 8 (mean free path of order 0.3 km at sea level). */
export const DOSE_RELAX_KM = 0.33;

/** Fireball radius coefficients km at Y kt: R = c * Y^0.4. Glasstone & Dolan 1977, Sec. 2 (fireball maximum radius scaling). */
export const FIREBALL_COEFF = { air: 0.0335, surface: 0.0441 } as const;
export const FIREBALL_EXPONENT = 0.4;

/** Bisection search bounds (km) and tolerance for radiusFor* inversions. Numerical, not physical. */
export const SEARCH_MIN_KM = 0.001;
export const SEARCH_MAX_KM = 500;
export const SEARCH_TOL_KM = 1e-9;

/** Minimum distance (km) used to keep dose/thermal finite as r -> 0. Numerical guard. */
export const MIN_DIST_KM = 0.01;
