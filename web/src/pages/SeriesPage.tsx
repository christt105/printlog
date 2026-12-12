import { useState } from 'preact/hooks';
import { localToday } from '../../../shared/dates.ts';
import type { SeriesDetail } from '../../../shared/types/SeriesDetail.ts';
import { useApi } from '../api.ts';
import { AttemptColumn } from '../components/AttemptColumn.tsx';
import { Icon } from '../components/Icon.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { Section } from '../components/Section.tsx';
import { SeriesFormSheet } from '../components/SeriesFormSheet.tsx';
import { ICONS } from '../icons.ts';
import { navigate } from '../router.ts';

export function SeriesPage({ id }: { id: number }) {
  const { data: series, error, reload, mutate } = useApi<SeriesDetail>(`/api/series/${id}`);
  const [editing, setEditing] = useState(false);
  const currentYear = localToday().slice(0, 4);
  const edit = series && (
    <button type="button" class="icon-button" onClick={() => setEditing(true)} aria-label="Editar serie">
      <Icon d={ICONS.edit} size={22} />
    </button>
  );

  if (!series) {
    return (
      <>
        <PageHeader title="Serie" back="/series" />
        <LoadState error={error} onRetry={reload} rows={2} />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Serie" back="/series" actions={edit} />
      <h2 class="detail-title">{series.name}</h2>
      {series.goal.trim() && <Markdown text={series.goal} />}

      <div class="actions">
        <a class="button primary" href={`#/impresion/nueva?series=${series.id}`}>
          <Icon d={ICONS.plus} size={18} /> Añadir intento
        </a>
        <button type="button" onClick={() => setEditing(true)}>
          <Icon d={ICONS.edit} size={18} /> Editar
        </button>
      </div>

      <Section title="Intentos" count={series.prints.length}>
        {series.prints.length === 0 ? (
          <p class="muted">Esta serie aún no tiene impresiones.</p>
        ) : (
          <div class="attempts">
            {series.prints.map((p, i) => (
              <AttemptColumn key={p.id} print={p} index={i} currentYear={currentYear} />
            ))}
          </div>
        )}
      </Section>

      {series.conclusion.trim() && (
        <Section title="Conclusión">
          <div class="card">
            <Markdown text={series.conclusion} />
          </div>
        </Section>
      )}

      {editing && (
        <SeriesFormSheet
          series={series}
          onClose={() => setEditing(false)}
          onSaved={(saved) => {
            mutate(saved);
            setEditing(false);
          }}
          onDeleted={() => navigate('/series', true)}
        />
      )}
    </>
  );
}
