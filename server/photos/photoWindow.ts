import type { ImmichAsset } from '../immich/ImmichAsset.ts';
import { addSecondsNaive, naiveToMs } from './naiveLocal.ts';

const BEFORE_SECONDS = 30 * 60;
const DEFAULT_PRINT_SECONDS = 2 * 3600;
const AFTER_SECONDS = 3 * 3600;
const ALTERNATIVES = 2;

export interface PhotoWindow {
  from: string;
  to: string;
}

export interface SliceTime {
  id: number;
  slicedAt: string | null;
}

/** Local time range in which photos of a print are expected: 30 minutes before the start to 3 hours after the estimated end. */
export function printPhotoWindow(startedAt: string, estimatedSeconds: number | null): PhotoWindow {
  return {
    from: addSecondsNaive(startedAt, -BEFORE_SECONDS),
    to: addSecondsNaive(startedAt, (estimatedSeconds ?? DEFAULT_PRINT_SECONDS) + AFTER_SECONDS),
  };
}

/** The most recent slice sliced at or before the photo, then up to two earlier ones, newest first. */
export function suggestSliceForPhoto(takenAt: string, slices: SliceTime[]): SliceTime[] {
  const taken = naiveToMs(takenAt);
  return slices
    .filter((s): s is SliceTime & { slicedAt: string } => s.slicedAt !== null && naiveToMs(s.slicedAt) <= taken)
    .sort((a, b) => naiveToMs(b.slicedAt) - naiveToMs(a.slicedAt))
    .slice(0, 1 + ALTERNATIVES);
}

/** Assets inside the window (inclusive) that are not excluded, oldest first. */
export function rankPhotosForWindow(assets: ImmichAsset[], window: PhotoWindow, excludeIds: Iterable<string>): ImmichAsset[] {
  const excluded = new Set(excludeIds);
  const from = naiveToMs(window.from);
  const to = naiveToMs(window.to);
  return assets
    .filter((a) => !excluded.has(a.id))
    .filter((a) => {
      const t = naiveToMs(a.takenAt);
      return t >= from && t <= to;
    })
    .sort((a, b) => naiveToMs(a.takenAt) - naiveToMs(b.takenAt));
}
