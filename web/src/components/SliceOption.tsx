import { shortDate } from '../../../shared/dates.ts';
import type { SliceSummary } from '../../../shared/types/SliceSummary.ts';
import { sliceThumbUrl } from '../api.ts';
import { sliceFacts, sliceName } from '../text.ts';
import { Thumb } from './Thumb.tsx';

/** A slice as a choice in a picker sheet. */
export function SliceOption({ slice, onPick }: { slice: SliceSummary; onPick: (id: number) => void }) {
  return (
    <button type="button" class="pick" onClick={() => onPick(slice.id)}>
      <Thumb sources={slice.hasThumbnail ? [sliceThumbUrl(slice.id, slice.thumbnailVersion)] : []} />
      <span class="item-body">
        <span class="item-title">{sliceName(slice.fileName)}</span>
        <span class="item-sub">{[shortDate(slice.slicedAt), ...sliceFacts(slice)].join(' · ')}</span>
      </span>
    </button>
  );
}
