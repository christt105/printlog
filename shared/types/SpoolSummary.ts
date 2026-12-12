import type { Spool } from './Spool.ts';

/** An entry of `GET /api/spools`. */
export interface SpoolSummary extends Spool {
  remainingGrams: number;
  percentUsed: number;
  printCount: number;
}
