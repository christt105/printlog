import type { SliceSummary } from '../../../shared/types/SliceSummary.ts';
import { sliceThumbUrl } from '../api.ts';
import { sliceFacts, sliceName } from '../text.ts';
import { Thumb } from './Thumb.tsx';

interface Props {
  slice: Pick<SliceSummary, 'id' | 'fileName' | 'hasThumbnail' | 'thumbnailVersion' | 'estimatedSeconds' | 'totalGrams' | 'layerHeight' | 'nozzleTemp'> | null;
  modelName: string | null;
  onChange: () => void;
}

/** What is being printed, with a button to pick another slice. */
export function FormSliceHeader({ slice, modelName, onChange }: Props) {
  return (
    <div class="card item form-slice">
      <Thumb sources={slice?.hasThumbnail ? [sliceThumbUrl(slice.id, slice.thumbnailVersion)] : []} />
      <div class="item-body">
        <div class="item-title">{slice ? sliceName(slice.fileName) : (modelName ?? 'Sin laminado')}</div>
        {slice && modelName && <div class="item-sub">{modelName}</div>}
        {slice && <div class="item-sub">{sliceFacts(slice).join(' · ')}</div>}
      </div>
      <button type="button" class="small" onClick={onChange}>
        Cambiar
      </button>
    </div>
  );
}
