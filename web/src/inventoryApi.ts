import type { EventInput } from '../../shared/types/EventInput.ts';
import type { ModelInput } from '../../shared/types/ModelInput.ts';
import type { ModelSummary } from '../../shared/types/ModelSummary.ts';
import type { PrinterEvent } from '../../shared/types/PrinterEvent.ts';
import type { SpoolDetail } from '../../shared/types/SpoolDetail.ts';
import type { SpoolInput } from '../../shared/types/SpoolInput.ts';
import { invalidate, request } from './api.ts';

async function write<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const result = await request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  invalidate('/api/');
  return result;
}

/** Creates a spool, or updates it when `id` is given. */
export function saveSpool(id: number | null, input: SpoolInput): Promise<SpoolDetail> {
  return id === null ? write('POST', '/api/spools', input) : write('PUT', `/api/spools/${id}`, input);
}

export function deleteSpool(id: number): Promise<void> {
  return write('DELETE', `/api/spools/${id}`);
}

/** Creates a maintenance log entry, or updates it when `id` is given. */
export function saveEvent(id: number | null, input: EventInput): Promise<PrinterEvent> {
  return id === null ? write('POST', '/api/events', input) : write('PUT', `/api/events/${id}`, input);
}

export function deleteEvent(id: number): Promise<void> {
  return write('DELETE', `/api/events/${id}`);
}

/** Creates a manual model, or updates the model `id`. */
export function saveModel(id: number | null, input: ModelInput): Promise<ModelSummary> {
  return id === null ? write('POST', '/api/models', input) : write('PUT', `/api/models/${id}`, input);
}
