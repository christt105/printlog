import { timeOf } from '../../../shared/dates.ts';
import { formatGrams } from '../../../shared/format.ts';
import type { PrintSummary } from '../../../shared/types/PrintSummary.ts';
import { photoUrl, sliceThumbUrl } from '../api.ts';
import { sliceName } from '../text.ts';
import { Badge } from './Badge.tsx';
import { DefectChips } from './DefectChips.tsx';
import { Rating } from './Rating.tsx';
import { ResultBadge } from './ResultBadge.tsx';
import { Thumb } from './Thumb.tsx';

/** Image sources for a print: its first photo, then its slice preview. */
export function printImageSources(print: PrintSummary, size: 'thumbnail' | 'preview' = 'thumbnail'): string[] {
  const sources: string[] = [];
  if (print.coverAssetId) sources.push(photoUrl(print.coverAssetId, size));
  if (print.slice?.hasThumbnail) sources.push(sliceThumbUrl(print.slice.id, print.slice.thumbnailVersion));
  return sources;
}

/** A print in a list: photo, what was printed, result, defects and rating. */
export function PrintCard({ print, showTime = false }: { print: PrintSummary; showTime?: boolean }) {
  const title = print.model?.name ?? (print.slice ? sliceName(print.slice.fileName) : `Impresión ${print.id}`);
  const grams = print.gramsUsed ?? print.slice?.totalGrams ?? null;
  return (
    <a class="card item" href={`#/impresion/${print.id}`}>
      <Thumb sources={printImageSources(print)} cover={print.coverAssetId !== null} />
      <div class="item-body">
        <div class="item-title">{title}</div>
        {print.slice && print.model && <div class="item-sub">{sliceName(print.slice.fileName)}</div>}
        <div class="badges">
          {showTime && <span class="time">{timeOf(print.startedAt)}</span>}
          <ResultBadge result={print.result} />
          {print.rating !== null && <Rating value={print.rating} />}
          {grams !== null && <span class="time">{formatGrams(grams)}</span>}
          {print.code && <Badge>{print.code}</Badge>}
        </div>
        <DefectChips defects={print.defects} max={3} />
      </div>
    </a>
  );
}
