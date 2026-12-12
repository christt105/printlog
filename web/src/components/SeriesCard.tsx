import { shortDate } from '../../../shared/dates.ts';
import type { SeriesSummary } from '../../../shared/types/SeriesSummary.ts';
import { ICONS } from '../icons.ts';
import { count } from '../text.ts';
import { Icon } from './Icon.tsx';

export function SeriesCard({ series, currentYear }: { series: SeriesSummary; currentYear: string }) {
  return (
    <a class="card item" href={`#/serie/${series.id}`}>
      <div class="thumb">
        <Icon d={ICONS.series} size={24} />
      </div>
      <div class="item-body">
        <div class="item-title">{series.name}</div>
        {series.goal && <div class="item-sub clamp-2">{series.goal}</div>}
        <div class="facts">
          <span>{count(series.printCount, 'intento', 'intentos')}</span>
          {series.lastPrintAt && <span>último el {shortDate(series.lastPrintAt, currentYear)}</span>}
        </div>
      </div>
    </a>
  );
}
