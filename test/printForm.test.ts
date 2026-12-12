import { describe, expect, it } from 'vitest';
import type { PrintDetail } from '../shared/types/PrintDetail.ts';
import { EMPTY_CALIBRATION, fieldOfApiError, stateFromPrint, toPrintInput } from '../web/src/forms/printForm.ts';
import type { PrintFormState } from '../web/src/forms/PrintFormState.ts';
import { numberInputValue, parseNumberInput } from '../web/src/forms/numberInput.ts';

const base: PrintFormState = {
  sliceId: 4,
  modelId: null,
  seriesId: null,
  spoolId: 2,
  startedAt: '2026-11-27T18:15:00',
  result: 'ok',
  defects: ['stringing'],
  rating: 4,
  grams: '',
  notes: '',
  conclusion: '',
  calibrationOn: false,
  calibration: EMPTY_CALIBRATION,
  photos: [],
};

describe('parseNumberInput', () => {
  it('accepts a comma or a dot and tells empty from invalid', () => {
    expect(parseNumberInput(' 12,5 ')).toBe(12.5);
    expect(parseNumberInput('3.25')).toBe(3.25);
    expect(parseNumberInput('')).toBeNull();
    expect(parseNumberInput('12 g')).toBeNaN();
    expect(numberInputValue(2.5)).toBe('2,5');
    expect(numberInputValue(null)).toBe('');
  });
});

describe('toPrintInput', () => {
  it('builds the API body, leaving grams to the slice estimate when empty', () => {
    expect(toPrintInput(base)).toEqual({
      input: {
        sliceId: 4,
        modelId: null,
        seriesId: null,
        spoolId: 2,
        startedAt: '2026-11-27T18:15:00',
        result: 'ok',
        defects: ['stringing'],
        rating: 4,
        gramsUsed: null,
        notes: '',
        conclusion: '',
        calibration: null,
      },
    });
  });

  it('parses grams and calibration values typed with commas', () => {
    const result = toPrintInput({
      ...base,
      grams: '7,5',
      calibrationOn: true,
      calibration: { parameter: ' Retracción ', from: '2,5', to: '3.5', chosen: '3', unit: 'mm' },
    });
    expect(result).toMatchObject({ input: { gramsUsed: 7.5, calibration: { parameter: 'Retracción', from: 2.5, to: 3.5, chosen: 3, unit: 'mm' } } });
  });

  it('drops an empty calibration and ignores it while switched off', () => {
    expect(toPrintInput({ ...base, calibrationOn: true })).toMatchObject({ input: { calibration: null } });
    expect(toPrintInput({ ...base, calibration: { ...EMPTY_CALIBRATION, parameter: 'Flujo' } })).toMatchObject({ input: { calibration: null } });
  });

  it('points errors at their fields', () => {
    expect(toPrintInput({ ...base, sliceId: null, grams: 'mucho', startedAt: '' })).toEqual({
      errors: { slice: 'Elige un laminado', grams: 'Pon un número de gramos, por ejemplo 12,5', startedAt: 'Pon la fecha y la hora' },
    });
    expect(toPrintInput({ ...base, calibrationOn: true, calibration: { ...EMPTY_CALIBRATION, from: '200' } })).toEqual({
      errors: { calibration: 'Falta el parámetro' },
    });
    expect(toPrintInput({ ...base, calibrationOn: true, calibration: { ...EMPTY_CALIBRATION, parameter: 'Flujo', chosen: 'x' } })).toEqual({
      errors: { calibration: 'Los valores tienen que ser números' },
    });
  });

  it('lets an old print without slice nor model be saved when the slice is not required', () => {
    expect(toPrintInput({ ...base, sliceId: null }, false)).toMatchObject({ input: { sliceId: null, modelId: null } });
  });

  it('keeps the model of a print without slice', () => {
    expect(toPrintInput({ ...base, sliceId: null, modelId: 9 })).toMatchObject({ input: { sliceId: null, modelId: 9 } });
  });
});

describe('stateFromPrint', () => {
  it('round-trips an existing print', () => {
    const print = {
      id: 1,
      sliceId: null,
      spoolId: null,
      startedAt: '2026-11-27T18:15:00',
      result: 'partial',
      defects: [],
      rating: null,
      gramsUsed: 3.5,
      notes: 'n',
      conclusion: 'c',
      calibration: { parameter: 'Temperatura', from: 195, to: 215, chosen: 205, unit: '°C' },
      photos: [{ assetId: 'a', takenAt: '2026-11-27T18:48:02', position: 0 }],
      model: { id: 3, name: 'Soporte', kind: 'model' },
      series: { id: 5, name: 'Torres' },
    } as unknown as PrintDetail;
    const state = stateFromPrint(print);
    expect(state).toMatchObject({ modelId: 3, seriesId: 5, grams: '3,5', calibrationOn: true, photos: [{ id: 'a', takenAt: '2026-11-27T18:48:02' }] });
    expect(toPrintInput(state)).toMatchObject({
      input: { sliceId: null, modelId: 3, gramsUsed: 3.5, calibration: { parameter: 'Temperatura', from: 195, to: 215, chosen: 205, unit: '°C' } },
    });
  });
});

describe('stateFromPrint on a calibration slice', () => {
  it('opens the calibration block with a guess from the file name', () => {
    const print = {
      sliceId: 20,
      spoolId: null,
      startedAt: '2026-11-22T10:00:00',
      result: null,
      defects: [],
      rating: null,
      gramsUsed: null,
      notes: '',
      conclusion: '',
      calibration: null,
      photos: [],
      model: null,
      series: null,
      slice: { fileName: 'temperature_tower_195-215.gcode', isCalibration: true },
    } as unknown as PrintDetail;
    expect(stateFromPrint(print)).toMatchObject({
      calibrationOn: true,
      calibration: { parameter: 'Temperatura', from: '195', to: '215', chosen: '', unit: '°C' },
    });
  });
});

describe('fieldOfApiError', () => {
  it('maps server messages to fields', () => {
    expect(fieldOfApiError('Gramos inválidos')).toBe('grams');
    expect(fieldOfApiError('Fecha de inicio inválida')).toBe('startedAt');
    expect(fieldOfApiError('Serie inválida')).toBe('series');
    expect(fieldOfApiError('Sin conexión con el servidor')).toBe('form');
  });
});
