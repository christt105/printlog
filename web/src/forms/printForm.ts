import { guessCalibration } from '../../../shared/calibration/guessCalibration.ts';
import type { PrintCalibration } from '../../../shared/types/PrintCalibration.ts';
import type { PrintDetail } from '../../../shared/types/PrintDetail.ts';
import type { PrintInput } from '../../../shared/types/PrintInput.ts';
import type { CalibrationDraft } from './CalibrationDraft.ts';
import { numberInputValue, parseNumberInput } from './numberInput.ts';
import type { PrintFormField } from './PrintFormField.ts';
import type { PrintFormState } from './PrintFormState.ts';

export const EMPTY_CALIBRATION: CalibrationDraft = { parameter: '', from: '', to: '', chosen: '', unit: '' };

export function calibrationDraft(calibration: PrintCalibration | null): CalibrationDraft {
  if (!calibration) return EMPTY_CALIBRATION;
  return {
    parameter: calibration.parameter,
    from: numberInputValue(calibration.from),
    to: numberInputValue(calibration.to),
    chosen: numberInputValue(calibration.chosen),
    unit: calibration.unit ?? '',
  };
}

/** Form state of an existing print; a calibration slice without calibration data gets a guess from its file name. */
export function stateFromPrint(print: PrintDetail): PrintFormState {
  const guess = print.calibration === null && print.slice?.isCalibration ? guessCalibration(print.slice.fileName) : null;
  return {
    sliceId: print.sliceId,
    modelId: print.sliceId === null ? (print.model?.id ?? null) : null,
    seriesId: print.series?.id ?? null,
    spoolId: print.spoolId,
    startedAt: print.startedAt,
    result: print.result,
    defects: print.defects,
    rating: print.rating,
    grams: numberInputValue(print.gramsUsed),
    notes: print.notes,
    conclusion: print.conclusion,
    calibrationOn: print.calibration !== null || print.slice?.isCalibration === true,
    calibration: calibrationDraft(print.calibration ?? guess),
    photos: print.photos.map((p) => ({ id: p.assetId, takenAt: p.takenAt })),
  };
}

/** Turns the form into the API body, or says which fields are wrong; `requireSlice` is off for old prints saved without one. */
export function toPrintInput(
  state: PrintFormState,
  requireSlice = true,
): { input: PrintInput } | { errors: Partial<Record<PrintFormField, string>> } {
  const errors: Partial<Record<PrintFormField, string>> = {};
  if (requireSlice && state.sliceId === null && state.modelId === null) errors.slice = 'Elige un laminado';
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(state.startedAt)) errors.startedAt = 'Pon la fecha y la hora';
  const grams = parseNumberInput(state.grams);
  if (grams !== null && (Number.isNaN(grams) || grams < 0)) errors.grams = 'Pon un número de gramos, por ejemplo 12,5';

  let calibration: PrintCalibration | null = null;
  if (state.calibrationOn) {
    const c = state.calibration;
    const from = parseNumberInput(c.from);
    const to = parseNumberInput(c.to);
    const chosen = parseNumberInput(c.chosen);
    const filled = [c.from, c.to, c.chosen, c.unit].some((v) => v.trim() !== '');
    if ([from, to, chosen].some((n) => n !== null && Number.isNaN(n))) errors.calibration = 'Los valores tienen que ser números';
    else if (!c.parameter.trim() && filled) errors.calibration = 'Falta el parámetro';
    else if (c.parameter.trim()) calibration = { parameter: c.parameter.trim(), from, to, chosen, unit: c.unit.trim() || null };
  }

  if (Object.keys(errors).length > 0) return { errors };
  return {
    input: {
      sliceId: state.sliceId,
      modelId: state.sliceId === null ? state.modelId : null,
      seriesId: state.seriesId,
      spoolId: state.spoolId,
      startedAt: state.startedAt.length === 16 ? `${state.startedAt}:00` : state.startedAt,
      result: state.result,
      defects: state.defects,
      rating: state.rating,
      gramsUsed: grams,
      notes: state.notes,
      conclusion: state.conclusion,
      calibration,
    },
  };
}

const API_ERROR_FIELDS: [RegExp, PrintFormField][] = [
  [/laminado|modelo/i, 'slice'],
  [/fecha/i, 'startedAt'],
  [/resultado/i, 'result'],
  [/defecto/i, 'defects'],
  [/valoraci/i, 'rating'],
  [/bobina/i, 'spool'],
  [/gramo/i, 'grams'],
  [/serie/i, 'series'],
  [/calibraci/i, 'calibration'],
  [/nota/i, 'notes'],
];

/** Field an API validation message refers to, so it can be shown next to it. */
export function fieldOfApiError(message: string): PrintFormField {
  return API_ERROR_FIELDS.find(([pattern]) => pattern.test(message))?.[1] ?? 'form';
}
