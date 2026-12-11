import type { Level, LevelKey } from './types';

export const LEVELS: readonly { level: Level; key: LevelKey }[] = [
  { level: 0, key: 'hold' },
  { level: 1, key: 'alert' },
  { level: 2, key: 'demo' },
  { level: 3, key: 'limited' },
  { level: 4, key: 'extended' },
  { level: 5, key: 'full' },
];

export interface LadderContext {
  defcon: 1 | 2 | 3 | 4 | 5;
  struck: boolean;
  warheadsLeft: number;
  extendedTargets: number;
}

/** Levels the viewer may choose now, ascending. */
export function availableLevels(ctx: LadderContext): Level[] {
  const out: Level[] = [0];
  if (ctx.defcon > 1 && !ctx.struck) out.push(1);
  if (ctx.warheadsLeft >= 1) {
    if (ctx.defcon <= 3 || ctx.struck) out.push(2, 3);
    if (ctx.defcon <= 2 || ctx.struck) {
      if (ctx.extendedTargets >= 1) out.push(4);
      out.push(5);
    }
  }
  return out;
}
