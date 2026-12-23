import { useState } from 'preact/hooks';
import { dateTimeLabel, formatDuration, localToday } from '../../../shared/dates.ts';
import { formatGrams } from '../../../shared/format.ts';
import type { PrintDetail } from '../../../shared/types/PrintDetail.ts';
import { photoUrl, sliceThumbUrl, useApi, useConfig } from '../api.ts';
import { AddPhotosSheet } from '../components/AddPhotosSheet.tsx';
import { Badge } from '../components/Badge.tsx';
import { CalibrationCard } from '../components/CalibrationCard.tsx';
import { DefectChips } from '../components/DefectChips.tsx';
import { Icon } from '../components/Icon.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { PhotoViewer } from '../components/PhotoViewer.tsx';
import { PrintCode } from '../components/PrintCode.tsx';
import { Rating } from '../components/Rating.tsx';
import { ResultBadge } from '../components/ResultBadge.tsx';
import { Section } from '../components/Section.tsx';
import { SliceCard } from '../components/SliceCard.tsx';
import { Stat } from '../components/Stat.tsx';
import { Swatch } from '../components/Swatch.tsx';
import { Thumb } from '../components/Thumb.tsx';
import { ICONS } from '../icons.ts';
import { sliceName } from '../text.ts';

export function PrintPage({ id }: { id: number }) {
  const { data: print, error, reload, mutate } = useApi<PrintDetail>(`/api/prints/${id}`);
  const config = useConfig();
  const [viewing, setViewing] = useState<string | null>(null);
  const [addingPhotos, setAddingPhotos] = useState(false);
  const today = localToday();
  const edit = (
    <a class="icon-button" href={`#/impresion/${id}/editar`} aria-label="Editar impresión">
      <Icon d={ICONS.edit} size={22} />
    </a>
  );

  if (!print) {
    return (
      <>
        <PageHeader title="Impresión" back="/" actions={edit} />
        <LoadState error={error} onRetry={reload} rows={2} />
      </>
    );
  }

  const title = print.model?.name ?? (print.slice ? sliceName(print.slice.fileName) : `Impresión ${print.id}`);
  const estimated = print.gramsUsed === null && print.slice?.totalGrams != null;
  const grams = print.gramsUsed ?? print.slice?.totalGrams ?? null;
  const showPhotos = print.photos.length > 0 && config?.immich !== false;
  const isCalibration = print.calibration !== null || print.slice?.isCalibration === true;

  return (
    <>
      <PageHeader title="Impresión" back="/" actions={edit} />

      {showPhotos ? (
        <div class={`photos count-${Math.min(print.photos.length, 3)}`}>
          {print.photos.map((p) => (
            <button key={p.assetId} type="button" class="photo" onClick={() => setViewing(p.assetId)} aria-label="Ver foto">
              <Thumb sources={[photoUrl(p.assetId)]} cover class="fill" placeholder={ICONS.image} />
            </button>
          ))}
        </div>
      ) : (
        print.slice?.hasThumbnail && (
          <div class="hero short">
            <Thumb sources={[sliceThumbUrl(print.slice.id, print.slice.thumbnailVersion)]} class="fill" />
          </div>
        )
      )}

      <h2 class="detail-title">{title}</h2>
      <p class="detail-meta">{dateTimeLabel(print.startedAt, today)}</p>
      <div class="badges">
        <ResultBadge result={print.result} />
        {print.rating !== null && <Rating value={print.rating} />}
        {print.code && !isCalibration && <Badge>Código {print.code}</Badge>}
      </div>
      <DefectChips defects={print.defects} />

      <div class="actions">
        <a class="button" href={`#/impresion/${id}/editar`}>
          <Icon d={ICONS.edit} size={18} /> Editar
        </a>
        {config?.immich && (
          <button type="button" onClick={() => setAddingPhotos(true)}>
            <Icon d={ICONS.image} size={18} /> {print.photos.length > 0 ? 'Fotos' : 'Añadir fotos'}
          </button>
        )}
      </div>

      {isCalibration && print.code && <PrintCode code={print.code} />}
      {print.calibration && (
        <Section title="Calibración">
          <CalibrationCard calibration={print.calibration} />
        </Section>
      )}

      <div class="data-grid">
        {grams !== null && <Stat label={estimated ? 'Filamento (estimado)' : 'Filamento'}>{formatGrams(grams)}</Stat>}
        {print.slice?.estimatedSeconds != null && <Stat label="Tiempo estimado">{formatDuration(print.slice.estimatedSeconds)}</Stat>}
      </div>

      {print.notes.trim() && (
        <Section title="Notas">
          <div class="card">
            <Markdown text={print.notes} />
          </div>
        </Section>
      )}
      {print.conclusion.trim() && (
        <Section title="Conclusión">
          <div class="card">
            <Markdown text={print.conclusion} />
          </div>
        </Section>
      )}

      {print.slice && (
        <Section title="Laminado">
          <SliceCard slice={print.slice} model={print.model} />
        </Section>
      )}

      {(print.model || print.series || print.spool) && (
        <div class="links">
          {print.model && (
            <a class="button" href={`#/modelo/${print.model.id}`}>
              <Icon d={ICONS.cube} size={18} />
              <span>{print.model.name}</span>
            </a>
          )}
          {print.series && (
            <a class="button" href={`#/serie/${print.series.id}`}>
              <Icon d={ICONS.series} size={18} />
              <span>{print.series.name}</span>
            </a>
          )}
          {print.spool && (
            <a class="button" href={`#/bobina/${print.spool.id}`}>
              <Swatch color={print.spool.colorHex} />
              <span>{[print.spool.material, print.spool.brand, print.spool.color].filter(Boolean).join(' · ')}</span>
            </a>
          )}
        </div>
      )}

      {addingPhotos && (
        <AddPhotosSheet
          print={print}
          onView={setViewing}
          onClose={() => setAddingPhotos(false)}
          onSaved={(saved) => {
            mutate(saved);
            setAddingPhotos(false);
          }}
        />
      )}
      {viewing && <PhotoViewer assetId={viewing} immichPublicUrl={config?.immichPublicUrl ?? null} onClose={() => setViewing(null)} />}
    </>
  );
}
