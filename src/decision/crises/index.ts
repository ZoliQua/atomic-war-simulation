import type { Crisis } from '../types';
import { falseAlarmCrisis } from './false-alarm';
import { indiaPakistanCrisis } from './india-pakistan';

export const CRISES: Crisis[] = [falseAlarmCrisis, indiaPakistanCrisis];

export function getCrisis(id: string): Crisis | undefined {
  return CRISES.find((c) => c.id === id);
}
