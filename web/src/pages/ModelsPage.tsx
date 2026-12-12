import { useState } from 'preact/hooks';
import { localToday } from '../../../shared/dates.ts';
import type { ModelSummary } from '../../../shared/types/ModelSummary.ts';
import { useApi } from '../api.ts';
import { byActivity } from '../modelOrder.ts';
import { LoadState } from '../components/LoadState.tsx';
import { ModelCard } from '../components/ModelCard.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { SearchBox } from '../components/SearchBox.tsx';

let savedQuery = '';

export function ModelsPage() {
  const [q, setQ] = useState(savedQuery);
  const { data: models, error, reload } = useApi<ModelSummary[]>(`/api/models?q=${encodeURIComponent(q)}`);
  const currentYear = localToday().slice(0, 4);
  const search = (value: string) => {
    savedQuery = value.trim();
    setQ(savedQuery);
  };

  return (
    <>
      <PageHeader title="Modelos" />
      <div class="filters">
        <SearchBox value={q} onChange={search} placeholder="Buscar modelo" />
      </div>
      {!models ? (
        <LoadState error={error} onRetry={reload} rows={6} />
      ) : models.length === 0 ? (
        <p class="empty">{q ? `Ningún modelo coincide con «${q}».` : 'No hay modelos. Aparecen al guardar archivos en la biblioteca.'}</p>
      ) : (
        <>
          <p class="list-count">{models.length === 1 ? '1 modelo' : `${models.length} modelos`}</p>
          <div class="stack">
            {[...models].sort(byActivity).map((m) => (
              <ModelCard key={m.id} model={m} currentYear={currentYear} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
