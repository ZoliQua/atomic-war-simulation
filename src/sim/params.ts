// Model constants for the nuclear effects model. Change values here, never inline.

/**
 * Overpressure reference table at 1 kt: [psi, air-burst km, surface-burst km].
 * Source: Glasstone & Dolan, The Effects of Nuclear Weapons (1977), Ch. 3 "Air Blast
 * Phenomena in Air and Surface Bursts" (air-burst and surface-burst overpressure-range curves, approximate), scaled to 1 kt by W^(1/3).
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

/** Fraction of yield emitted as thermal radiation. Glasstone & Dolan 1977, Ch. 7 "Thermal Radiation and Its Effects" (air ~0.35; surface burst reduced by fireball/ground coupling ~0.18). */
export const THERMAL_FRACTION = { air: 0.35, surface: 0.18 } as const;

/** 1 kt = 1e12 cal; 1e12 / (4*pi*1e10 cm²/km²) = 7.9577 cal/cm² per kt at 1 km (no attenuation). Geometry of a point source. */
export const THERMAL_CAL_PER_KT_KM2 = 7.9577;

/** Atmospheric extinction length in km, approximating clear-day visibility. Glasstone & Dolan 1977, Ch. 7 "Thermal Radiation and Its Effects" (atmospheric transmittance; ~18 km visibility is an approximation). */
export const VISIBILITY_KM = 18;

/** Thermal fluence causing third-degree burns, cal/cm² (~8 cal/cm² for moderate yields). Glasstone & Dolan 1977, Ch. 12 "Biological Effects" (burn thresholds, approximate). */
export const THIRD_DEGREE_CAL_CM2 = 8;

/** Dose in rem that defines the lethal-radiation radius. Acute radiation syndrome ~LD50 range (Glasstone & Dolan 1977, Ch. 8). */
export const RAD_REFERENCE_REM = 500;

/** 500-rem initial-radiation range [yield kt, km], log-log interpolated. Glasstone & Dolan 1977, Ch. 8 "Initial Nuclear Radiation", approximated envelope. */
export const R500_TABLE: ReadonlyArray<readonly [kt: number, km: number]> = [
  [1, 0.7],
  [10, 1.15],
  [100, 1.6],
  [1000, 2.3],
  [10000, 3.0],
];

/** Dose relaxation length (km) beyond the 500-rem range: exponential attenuation of gamma/neutrons in air. Glasstone & Dolan 1977, Ch. 8 "Initial Nuclear Radiation" (mean free path of order 0.3 km at sea level). */
export const DOSE_RELAX_KM = 0.33;

/** Fireball radius coefficients km at Y kt: R = c * Y^0.4. Glasstone & Dolan 1977, Ch. 2 "Descriptions of Nuclear Explosions" (fireball maximum radius scaling). */
export const FIREBALL_COEFF = { air: 0.0335, surface: 0.0441 } as const;
export const FIREBALL_EXPONENT = 0.4;

/** Bisection search bounds (km) and tolerance for radiusFor* inversions. Numerical, not physical. */
export const SEARCH_MIN_KM = 0.001;
export const SEARCH_MAX_KM = 500;
export const SEARCH_TOL_KM = 1e-9;

/** Minimum distance (km) used to keep dose/thermal finite as r -> 0. Numerical guard. */
export const MIN_DIST_KM = 0.01;

/**
 * Casualty dose-response anchors: [x, fraction]. Continuous (piecewise-linear in ln x,
 * clamped at both ends) rendering of the banded casualty estimates in OTA 1979,
 * "The Effects of Nuclear War". Blast anchors in psi; thermal in cal/cm2; radiation in rem.
 * Thermal and radiation anchors: approximate, after Glasstone & Dolan 1977 ch. 12 and OTA 1979.
 */
export type Anchors = ReadonlyArray<readonly [x: number, y: number]>;

export const BLAST_DEATH_ANCHORS: Anchors = [[2, 0], [3.5, 0.05], [8, 0.5], [12, 0.98], [20, 1]];
export const BLAST_INJURY_ANCHORS: Anchors = [[1, 0], [1.5, 0.25], [3.5, 0.45], [8, 0.4], [12, 0.02], [20, 0]];
export const THERMAL_DEATH_ANCHORS: Anchors = [[5, 0], [8, 0.1], [12, 0.5], [20, 0.9], [40, 1]];
export const THERMAL_INJURY_ANCHORS: Anchors = [[3, 0], [5, 0.5], [8, 0.8], [12, 0.5], [20, 0.1], [40, 0]];
export const RADIATION_DEATH_ANCHORS: Anchors = [[150, 0], [300, 0.1], [450, 0.5], [700, 0.95], [1000, 1]];
export const RADIATION_INJURY_ANCHORS: Anchors = [[50, 0], [150, 0.5], [300, 0.8], [450, 0.5], [700, 0]];

/** Fraction of the population exposed to direct thermal radiation (indoors/shielded otherwise). Approximate, after OTA 1979. */
export const THERMAL_EXPOSURE_FRACTION = 0.25;

/**
 * Burned area of one detonation over a city, km² at 15 kt, scaling linearly with yield: Hiroshima's ~13 km², the
 * assumption of Toon et al. 2007, "Atmospheric effects and societal consequences of regional scale nuclear
 * conflicts and acts of individual nuclear terrorism", Atmos. Chem. Phys. 7, 1973–2002. Feeds the soot estimate only.
 */
export const BURNED_AREA_KM2_AT_15KT = 13;

/**
 * Building damage classes for the health-care and buildings estimate: at 5 psi most residential buildings collapse
 * and from 2 psi to 5 psi they are heavily damaged (Glasstone & Dolan 1977, §5.139–5.146 and Table 5.146; FEMA,
 * "Planning Guidance for Response to a Nuclear Detonation", 2nd ed. 2010, severe and moderate damage zones).
 */
export const DAMAGE_SEVERE_PSI = 5;
export const DAMAGE_MODERATE_PSI = 2;

/** A cell counts as affected when psi >= this or fluence >= AFFECTED_FLUENCE_CAL_CM2. Numerical/visual threshold. */
export const AFFECTED_PSI = 1;
export const AFFECTED_FLUENCE_CAL_CM2 = 3;

/** Piecewise-linear interpolation of y in ln(x) between anchors; clamped at both ends; x <= 0 gives the first y. */
export function interpLogAnchors(x: number, anchors: Anchors): number {
  const first = anchors[0]!;
  const last = anchors[anchors.length - 1]!;
  if (!(x > first[0])) return first[1];
  if (x >= last[0]) return last[1];
  let i = 0;
  while (x > anchors[i + 1]![0]) i++;
  const [x0, y0] = anchors[i]!;
  const [x1, y1] = anchors[i + 1]!;
  return y0 + ((y1 - y0) * (Math.log(x) - Math.log(x0))) / (Math.log(x1) - Math.log(x0));
}

/**
 * Fallout plume model. A simplified, illustrative model: NOT a WSEG-10 or HPAC calculation.
 * Surface bursts only; one uniform wind; three nested elliptical dose bands.
 */
export const FALLOUT_WIND_KMH = 24;
/** Band reference lengths (km) at 1 Mt; length scales as (Y/1000)^FALLOUT_LENGTH_EXPONENT. */
export const FALLOUT_LENGTH_1MT_KM = { lethal: 90, severe: 160, light: 300 } as const;
export const FALLOUT_LENGTH_EXPONENT = 0.45;
/** Band width as a fraction of band length. */
export const FALLOUT_WIDTH_RATIO = 0.12;
/** Ellipse starts this fraction of its length upwind of ground zero. */
export const FALLOUT_UPWIND_OFFSET = 0.05;
/** Casualty fractions applied to survivors inside each band (illustrative). */
export const FALLOUT_BAND_PROB = {
  lethal: { death: 0.5, injury: 0.3 },
  severe: { death: 0.05, injury: 0.3 },
  light: { death: 0, injury: 0.05 },
} as const;
/** Plume growth/casualty horizon in hours. */
export const FALLOUT_HORIZON_H = 48;
/**
 * Sheltering from fallout (the editor's civil-defence option): a basement or the core of a large building cuts the
 * dose by about 10× or more (protection factor; Glasstone & Dolan 1977, §9.124 and Table 9.125). The bands stand for
 * roughly an order of magnitude of dose each, so a sheltered person is treated as one band milder
 * (lethal → severe → light → none). Illustrative, like the bands.
 */
export const FALLOUT_SHELTERED_BAND = { lethal: 'severe', severe: 'light', light: null } as const;
/**
 * Further deaths from fallout on days 3–14 among the people still alive in a band after the first 48 h, from
 * continued exposure: with the t^-1.2 decay the dose from hour 1 to two weeks is about 1.28× the dose to 48 h
 * (Glasstone & Dolan 1977, §9.145). Illustrative shares; shown as an estimate outside the counters.
 */
export const FALLOUT_LATER_DEATH = { lethal: 0.2, severe: 0.02, light: 0 } as const;
/** Vertices per plume polygon. */
export const FALLOUT_POLYGON_VERTICES = 48;

/**
 * Intercontinental ballistic missile flight time: base + secPerKm × range, ~30 min at 10 000 km (minimum-energy
 * trajectory, boost ~3–5 min, midcourse at ~7 km/s). After published ballistic-missile flight-time estimates (e.g.
 * D. Wright, Union of Concerned Scientists, "Flight times of ballistic missiles"; the commonly cited "about 30 minutes"
 * between the US and Russia); approximate.
 */
export const ICBM_FLIGHT = { baseSec: 600, secPerKm: 0.12 } as const;

/**
 * Submarine-launched ballistic missile flight time: base + secPerKm × range, launched closer to its targets than an
 * ICBM (~7 min at 1000 km, ~22 min at 10 000 km). After the same public flight-time estimates (UCS) and the commonly
 * cited 10–15 min warning time for SLBMs fired from patrol areas near a coast; approximate.
 */
export const SLBM_FLIGHT = { baseSec: 300, secPerKm: 0.1 } as const;

/**
 * Strategic bomber: high-subsonic cruise at ~900 km/h (4.0 s/km), no separate base time. Typical cruise speed of
 * long-range bombers (e.g. B-52H ~850–900 km/h, Tu-95MS ~750–830 km/h; manufacturer and IISS public data); approximate.
 */
export const BOMBER_FLIGHT = { baseSec: 0, secPerKm: 4.0 } as const;

/**
 * Air- or sea-launched cruise missile: subsonic cruise at ~800 km/h (4.5 s/km), no separate base time. Typical of
 * nuclear cruise missiles (e.g. AGM-86B ALCM ~800 km/h, Kh-55 ~720–830 km/h; public specifications); approximate.
 */
export const CRUISE_FLIGHT = { baseSec: 0, secPerKm: 4.5 } as const;

/**
 * Short-range ballistic missiles and tactical weapons (< 1000 km): ~1 min launch preparation/boost, then
 * ~0.4 s/km (≈ 3 min at 300 km, ≈ 5 min at 500 km). After published short-range ballistic-missile flight-time
 * estimates (UCS, see MRBM_FLIGHT); approximate.
 */
export const SHORT_RANGE_FLIGHT = { baseSec: 60, secPerKm: 0.4 } as const;

/**
 * Medium-range ballistic missile (1000–3000 km) flight time: base + secPerKm × range. Approximates minimum-energy
 * trajectories (apogee roughly a quarter of the range, ~250 km at 1000 km): ~8 min at 1000 km, ~12 min at 2000 km,
 * ~16 min at 3000 km. After published ballistic-missile flight-time estimates (e.g. D. Wright, Union of Concerned
 * Scientists, "Flight times of ballistic missiles"); approximate.
 */
export const MRBM_FLIGHT = { baseSec: 240, secPerKm: 0.24 } as const;

/**
 * Nuclear-capable fighter-bomber delivering a gravity bomb: ~10 min for take-off and form-up, then high-subsonic
 * penetration at ~1000 km/h (3.6 s/km, about Mach 0.8 at low altitude). Typical tactical-aircraft profile; approximate.
 */
export const FIGHTER_FLIGHT = { baseSec: 600, secPerKm: 3.6 } as const;

// ---- Global effects (smoke from burning cities, cooling, famine). Fits to published model studies; see the
// Methodology panel. Each estimate has a low and a high factor: the studies disagree, above all on soot.

/**
 * Soot reaching the stratosphere per person living in a burned area, kg. Calibrated so that the regional case of
 * Toon et al. 2007 (Atmos. Chem. Phys. 7, 1973–2002) and Xia et al. 2022 (Nature Food 3, 586–596), 100 × 15 kt on
 * South Asian cities, gives ~5 Tg with this model's burned areas (checked with the GHSL data: 2 × 15 kt on each of
 * the 50 largest South Asian cities puts ~30 million people in burned areas, ~4.6 Tg). Approximate.
 */
export const SOOT_KG_PER_BURNED_PERSON = 150;
/**
 * Low and high factors on soot. Low: Reisner et al. 2018 (J. Geophys. Res. Atmos. 123, 2752–2772) found far less
 * soot lofted into the stratosphere (about an order of magnitude); high: denser fuel loading than assumed. Judgment.
 */
export const SOOT_FACTOR_LOW = 0.1;
export const SOOT_FACTOR_HIGH = 2;
/**
 * Peak global-mean surface cooling, °C, for S Tg of stratospheric soot: A · ln(1 + S / B). Fit to the ensemble
 * results of Xia et al. 2022 (5 Tg ≈ 1.5 °C, 47 Tg ≈ 7 °C, 150 Tg ≈ 10 °C; also Robock et al. 2007, J. Geophys.
 * Res. 112, D13107).
 */
export const COOLING_A_C = 3.7;
export const COOLING_B_TG = 10;
/** Spread between climate models (e.g. Coupe et al. 2019, J. Geophys. Res. Atmos. 124, 8522–8543), as factors. Judgment. */
export const COOLING_FACTOR_LOW = 0.7;
export const COOLING_FACTOR_HIGH = 1.3;
/** Time course: smoke spreads and cooling builds over weeks (e-folding, years); full by ~1 year; decays after year 2. Robock et al. 2007. */
export const COOLING_RISE_YEARS = 0.15;
export const COOLING_PEAK_UNTIL_YEARS = 2;
export const COOLING_DECAY_YEARS = 6;
/**
 * People at risk of starvation in year 2, by stratospheric soot (Tg → people): Xia et al. 2022, Table 1, people
 * without food at the end of year 2 when everyone else gets 1,911 kcal a day, no international trade, half of the
 * livestock feed going to people ("partial livestock"). Linear between the points, 0 at 0 Tg, held above the largest
 * case. The study counts the population of 2010; see FAMINE_STUDY_POP.
 */
export const FAMINE_AT_RISK: readonly (readonly [number, number])[] = [
  [0, 0],
  [5, 255e6],
  [16, 926e6],
  [27, 1.426e9],
  [37, 2.081e9],
  [47, 2.512e9],
  [150, 5.341e9],
];
/** Population of the nations in Xia et al. 2022 (2010 data): famine figures are scaled from it to the scenario's world. */
export const FAMINE_STUDY_POP = 6.7e9;
/**
 * Change in the world's food calories in year 2, %, by soot (Tg → %): Xia et al. 2022, Table 2, "livestock" case
 * (livestock kept and fed as before), no trade, against 2010. Linear between the points, held above the largest.
 */
export const CALORIES_YEAR2: readonly (readonly [number, number])[] = [
  [0, 0],
  [5, -8.2],
  [16, -23.8],
  [27, -33.4],
  [37, -42.1],
  [47, -49.2],
  [150, -81.3],
];
/** Below this central soot estimate (Tg) the studies give no marked global climate effect; the panel says so. Judgment. */
export const SOOT_MEASURABLE_TG = 0.5;
/**
 * Schematic regional pattern of the cooling, relative to the global mean before normalisation: strongest over
 * northern mid- and high-latitude continents, weaker over the tropics, the southern hemisphere and the oceans, as
 * in the maps of Robock et al. 2007 and Xia et al. 2022. Not a climate-model field; shown as a schematic. Judgment.
 */
export const PATTERN_LAND_BASE = 0.9;
export const PATTERN_LAND_NORTH = 1.6;
export const PATTERN_LAND_SOUTH = 0.6;
export const PATTERN_OCEAN_BASE = 0.4;
export const PATTERN_OCEAN_EXTRA = 0.3;
/** Latitudes (°) over which the pattern rises from tropical to mid-latitude strength. */
export const PATTERN_LAT_FROM = 15;
export const PATTERN_LAT_TO = 50;

// ---- Health care and buildings (an estimate shown beside the counters, never in them). National rates per person
// from the World Bank (src/data/countryStats.ts); hospitals are assumed to stand where people live.

/**
 * Share of the hospital beds lost in each damage zone: [severe zone, moderate zone] for the low, central and high
 * estimate. In Hiroshima almost every hospital within about 2 km of ground zero (≈ the 5 psi range of 15 kt) was
 * destroyed and most within the city were unusable (US Strategic Bombing Survey, "The Effects of Atomic Bombs on
 * Hiroshima and Nagasaki", 1946). Judgment for the moderate zone.
 */
export const BEDS_LOST_SHARE = { low: [1, 0], central: [1, 0.5], high: [1, 1] } as const;
