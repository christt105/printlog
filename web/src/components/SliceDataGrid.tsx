import { formatDuration } from '../../../shared/dates.ts';
import { formatCost, formatGrams, formatLength, formatMm, formatNumber, formatTemp } from '../../../shared/format.ts';
import type { SliceDetail } from '../../../shared/types/SliceDetail.ts';
import { Stat } from './Stat.tsx';

/** Key numbers of a slice; values the slicer did not report are left out. */
export function SliceDataGrid({ slice }: { slice: SliceDetail }) {
  const stats: [string, string][] = [];
  const add = (label: string, value: number | null, format: (v: number) => string) => {
    if (value !== null) stats.push([label, format(value)]);
  };
  add('Tiempo estimado', slice.estimatedSeconds, formatDuration);
  add('Filamento', slice.totalGrams, formatGrams);
  add('Longitud', slice.totalLengthMm, formatLength);
  add('Coste', slice.totalCost, formatCost);
  add('Altura de capa', slice.layerHeight, formatMm);
  add('Primera capa', slice.firstLayerHeight, formatMm);
  add('Boquilla', slice.nozzleTemp, formatTemp);
  add('Cama', slice.bedTemp, formatTemp);
  add('Capas', slice.layerCount, (v) => formatNumber(v, 0));
  add('Diámetro de boquilla', slice.nozzleDiameter, formatMm);
  return (
    <div class="data-grid">
      {stats.map(([label, value]) => (
        <Stat key={label} label={label}>
          {value}
        </Stat>
      ))}
    </div>
  );
}
