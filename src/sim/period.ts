// Population of a past year: the population grid shows 2025 (GHSL epoch), so a scenario set in an earlier year
// scales each detonation's people by its country's population then, as a share of 2025 (World Bank / UN WPP, within
// today's borders; src/data/countryStats.ts). One factor per country: cities that grew faster than their country
// are still overstated. Pure.
import { BASE_POP_YEAR, COUNTRY_STATS, PERIOD_YEARS, WORLD_POP, type PeriodYear } from '../data/countryStats';

export const isPeriodYear = (y: number | undefined): y is PeriodYear => PERIOD_YEARS.includes(y as PeriodYear);

/** Population of `year` as a share of the grid's year, for a country (null: at sea or unknown → world share). */
export function popScale(iso: string | null, year: number | undefined): number {
  if (!isPeriodYear(year)) return 1;
  const col = PERIOD_YEARS.indexOf(year) + 1;
  const row = iso ? COUNTRY_STATS[iso] : undefined;
  return (row?.[col] as number | null | undefined) ?? WORLD_POP[year] / WORLD_POP[BASE_POP_YEAR];
}

/** World population in a scenario's population year (the grid's year when it has none). */
export const worldPop = (year: number | undefined): number => WORLD_POP[isPeriodYear(year) ? year : BASE_POP_YEAR];
