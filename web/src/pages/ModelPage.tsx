import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { localToday } from '../../../shared/dates.ts';
import type { ModelDetail } from '../../../shared/types/ModelDetail.ts';
import { setModelArchived, sliceThumbUrl, useApi } from '../api.ts';
import { Badge } from '../components/Badge.tsx';
import { Icon } from '../components/Icon.tsx';
import { FileRow } from '../components/FileRow.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { PathText } from '../components/PathText.tsx';
import { PrintCard } from '../components/PrintCard.tsx';
import { Section } from '../components/Section.tsx';
import { SliceTile } from '../components/SliceTile.tsx';
import { Thumb } from '../components/Thumb.tsx';
import { ICONS } from '../icons.ts';

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function isWebUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

export function ModelPage({ id }: { id: number }) {
  const { data: model, error, reload, mutate } = useApi<ModelDetail>(`/api/models/${id}`);
  const [archiving, setArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const currentYear = localToday().slice(0, 4);

  if (!model) {
    return (
      <>
        <PageHeader title="Modelo" back="/modelos" />
        <LoadState error={error} onRetry={reload} rows={2} />
      </>
    );
  }

  const toggleArchived = () => {
    setArchiving(true);
    setArchiveError(null);
    setModelArchived(model.id, !model.archived).then(
      (detail) => {
        mutate(detail);
        setArchiving(false);
      },
      (err: Error) => {
        setArchiving(false);
        setArchiveError(err.message);
      },
    );
  };

  const slices = [...model.slices].sort((a, b) => b.slicedAt.localeCompare(a.slicedAt) || b.id - a.id);
  const info: [string, ComponentChildren][] = [];
  if (model.sourceUrl) {
    info.push([
      'Origen',
      isWebUrl(model.sourceUrl) ? (
        <a href={model.sourceUrl} target="_blank" rel="noreferrer">
          {hostOf(model.sourceUrl)}
        </a>
      ) : (
        model.sourceUrl
      ),
    ]);
  }
  if (model.author) info.push(['Autor', model.author]);
  if (model.license) info.push(['Licencia', model.license]);
  if (model.folder) info.push(['Carpeta', <PathText path={model.folder} />]);

  return (
    <>
      <PageHeader
        title="Modelo"
        back="/modelos"
        actions={
          <a class="button small" href={`#/modelo/${id}/editar`}>
            <Icon d={ICONS.edit} size={18} />
            Editar
          </a>
        }
      />

      {model.thumbnailSliceId !== null && (
        <div class="hero short">
          <Thumb sources={[sliceThumbUrl(model.thumbnailSliceId, model.thumbnailVersion)]} class="fill" alt={model.name} />
        </div>
      )}

      <h2 class="detail-title">{model.name}</h2>
      <div class="badges">
        {model.archived && <Badge>Archivado</Badge>}
        {model.kind === 'calibration' && <Badge tone="accent">Calibración</Badge>}
        {model.status && <Badge>{model.status}</Badge>}
        {model.missing && <Badge tone="danger">Archivos no encontrados</Badge>}
        {model.tags.map((t) => (
          <span key={t} class="tag">
            {t}
          </span>
        ))}
      </div>

      <div class="discard">
        <button class="small" onClick={toggleArchived} disabled={archiving}>
          {model.archived ? 'Recuperar' : 'Archivar'}
        </button>
        <p class="muted">{model.archived ? 'Archivado: está al final de Modelos.' : 'No lo vas a imprimir: se va al final de Modelos.'}</p>
        {archiveError && <p class="error">{archiveError}</p>}
      </div>

      {info.length > 0 && (
        <dl class="info card">
          {info.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {model.notes.trim() && (
        <Section title="Notas">
          <div class="card">
            <Markdown text={model.notes} />
          </div>
        </Section>
      )}

      <Section title="Laminados" count={slices.length}>
        {slices.length === 0 ? (
          <p class="muted">Ningún laminado enlazado a este modelo.</p>
        ) : (
          <div class="tiles">
            {slices.map((s) => (
              <SliceTile key={s.id} slice={s} currentYear={currentYear} />
            ))}
          </div>
        )}
      </Section>

      <Section title="Impresiones" count={model.prints.length}>
        {model.prints.length === 0 ? (
          <p class="muted">Aún no se ha impreso.</p>
        ) : (
          <div class="stack">
            {model.prints.map((p) => (
              <PrintCard key={p.id} print={p} />
            ))}
          </div>
        )}
      </Section>

      <Section title="Archivos" count={model.files.length}>
        {model.files.length === 0 ? (
          <p class="muted">Sin archivos en la biblioteca.</p>
        ) : (
          <div class="card list">
            {model.files.map((f) => (
              <FileRow key={f.id} file={f} modelId={model.id} />
            ))}
          </div>
        )}
      </Section>
    </>
  );
}
