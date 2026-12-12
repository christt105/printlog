import type { SeriesRow } from './SeriesRow.ts';

export interface SeriesSummaryRow extends SeriesRow {
  print_count: number;
  last_print_at: string | null;
}
