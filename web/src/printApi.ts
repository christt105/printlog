import type { PhotoUploadResult } from '../../shared/types/PhotoUploadResult.ts';
import type { PrintDetail } from '../../shared/types/PrintDetail.ts';
import type { PrintInput } from '../../shared/types/PrintInput.ts';
import type { SeriesDetail } from '../../shared/types/SeriesDetail.ts';
import type { SeriesInput } from '../../shared/types/SeriesInput.ts';
import { invalidate, request, setCached } from './api.ts';

/** Drops every cached list a print appears in. */
function invalidatePrintLists() {
  for (const prefix of ['/api/timeline', '/api/slices', '/api/models', '/api/series', '/api/spools', '/api/filament']) invalidate(prefix);
}

export async function createPrint(input: PrintInput): Promise<PrintDetail> {
  const print = await request<PrintDetail>('/api/prints', { method: 'POST', body: JSON.stringify(input) });
  invalidatePrintLists();
  setCached(`/api/prints/${print.id}`, print);
  return print;
}

export async function updatePrint(id: number, input: PrintInput): Promise<PrintDetail> {
  const print = await request<PrintDetail>(`/api/prints/${id}`, { method: 'PUT', body: JSON.stringify(input) });
  invalidatePrintLists();
  setCached(`/api/prints/${id}`, print);
  return print;
}

export async function deletePrint(id: number): Promise<void> {
  await request<void>(`/api/prints/${id}`, { method: 'DELETE' });
  invalidatePrintLists();
  invalidate(`/api/prints/${id}`);
}

/** Replaces the photos of a print, in order. */
export async function setPrintPhotos(id: number, assetIds: string[]): Promise<PrintDetail> {
  const print = await request<PrintDetail>(`/api/prints/${id}/photos`, { method: 'PUT', body: JSON.stringify({ assetIds }) });
  invalidatePrintLists();
  invalidate(`/api/prints/${id}/photo-suggestions`);
  setCached(`/api/prints/${id}`, print);
  return print;
}

export async function createSeries(input: SeriesInput): Promise<SeriesDetail> {
  const series = await request<SeriesDetail>('/api/series', { method: 'POST', body: JSON.stringify(input) });
  invalidate('/api/series');
  setCached(`/api/series/${series.id}`, series);
  return series;
}

export async function updateSeries(id: number, input: SeriesInput): Promise<SeriesDetail> {
  const series = await request<SeriesDetail>(`/api/series/${id}`, { method: 'PUT', body: JSON.stringify(input) });
  invalidate('/api/series');
  invalidate('/api/timeline');
  setCached(`/api/series/${id}`, series);
  return series;
}

export async function deleteSeries(id: number): Promise<void> {
  await request<void>(`/api/series/${id}`, { method: 'DELETE' });
  invalidate('/api/series');
  invalidate('/api/timeline');
  invalidate('/api/prints');
}

/** Uploads a photo to Immich through the server, reporting the sent fraction (0 to 1) as it goes. */
export function uploadPhoto(file: File, onProgress: (fraction: number) => void): Promise<PhotoUploadResult> {
  const form = new FormData();
  form.set('file', file);
  form.set('lastModified', String(file.lastModified));
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/immich/upload');
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onerror = () => reject(new Error('Sin conexión con el servidor'));
    xhr.onload = () => {
      const body = xhr.response as (PhotoUploadResult & { error?: string }) | null;
      if (xhr.status >= 200 && xhr.status < 300 && body?.id) resolve({ id: body.id, takenAt: body.takenAt ?? null });
      else reject(new Error(body?.error ?? `Error ${xhr.status}`));
    };
    xhr.send(form);
  });
}
