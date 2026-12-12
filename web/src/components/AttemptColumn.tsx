import { formatDuration, shortDate } from '../../../shared/dates.ts';
import { formatGrams, formatMm, formatTemp } from '../../../shared/format.ts';
import type { PrintSummary } from '../../../shared/types/PrintSummary.ts';
import { sliceName } from '../text.ts';
import { DefectChips } from './DefectChips.tsx';
import { printImageSources } from './PrintCard.tsx';
import { Rating } from './Rating.tsx';
import { ResultBadge } from './ResultBadge.tsx';
import { Thumb } from './Thumb.tsx';

function value(v: number | null, format: (n: number) => string): string {
  return v === null ? '?' : format(v);
}

/** One attempt of a series, as a column whose rows line up with its neighbours. */
export function AttemptColumn({ print, index, currentYear }: { print: PrintSummary; index: number; currentYear: string }) {
  const slice = print.slice;
  const rows: [string, string][] = [
    ['Capa', value(slice?.layerHeight ?? null, formatMm)],
    ['Boquilla', value(slice?.nozzleTemp ?? null, formatTemp)],
    ['Cama', value(slice?.bedTemp ?? null, formatTemp)],
    ['Tiempo', value(slice?.estimatedSeconds ?? null, formatDuration)],
    ['Filamento', value(print.gramsUsed ?? slice?.totalGrams ?? null, formatGrams)],
  ];
  return (
    <a class="attempt" href={`#/impresion/${print.id}`}>
      <Thumb sources={printImageSources(print)} cover={print.coverAssetId !== null} class="fill" />
      <span class="attempt-title">Intento {index + 1}</span>
      <span class="item-sub">{shortDate(print.startedAt, currentYear)}</span>
      <span class="badges">
        <ResultBadge result={print.result} />
      </span>
      <span class="attempt-rating">{print.rating !== null ? <Rating value={print.rating} /> : <span class="muted">Sin nota</span>}</span>
      <dl>
        {rows.map(([label, v]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {slice && <span class="attempt-file">{sliceName(slice.fileName)}</span>}
      <DefectChips defects={print.defects} max={2} />
    </a>
  );
}
