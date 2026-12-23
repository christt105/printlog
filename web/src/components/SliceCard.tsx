import { timeOf } from '../../../shared/dates.ts';
import type { ModelRef } from '../../../shared/types/ModelRef.ts';
import type { SliceSummary } from '../../../shared/types/SliceSummary.ts';
import { sliceThumbUrl } from '../api.ts';
import { sliceFacts, sliceName } from '../text.ts';
import { Badge } from './Badge.tsx';
import { Thumb } from './Thumb.tsx';

interface Props {
  slice: SliceSummary;
  model?: ModelRef | null;
  /** Shows the time of day (timeline) instead of nothing. */
  showTime?: boolean;
}

/** A slice in a list: preview, name, model and the parameters that tell it apart. */
export function SliceCard({ slice, model, showTime = false }: Props) {
  const facts = sliceFacts(slice);
  return (
    <a class="card item" href={`#/laminado/${slice.id}`}>
      <Thumb sources={slice.hasThumbnail ? [sliceThumbUrl(slice.id, slice.thumbnailVersion)] : []} />
      <div class="item-body">
        <div class="item-title">{sliceName(slice.fileName)}</div>
        {model && <div class="item-sub">{model.name}</div>}
        {facts.length > 0 && (
          <div class="facts">
            {facts.map((f) => (
              <span key={f}>{f}</span>
            ))}
          </div>
        )}
        <div class="badges">
          {showTime && <span class="time">{timeOf(slice.slicedAt)}</span>}
          {slice.discarded ? <Badge>Descartado</Badge> : slice.archived ? <Badge>Archivo</Badge> : slice.printCount === 0 && <Badge>Sin imprimir</Badge>}
          {slice.isCalibration && <Badge tone="accent">Calibración</Badge>}
          {slice.missing && <Badge tone="danger">No encontrado</Badge>}
        </div>
      </div>
    </a>
  );
}
