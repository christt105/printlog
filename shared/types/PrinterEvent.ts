import type { EventInput } from './EventInput.ts';

/** An entry of the printer maintenance log. */
export interface PrinterEvent extends EventInput {
  id: number;
  createdAt: string;
  updatedAt: string;
}
