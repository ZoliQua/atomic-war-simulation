import type { Crisis } from '../types';
import { falseAlarmCrisis } from './false-alarm';
import { indiaPakistanCrisis } from './india-pakistan';
import { natoRussiaCrisis } from './nato-russia';
import { taiwanStraitCrisis } from './taiwan-strait';

export const CRISES: Crisis[] = [falseAlarmCrisis, indiaPakistanCrisis, taiwanStraitCrisis, natoRussiaCrisis];

export function getCrisis(id: string): Crisis | undefined {
  return CRISES.find((c) => c.id === id);
}
