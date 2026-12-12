import type { PrintCalibration } from '../types/PrintCalibration.ts';
import { unitForParameter } from './calibrationParameters.ts';

const PARAMETER_PATTERNS: readonly [RegExp, string][] = [
  [/pressure[\s_-]*advance|(^|[\s_-])pa([\s_-]|$)/, 'Pressure advance'],
  [/retract|retracci/, 'Retracción'],
  [/temp/, 'Temperatura'],
  [/flow|flujo/, 'Flujo'],
  [/speed|velocidad/, 'Velocidad'],
];

const NUMBER = String.raw`\d+(?:[_.,]\d+)?`;
const RANGE = new RegExp(String.raw`(?<![\d.,])(${NUMBER})-(${NUMBER})(?!\d)`);

function toNumber(value: string): number {
  return Number(value.replace(/[_,]/, '.'));
}

/**
 * Guesses what a calibration slice tests from its file name, such as `temperature_tower_195-215` (Temperatura, 195 to 215 °C)
 * or `retraction_tower_PLA_2_5-3_5-0_1` (Retracción, 2.5 to 3.5 mm, where `_` between digits is a decimal point).
 * Returns `null` when the name mentions no known parameter.
 */
export function guessCalibration(fileName: string): PrintCalibration | null {
  const stem = fileName.replace(/\.[a-z0-9]+$/i, '').toLowerCase();
  const parameter = PARAMETER_PATTERNS.find(([pattern]) => pattern.test(stem))?.[1];
  if (!parameter) return null;
  const range = RANGE.exec(stem);
  return {
    parameter,
    from: range ? toNumber(range[1]!) : null,
    to: range ? toNumber(range[2]!) : null,
    chosen: null,
    unit: unitForParameter(parameter),
  };
}
