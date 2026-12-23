import { useCallback, useState } from 'preact/hooks';
import { dateTimeLabel, localToday } from '../../../shared/dates.ts';
import { formatCost, formatGrams, formatLength } from '../../../shared/format.ts';
import type { SliceDetail } from '../../../shared/types/SliceDetail.ts';
import { fileBrowserUrl, setSliceDiscarded, setSliceModel, sliceThumbUrl, useApi, useConfig } from '../api.ts';
import { Badge } from '../components/Badge.tsx';
import { ConfigList } from '../components/ConfigList.tsx';
import { Icon } from '../components/Icon.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { ModelPickerSheet } from '../components/ModelPickerSheet.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { PathText } from '../components/PathText.tsx';
import { PrintCard } from '../components/PrintCard.tsx';
import { Section } from '../components/Section.tsx';
import { SliceDataGrid } from '../components/SliceDataGrid.tsx';
import { SlicePickerSheet } from '../components/SlicePickerSheet.tsx';
import { Stat } from '../components/Stat.tsx';
import { Swatch } from '../components/Swatch.tsx';
import { Thumb } from '../components/Thumb.tsx';
import { ICONS } from '../icons.ts';
import { navigate } from '../router.ts';
import { count, linkReasonText } from '../text.ts';

export function SlicePage({ id }: { id: number }) {
  const { data: slice, error, reload, mutate } = useApi<SliceDetail>(`/api/slices/${id}`);
  const config = useConfig();
  const [sheet, setSheet] = useState<'model' | 'compare' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [linking, setLinking] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const closeSheet = useCallback(() => setSheet(null), []);
  const today = localToday();

  if (!slice) {
    return (
      <>
        <PageHeader title="Laminado" back="/" />
        <LoadState error={error} onRetry={reload} rows={2} />
      </>
    );
  }

  const pickModel = (modelId: number | null) => {
    setLinking(true);
    setLinkError(null);
    setSliceModel(slice.id, modelId).then(
      (detail) => {
        mutate(detail);
        setLinking(false);
        setSheet(null);
      },
      (err: Error) => {
        setLinking(false);
        setLinkError(err.message);
      },
    );
  };

  const toggleDiscarded = () => {
    setDiscarding(true);
    setLinkError(null);
    setSliceDiscarded(slice.id, !slice.discarded).then(
      (detail) => {
        mutate(detail);
        setDiscarding(false);
      },
      (err: Error) => {
        setDiscarding(false);
        setLinkError(err.message);
      },
    );
  };

  const aspect = slice.thumbnailWidth && slice.thumbnailHeight ? `${slice.thumbnailWidth} / ${slice.thumbnailHeight}` : '1 / 1';
  const slicer = [slice.slicer, slice.slicerVersion].filter(Boolean).join(' ');
  const folder = slice.path.includes('/') ? slice.path.slice(0, slice.path.lastIndexOf('/')) : '';
  const settingsCount = Object.keys(slice.config).length;

  return (
    <>
      <PageHeader title="Laminado" back="/" />

      <div class="hero" style={{ aspectRatio: aspect }}>
        <Thumb sources={slice.hasThumbnail ? [sliceThumbUrl(slice.id, slice.thumbnailVersion)] : []} class="fill" alt={slice.fileName} />
      </div>
      {slice.thumbnailGenerated && <p class="muted hero-note">Vista dibujada a partir de las trayectorias, no es la miniatura del archivo.</p>}

      <h2 class="detail-title">{slice.fileName}</h2>
      <p class="detail-meta">
        {dateTimeLabel(slice.slicedAt, today)}
        {slice.slicedAtSource === 'mtime' && ' (fecha del archivo)'}
        {slicer && ` · ${slicer}`}
      </p>
      <p class="path">
        <Icon d={ICONS.folder} size={16} />
        {folder ? <PathText path={folder} /> : <span>Raíz de la biblioteca</span>}
      </p>
      <div class="badges">
        {slice.discarded ? <Badge>Descartado</Badge> : slice.archived ? <Badge>Archivo</Badge> : slice.prints.length === 0 && <Badge>Sin imprimir</Badge>}
        {slice.isCalibration && <Badge tone="accent">Calibración</Badge>}
        {slice.missingSince && <Badge tone="danger">No encontrado desde {dateTimeLabel(slice.missingSince, today)}</Badge>}
      </div>
      {slice.archived && <p class="muted">Está en una carpeta de archivo.</p>}

      <div class="actions">
        <a class="button primary wide" href={`#/impresion/nueva?slice=${slice.id}`}>
          <Icon d={ICONS.plus} size={20} /> Registrar impresión
        </a>
        <a class="button" href={`#/laminado/${slice.id}/3d`}>
          <Icon d={ICONS.layers} size={18} /> Ver trayectorias
        </a>
        <button onClick={() => setSheet('compare')}>
          <Icon d={ICONS.compare} size={18} /> Comparar con…
        </button>
        {config?.fileBrowserBaseUrl && (
          <a class="button wide" href={fileBrowserUrl(config.fileBrowserBaseUrl, slice.path)} target="_blank" rel="noreferrer">
            <Icon d={ICONS.external} size={18} /> Abrir en FileBrowser
          </a>
        )}
      </div>

      <div class="discard">
        <button class="small" onClick={toggleDiscarded} disabled={discarding}>
          {slice.discarded ? 'Recuperar' : 'Descartar'}
        </button>
        <p class="muted">
          {slice.discarded
            ? 'Descartado: no sale en Sin imprimir ni avisa.'
            : 'No lo vas a imprimir: sale de Sin imprimir y no avisa.'}
        </p>
        {linkError && <p class="error">{linkError}</p>}
      </div>

      <Section title="Datos">
        <SliceDataGrid slice={slice} />
      </Section>

      {slice.filaments.length > 0 && (
        <Section title="Filamento">
          <div class="card list">
            {slice.filaments.map((f) => (
              <div key={f.index} class="filament">
                <Swatch color={f.color} />
                <div>
                  <div class="filament-name">{[f.type, f.vendor].filter(Boolean).join(' · ') || `Filamento ${f.index}`}</div>
                  <div class="facts">
                    {f.grams !== null && <span>{formatGrams(f.grams)}</span>}
                    {f.lengthMm !== null && <span>{formatLength(f.lengthMm)}</span>}
                    {f.cost !== null && <span>{formatCost(f.cost)}</span>}
                  </div>
                  {f.profile && <div class="item-sub">{f.profile}</div>}
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="Modelo">
        <div class="card model-link">
          {slice.model ? (
            <a class="item" href={`#/modelo/${slice.model.id}`}>
              <Thumb sources={slice.model.thumbnailSliceId !== null ? [sliceThumbUrl(slice.model.thumbnailSliceId, slice.model.thumbnailVersion)] : []} />
              <div class="item-body">
                <div class="item-title">{slice.model.name}</div>
                <div class="item-sub">{slice.modelLink === 'manual' ? 'Elegido a mano' : linkReasonText(slice.modelLinkReason)}</div>
              </div>
              <Icon d={ICONS.chevron} size={20} />
            </a>
          ) : (
            <p class="muted no-model">Sin modelo. No se ha encontrado ninguno con un nombre parecido.</p>
          )}
          <button class="small" onClick={() => setSheet('model')}>
            Cambiar modelo
          </button>
        </div>
      </Section>

      {slice.objects.length > 0 && (
        <Section title="Objetos" count={slice.objects.length}>
          <div class="tags">
            {slice.objects.map((o) => (
              <span key={o} class="tag">
                {o}
              </span>
            ))}
          </div>
        </Section>
      )}

      {(slice.printerProfile || slice.processProfile) && (
        <Section title="Perfiles">
          <div class="data-grid text">
            {slice.printerProfile && <Stat label="Impresora">{slice.printerProfile}</Stat>}
            {slice.processProfile && <Stat label="Proceso">{slice.processProfile}</Stat>}
          </div>
        </Section>
      )}

      <Section title="Impresiones" count={slice.prints.length}>
        {slice.prints.length === 0 ? (
          <p class="muted">Aún no se ha impreso.</p>
        ) : (
          <div class="stack">
            {slice.prints.map((p) => (
              <PrintCard key={p.id} print={p} />
            ))}
          </div>
        )}
      </Section>

      {settingsCount > 0 && (
        <details class="settings" open={settingsOpen} onToggle={(e) => setSettingsOpen(e.currentTarget.open)}>
          <summary>
            Todos los ajustes <span class="count">{count(settingsCount, 'ajuste', 'ajustes')}</span>
          </summary>
          {settingsOpen && <ConfigList config={slice.config} />}
        </details>
      )}

      {sheet === 'model' && (
        <ModelPickerSheet
          currentModelId={slice.modelId}
          manual={slice.modelLink === 'manual'}
          onPick={pickModel}
          onClose={closeSheet}
          busy={linking}
          error={linkError}
        />
      )}
      {sheet === 'compare' && (
        <SlicePickerSheet
          sliceId={slice.id}
          modelId={slice.modelId}
          modelName={slice.model?.name ?? null}
          onPick={(other) => navigate(`/comparar/${slice.id}/${other}`)}
          onClose={closeSheet}
        />
      )}
    </>
  );
}
