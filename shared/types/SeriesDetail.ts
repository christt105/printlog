import type { PrintSummary } from './PrintSummary.ts';
import type { SeriesSummary } from './SeriesSummary.ts';

/** Response of `GET /api/series/:id`: its prints oldest first, each with its slice parameters. */
export interface SeriesDetail extends SeriesSummary {
  conclusion: string;
  prints: PrintSummary[];
}
