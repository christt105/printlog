import { useState } from 'preact/hooks';
import { localToday } from '../../../shared/dates.ts';
import type { SeriesSummary } from '../../../shared/types/SeriesSummary.ts';
import { useApi } from '../api.ts';
import { Icon } from '../components/Icon.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { SeriesCard } from '../components/SeriesCard.tsx';
import { SeriesFormSheet } from '../components/SeriesFormSheet.tsx';
import { ICONS } from '../icons.ts';
import { navigate } from '../router.ts';

export function SeriesListPage() {
  const { data: series, error, reload } = useApi<SeriesSummary[]>('/api/series');
  const [creating, setCreating] = useState(false);
  const currentYear = localToday().slice(0, 4);
  const add = (
    <button type="button" class="small primary" onClick={() => setCreating(true)}>
      <Icon d={ICONS.plus} size={18} /> Nueva serie
    </button>
  );
  return (
    <>
      <PageHeader title="Series" actions={add} />
      {!series ? (
        <LoadState error={error} onRetry={reload} rows={3} />
      ) : series.length === 0 ? (
        <div class="empty soon">
          <Icon d={ICONS.series} size={40} />
          <p class="soon-title">Todavía no hay series</p>
          <p>
            Una serie junta varios intentos de la misma pieza o calibración, por ejemplo las cinco versiones de un soporte hasta dar con la
            buena. Aquí se ven lado a lado, con la foto, el resultado y los ajustes de cada intento.
          </p>
        </div>
      ) : (
        <div class="stack">
          {series.map((s) => (
            <SeriesCard key={s.id} series={s} currentYear={currentYear} />
          ))}
        </div>
      )}
      {creating && (
        <SeriesFormSheet
          series={null}
          onClose={() => setCreating(false)}
          onSaved={(saved) => {
            setCreating(false);
            navigate(`/serie/${saved.id}`);
          }}
        />
      )}
    </>
  );
}
