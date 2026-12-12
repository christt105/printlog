import { lastSpoolId } from '../lastSpool.ts';
import { localNow } from '../localTime.ts';
import { EMPTY_CALIBRATION } from './printForm.ts';
import type { PrintFormState } from './PrintFormState.ts';

const ASSET_ID = /^[0-9a-f-]{36}$/i;
const LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;

function positiveId(value: string | null): number | null {
  return value && /^\d+$/.test(value) && Number(value) > 0 ? Number(value) : null;
}

/** Form state of a new print from the route query: `slice`, `series`, `photo` and `startedAt`. */
export function newPrintState(query: string): PrintFormState {
  const params = new URLSearchParams(query);
  const photo = params.get('photo');
  const startedAt = params.get('startedAt');
  return {
    sliceId: positiveId(params.get('slice')),
    modelId: null,
    seriesId: positiveId(params.get('series')),
    spoolId: lastSpoolId(),
    startedAt: startedAt && LOCAL.test(startedAt) ? (startedAt.length === 16 ? `${startedAt}:00` : startedAt) : localNow(),
    result: 'ok',
    defects: [],
    rating: null,
    grams: '',
    notes: '',
    conclusion: '',
    calibrationOn: false,
    calibration: EMPTY_CALIBRATION,
    photos: photo && ASSET_ID.test(photo) ? [{ id: photo, takenAt: null }] : [],
  };
}
