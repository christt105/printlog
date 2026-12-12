import { describe, expect, it } from 'vitest';
import { unitForParameter } from '../shared/calibration/calibrationParameters.ts';
import { guessCalibration } from '../shared/calibration/guessCalibration.ts';

const guess = (parameter: string, from: number | null, to: number | null, unit: string | null) => ({ parameter, from, to, chosen: null, unit });

describe('guessCalibration', () => {
  it('reads a temperature tower range', () => {
    expect(guessCalibration('temperature_tower_195-215.gcode')).toEqual(guess('Temperatura', 195, 215, '°C'));
  });

  it('reads underscores between digits as decimal points and ignores the step', () => {
    expect(guessCalibration('retraction_tower_PLA_2_5-3_5-0_1.gcode')).toEqual(guess('Retracción', 2.5, 3.5, 'mm'));
    expect(guessCalibration('retraction_tower_PLA_2_5-3_5-0_1-200.gcode')).toEqual(guess('Retracción', 2.5, 3.5, 'mm'));
  });

  it('keeps the parameter when the name has no range', () => {
    expect(guessCalibration('retraction_tower_PLA_20m56s.gcode')).toEqual(guess('Retracción', null, null, 'mm'));
    expect(guessCalibration('flowrate_0_PLA_1h18m.gcode')).toEqual(guess('Flujo', null, null, '%'));
    expect(guessCalibration('Prueba_temperatura_Elegoo.gcode')).toEqual(guess('Temperatura', null, null, '°C'));
  });

  it('recognises pressure advance and speed', () => {
    expect(guessCalibration('pressure_advance_0.02-0.08.gcode')).toEqual(guess('Pressure advance', 0.02, 0.08, null));
    expect(guessCalibration('PA_tower_PLA.gcode')?.parameter).toBe('Pressure advance');
    expect(guessCalibration('speed_test_100-200.gcode')).toEqual(guess('Velocidad', 100, 200, 'mm/s'));
  });

  it('returns null for names without a known parameter', () => {
    expect(guessCalibration('CuboDeCalibracion.gcode')).toBeNull();
    expect(guessCalibration('MercusysSoporte.gcode')).toBeNull();
    expect(guessCalibration('soporte_pared_2-3.gcode')).toBeNull();
  });
});

describe('unitForParameter', () => {
  it('matches known parameters ignoring case and spaces', () => {
    expect(unitForParameter(' temperatura ')).toBe('°C');
    expect(unitForParameter('Pressure advance')).toBeNull();
    expect(unitForParameter('Otra cosa')).toBeNull();
  });
});
