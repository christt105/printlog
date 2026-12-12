import type { SpoolInput } from './SpoolInput.ts';

export interface Spool extends SpoolInput {
  id: number;
  createdAt: string;
  updatedAt: string;
}
