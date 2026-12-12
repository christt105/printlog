import { shortDate } from '../../../shared/dates.ts';
import { formatGrams } from '../../../shared/format.ts';
import type { PrintSummary } from '../../../shared/types/PrintSummary.ts';
import { sliceName } from '../text.ts';
import { ResultBadge } from './ResultBadge.tsx';

/** One print of a spool: date, what it was, grams and result; opens the print. */
export function SpoolPrintRow({ print, currentYear }: { print: PrintSummary; currentYear: string }) {
  const grams = print.gramsUsed ?? print.slice?.totalGrams ?? null;
  const title = print.model?.name ?? (print.slice ? sliceName(print.slice.fileName) : `Impresión ${print.id}`);
  return (
    <a class="spool-print" href={`#/impresion/${print.id}`}>
      <span class="spool-print-date">{shortDate(print.startedAt, currentYear)}</span>
      <span class="spool-print-main">
        <span class="item-title">{title}</span>
        {print.slice && <span class="item-sub">{sliceName(print.slice.fileName)}</span>}
      </span>
      <span class="spool-print-end">
        {grams !== null && <span class="time">{formatGrams(grams)}</span>}
        <ResultBadge result={print.result} />
      </span>
    </a>
  );
}
