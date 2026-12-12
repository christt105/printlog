import type { Hono } from 'hono';
import type { ImmichAsset } from '../../shared/types/ImmichAsset.ts';
import type { PhotoUploadResult } from '../../shared/types/PhotoUploadResult.ts';
import { printPhotoWindow, rankPhotosForWindow, suggestSliceForPhoto } from '../photos/photoWindow.ts';
import { naiveToMs } from '../photos/naiveLocal.ts';
import { naiveDateTime } from '../validation/fields.ts';
import { isAssetId } from './assetId.ts';
import { notFound, parseId } from './http.ts';
import type { RouteContext } from './RouteContext.ts';

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const MAX_RANGE_MS = 62 * 24 * 3600 * 1000;
const CACHE_CONTROL = 'private, max-age=86400';

export function registerImmichRoutes(app: Hono, { stores, immich }: RouteContext): void {
  app.use('/api/immich/*', async (c, next) => {
    if (!immich) return c.json({ error: 'Immich no está configurado' }, 503);
    await next();
  });
  app.use('/api/prints/:id/photo-suggestions', async (c, next) => {
    if (!immich) return c.json({ error: 'Immich no está configurado' }, 503);
    await next();
  });
  app.use('/api/slices/:id/photo-suggestions', async (c, next) => {
    if (!immich) return c.json({ error: 'Immich no está configurado' }, 503);
    await next();
  });

  async function suggestions(from: string, to: string, exclude: Iterable<string>): Promise<ImmichAsset[]> {
    const assets = await immich!.searchByLocalRange(from, to);
    return rankPhotosForWindow(assets, { from, to }, exclude);
  }

  const proxy = (upstream: Response, fallbackType: string) =>
    new Response(upstream.body, {
      headers: { 'content-type': upstream.headers.get('content-type') ?? fallbackType, 'cache-control': CACHE_CONTROL },
    });

  app.get('/api/immich/assets', async (c) => {
    const from = naiveDateTime(c.req.query('from'));
    const to = naiveDateTime(c.req.query('to'));
    if (!from || !to || to < from || naiveToMs(to) - naiveToMs(from) > MAX_RANGE_MS) return c.json({ error: 'Rango inválido' }, 400);
    return c.json(await immich!.searchByLocalRange(from, to));
  });

  app.get('/api/immich/assets/:assetId/thumbnail', async (c) => {
    const assetId = c.req.param('assetId');
    if (!isAssetId(assetId)) return c.json({ error: 'Id inválido' }, 400);
    const size = c.req.query('size') ?? 'thumbnail';
    if (size !== 'thumbnail' && size !== 'preview') return c.json({ error: 'Tamaño inválido' }, 400);
    return proxy(await immich!.thumbnail(assetId, size), 'image/jpeg');
  });

  app.get('/api/immich/assets/:assetId/original', async (c) => {
    const assetId = c.req.param('assetId');
    if (!isAssetId(assetId)) return c.json({ error: 'Id inválido' }, 400);
    return proxy(await immich!.original(assetId), 'application/octet-stream');
  });

  app.get('/api/immich/assets/:assetId/slice-suggestion', async (c) => {
    const assetId = c.req.param('assetId');
    if (!isAssetId(assetId)) return c.json({ error: 'Id inválido' }, 400);
    const asset = await immich!.asset(assetId);
    const picked = suggestSliceForPhoto(asset.takenAt, stores.slices.times());
    const summaries = stores.slices.summaries(picked.map((s) => s.id));
    return c.json(picked.map((s) => summaries.get(s.id)!));
  });

  app.post('/api/immich/upload', async (c) => {
    const form = await c.req.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof File) || !file.type.startsWith('image/')) return c.json({ error: 'Falta la imagen' }, 400);
    if (file.size > MAX_UPLOAD_BYTES) return c.json({ error: 'Imagen demasiado grande' }, 413);
    const lastModified = Number(form?.get('lastModified'));
    const date = Number.isFinite(lastModified) && lastModified > 0 ? new Date(lastModified) : new Date();
    const id = await immich!.upload(file, date);
    await immich!.addToAlbum([id]).catch((err) => console.warn('No se pudo añadir al álbum:', err.message));
    const takenAt = await immich!.asset(id).then((a) => a.takenAt, () => null);
    const result: PhotoUploadResult = { id, takenAt };
    return c.json(result, 201);
  });

  app.get('/api/prints/:id/photo-suggestions', async (c) => {
    const id = parseId(c.req.param('id'));
    const print = id ? stores.prints.detail(id) : null;
    if (!id || !print) return notFound(c);
    const estimated = print.slice?.estimatedSeconds ?? null;
    const window = printPhotoWindow(print.startedAt, estimated);
    return c.json(await suggestions(window.from, window.to, stores.prints.linkedAssetIds()));
  });

  app.get('/api/slices/:id/photo-suggestions', async (c) => {
    const id = parseId(c.req.param('id'));
    const row = id ? stores.slices.row(id) : null;
    if (!row) return notFound(c);
    const startedAt = naiveDateTime(c.req.query('startedAt'));
    if (!startedAt) return c.json({ error: 'Fecha de inicio inválida' }, 400);
    const window = printPhotoWindow(startedAt, row.estimated_seconds);
    return c.json(await suggestions(window.from, window.to, stores.prints.linkedAssetIds()));
  });
}
