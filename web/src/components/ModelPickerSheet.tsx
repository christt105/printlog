import { useState } from 'preact/hooks';
import type { ModelSummary } from '../../../shared/types/ModelSummary.ts';
import { sliceThumbUrl, useApi } from '../api.ts';
import { ICONS } from '../icons.ts';
import { byActivity } from '../modelOrder.ts';
import { count } from '../text.ts';
import { Icon } from './Icon.tsx';
import { SearchBox } from './SearchBox.tsx';
import { Sheet } from './Sheet.tsx';
import { Thumb } from './Thumb.tsx';

interface Props {
  currentModelId: number | null;
  /** True when the current link was chosen by hand, so "Automático" is a real change. */
  manual: boolean;
  onPick: (modelId: number | null) => void;
  onClose: () => void;
  busy: boolean;
  error: string | null;
}

/** Lets the user pick the model of a slice, or hand it back to automatic linking. */
export function ModelPickerSheet({ currentModelId, manual, onPick, onClose, busy, error }: Props) {
  const [q, setQ] = useState('');
  const { data: models, error: loadError } = useApi<ModelSummary[]>(`/api/models?q=${encodeURIComponent(q)}`);
  return (
    <Sheet title="Cambiar modelo" onClose={onClose}>
      <SearchBox value={q} onChange={setQ} placeholder="Buscar modelo" />
      {error && <p class="error">{error}</p>}
      <div class="pick-list" aria-busy={busy}>
        {!q && (
          <button class="pick" disabled={busy || !manual} onClick={() => onPick(null)}>
            <span class="thumb">
              <Icon d={ICONS.link} size={22} />
            </span>
            <span class="item-body">
              <span class="item-title">Automático</span>
              <span class="item-sub">{manual ? 'Que printlog elija por los nombres' : 'Ya se elige automáticamente'}</span>
            </span>
          </button>
        )}
        {loadError && <p class="error">{loadError}</p>}
        {models
          ?.slice()
          .sort((a, b) => Number(b.id === currentModelId) - Number(a.id === currentModelId) || byActivity(a, b))
          .map((m) => (
            <button key={m.id} class="pick" aria-pressed={m.id === currentModelId} disabled={busy} onClick={() => onPick(m.id)}>
              <Thumb sources={m.thumbnailSliceId !== null ? [sliceThumbUrl(m.thumbnailSliceId, m.thumbnailVersion)] : []} placeholder={ICONS.cube} />
              <span class="item-body">
                <span class="item-title">{m.name}</span>
                <span class="item-sub">
                  {m.archived && 'Archivado · '}
                  {count(m.sliceCount, 'laminado', 'laminados')} · {count(m.fileCount, 'archivo', 'archivos')}
                </span>
              </span>
              {m.id === currentModelId && <Icon d={ICONS.check} size={20} />}
            </button>
          ))}
        {models?.length === 0 && <p class="empty">Ningún modelo coincide.</p>}
      </div>
    </Sheet>
  );
}
