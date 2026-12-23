import { shortDate } from '../../../shared/dates.ts';
import type { SliceSummary } from '../../../shared/types/SliceSummary.ts';
import { sliceThumbUrl } from '../api.ts';
import { sliceFacts, sliceName } from '../text.ts';
import { Thumb } from './Thumb.tsx';

/** A slice as a grid tile: big preview first, so versions of a piece can be told apart at a glance. */
export function SliceTile({ slice, currentYear }: { slice: SliceSummary; currentYear: string }) {
  return (
    <a class="tile" href={`#/laminado/${slice.id}`}>
      <Thumb sources={slice.hasThumbnail ? [sliceThumbUrl(slice.id, slice.thumbnailVersion)] : []} class="fill" />
      <span class="tile-name">{sliceName(slice.fileName)}</span>
      <span class="tile-meta">{[shortDate(slice.slicedAt, currentYear), ...sliceFacts(slice).slice(0, 2)].join(' · ')}</span>
      {(slice.printCount > 0 || slice.missing) && (
        <span class="tile-meta">
          {slice.printCount > 0 && `Impreso ${slice.printCount === 1 ? '1 vez' : `${slice.printCount} veces`}`}
          {slice.missing && <span class="danger-text"> No encontrado</span>}
        </span>
      )}
    </a>
  );
}
