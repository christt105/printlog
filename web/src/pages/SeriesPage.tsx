import { localToday } from '../../../shared/dates.ts';
import type { SeriesDetail } from '../../../shared/types/SeriesDetail.ts';
import { useApi } from '../api.ts';
import { AttemptColumn } from '../components/AttemptColumn.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { Section } from '../components/Section.tsx';

export function SeriesPage({ id }: { id: number }) {
  const { data: series, error, reload } = useApi<SeriesDetail>(`/api/series/${id}`);
  const currentYear = localToday().slice(0, 4);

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
      <PageHeader title="Serie" back="/series" />
      <h2 class="detail-title">{series.name}</h2>
      {series.goal.trim() && <Markdown text={series.goal} />}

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
    </>
  );
}
