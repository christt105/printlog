import type { PrintSummary } from './PrintSummary.ts';
import type { Spool } from './Spool.ts';
import type { SpoolUsage } from './SpoolUsage.ts';

/** Response of `GET /api/spools/:id`: the spool, its usage totals and its prints newest first. */
export interface SpoolDetail extends Spool {
  usage: SpoolUsage;
  prints: PrintSummary[];
}
