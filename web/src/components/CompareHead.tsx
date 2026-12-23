import { shortDate } from '../../../shared/dates.ts';
import type { SliceDetail } from '../../../shared/types/SliceDetail.ts';
import { sliceThumbUrl } from '../api.ts';
import { sliceName } from '../text.ts';
import { Thumb } from './Thumb.tsx';

/** Preview and name of one side of a comparison. */
export function CompareHead({ slice, side, today }: { slice: SliceDetail; side: 'A' | 'B'; today: string }) {
  return (
    <a class="compare-head" href={`#/laminado/${slice.id}`}>
      <Thumb sources={slice.hasThumbnail ? [sliceThumbUrl(slice.id, slice.thumbnailVersion)] : []} class="fill" />
      <span class="side">{side}</span>
      <span class="compare-name">{sliceName(slice.fileName)}</span>
      <span class="item-sub">{shortDate(slice.slicedAt, today.slice(0, 4))}</span>
    </a>
  );
}
