/**
 * Nuclear warhead inventories per state (military stockpiles: deployed + reserve, without retired warheads awaiting
 * dismantlement), rounded. Source: Federation of American Scientists, "Status of World Nuclear Forces 2025".
 * Scenarios use these as each real actor's `warheads`, the upper bound on what it can launch.
 */
export const ARSENALS = {
  usa: 3700,
  russia: 4300,
  china: 600,
  france: 290,
  uk: 225,
  india: 180,
  pakistan: 170,
  israel: 90,
  northKorea: 50,
} as const;
