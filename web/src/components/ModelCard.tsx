import { shortDate } from '../../../shared/dates.ts';
import type { ModelSummary } from '../../../shared/types/ModelSummary.ts';
import { sliceThumbUrl } from '../api.ts';
import { ICONS } from '../icons.ts';
import { count } from '../text.ts';
import { Badge } from './Badge.tsx';
import { Thumb } from './Thumb.tsx';

/** A model in a list with its latest slice preview and counts. */
export function ModelCard({ model, currentYear }: { model: ModelSummary; currentYear: string }) {
  const counts = [
    model.fileCount > 0 ? count(model.fileCount, 'archivo', 'archivos') : 'Sin archivos',
    ...(model.sliceCount > 0 ? [count(model.sliceCount, 'laminado', 'laminados')] : []),
    ...(model.printCount > 0 ? [count(model.printCount, 'impresión', 'impresiones')] : []),
  ];
  return (
    <a class="card item" href={`#/modelo/${model.id}`}>
      <Thumb sources={model.thumbnailSliceId !== null ? [sliceThumbUrl(model.thumbnailSliceId, model.thumbnailVersion)] : []} placeholder={ICONS.cube} />
      <div class="item-body">
        <div class="item-title">{model.name}</div>
        <div class="facts">
          {counts.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </div>
        <div class="badges">
          {model.lastPrintedAt && <span class="time">Impreso el {shortDate(model.lastPrintedAt, currentYear)}</span>}
          {model.archived && <Badge>Archivado</Badge>}
          {model.kind === 'calibration' && <Badge tone="accent">Calibración</Badge>}
          {model.missing && <Badge tone="danger">Archivos no encontrados</Badge>}
          {model.status && <Badge>{model.status}</Badge>}
        </div>
      </div>
    </a>
  );
}
