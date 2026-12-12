import { useState } from 'preact/hooks';
import type { ModelDetail } from '../../../shared/types/ModelDetail.ts';
import type { SliceSummary } from '../../../shared/types/SliceSummary.ts';
import type { TimelineItem } from '../../../shared/types/TimelineItem.ts';
import { useApi } from '../api.ts';
import { SearchBox } from './SearchBox.tsx';
import { Sheet } from './Sheet.tsx';
import { SliceOption } from './SliceOption.tsx';

interface Props {
  sliceId: number;
  modelId: number | null;
  modelName: string | null;
  onPick: (sliceId: number) => void;
  onClose: () => void;
}

function matches(slice: SliceSummary, q: string): boolean {
  const needle = q.toLowerCase();
  return slice.fileName.toLowerCase().includes(needle) || slice.objects.some((o) => o.toLowerCase().includes(needle));
}

/** Picks a second slice to compare with, listing the same model's slices first. */
export function SlicePickerSheet({ sliceId, modelId, modelName, onPick, onClose }: Props) {
  const [q, setQ] = useState('');
  const { data: model } = useApi<ModelDetail>(modelId !== null ? `/api/models/${modelId}` : null);
  const { data: recent, error } = useApi<TimelineItem[]>('/api/timeline?kind=slices&limit=200');

  const sameModel = (model?.slices ?? [])
    .filter((s) => s.id !== sliceId && (!q || matches(s, q)))
    .sort((a, b) => b.slicedAt.localeCompare(a.slicedAt));
  const sameIds = new Set(sameModel.map((s) => s.id));
  const others = (recent ?? [])
    .flatMap((item) => (item.slice ? [item.slice] : []))
    .filter((s) => s.id !== sliceId && !sameIds.has(s.id) && (!q || matches(s, q)));

  return (
    <Sheet title="Comparar con…" onClose={onClose}>
      <SearchBox value={q} onChange={setQ} placeholder="Buscar laminado" delay={0} />
      {sameModel.length > 0 && (
        <>
          <h3 class="pick-heading">Mismo modelo{modelName ? `: ${modelName}` : ''}</h3>
          <div class="pick-list">
            {sameModel.map((s) => (
              <SliceOption key={s.id} slice={s} onPick={onPick} />
            ))}
          </div>
        </>
      )}
      <h3 class="pick-heading">{sameModel.length > 0 ? 'Otros laminados' : 'Laminados'}</h3>
      {error && <p class="error">{error}</p>}
      <div class="pick-list">
        {others.map((s) => (
          <SliceOption key={s.id} slice={s} onPick={onPick} />
        ))}
      </div>
      {recent && others.length === 0 && <p class="empty">Ningún laminado coincide.</p>}
    </Sheet>
  );
}
