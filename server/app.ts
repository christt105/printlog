import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { basename, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { Hono } from 'hono';
import type { Context } from 'hono';
import { diffConfigs } from '../shared/configDiff/diffConfigs.ts';
import type { AppConfig } from '../shared/types/AppConfig.ts';
import type { ModelDetail } from '../shared/types/ModelDetail.ts';
import type { SliceDetail } from '../shared/types/SliceDetail.ts';
import type { AppOptions } from './AppOptions.ts';
import type { TimelineQuery } from './db/TimelineQuery.ts';
import { ImmichError } from './immich/ImmichError.ts';
import { notFound, parseId } from './routes/http.ts';
import { registerCalibrationRoutes } from './routes/registerCalibrationRoutes.ts';
import { registerEventRoutes } from './routes/registerEventRoutes.ts';
import { registerImmichRoutes } from './routes/registerImmichRoutes.ts';
import { registerModelWriteRoutes } from './routes/registerModelWriteRoutes.ts';
import { registerPrintRoutes } from './routes/registerPrintRoutes.ts';
import { registerSeriesRoutes } from './routes/registerSeriesRoutes.ts';
import { registerSpoolRoutes } from './routes/registerSpoolRoutes.ts';

const MODEL_CONTENT_TYPES: Record<string, string> = {
  stl: 'model/stl',
  '3mf': 'model/3mf',
  obj: 'model/obj',
  step: 'model/step',
  stp: 'model/step',
};

const TIMELINE_KINDS: TimelineQuery['kind'][] = ['all', 'prints', 'slices', 'unprinted', 'discarded', 'archived', 'events'];
const TIMELINE_RESULTS = ['ok', 'partial', 'failed', 'pending'];
const DEFAULT_TIMELINE_LIMIT = 50;
const MAX_TIMELINE_LIMIT = 200;

function optionalId(value: string | undefined): number | null | 'invalid' {
  if (value === undefined || value === '') return null;
  return parseId(value) ?? 'invalid';
}

function parseTimelineQuery(c: Context): TimelineQuery | string {
  const kind = c.req.query('kind') || 'all';
  if (!TIMELINE_KINDS.includes(kind as TimelineQuery['kind'])) return 'Tipo inválido';
  const result = c.req.query('result') || null;
  if (result !== null && !TIMELINE_RESULTS.includes(result)) return 'Resultado inválido';
  const modelId = optionalId(c.req.query('modelId'));
  if (modelId === 'invalid') return 'Modelo inválido';
  const seriesId = optionalId(c.req.query('seriesId'));
  if (seriesId === 'invalid') return 'Serie inválida';
  const limitText = c.req.query('limit');
  const limit = limitText ? Number(limitText) : DEFAULT_TIMELINE_LIMIT;
  if (!Number.isInteger(limit) || limit < 1) return 'Límite inválido';
  const before = c.req.query('before') || null;
  if (before !== null && !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/.test(before)) return 'Fecha inválida';
  return {
    q: (c.req.query('q') ?? '').trim(),
    kind: kind as TimelineQuery['kind'],
    result: result as TimelineQuery['result'],
    modelId,
    seriesId,
    calibration: c.req.query('calibration') === '1',
    limit: Math.min(limit, MAX_TIMELINE_LIMIT),
    before,
  };
}

export function createApp({ stores, libraryDir, relink, immich, immichPublicUrl, fileBrowserBaseUrl, version }: AppOptions): Hono {
  const app = new Hono();
  const root = resolve(libraryDir);

  async function sendLibraryFile(c: Context, relPath: string, contentType: string): Promise<Response> {
    const absolute = resolve(root, relPath);
    if (!absolute.startsWith(root + sep)) return notFound(c);
    let size: number;
    try {
      const info = await stat(absolute);
      if (!info.isFile()) return c.json({ error: 'El archivo ya no está en la biblioteca' }, 404);
      size = info.size;
    } catch {
      return c.json({ error: 'El archivo ya no está en la biblioteca' }, 404);
    }
    const body = Readable.toWeb(createReadStream(absolute)) as ReadableStream;
    return new Response(body, {
      headers: {
        'content-type': contentType,
        'content-length': String(size),
        'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(basename(relPath))}`,
        'cache-control': 'private, no-cache',
      },
    });
  }

  function sliceDetail(id: number): SliceDetail | null {
    const detail = stores.slices.detail(id);
    if (!detail) return null;
    return {
      ...detail,
      model: detail.modelId === null ? null : stores.models.summary(detail.modelId),
      prints: stores.prints.listBySlice(id),
    };
  }

  app.onError((err, c) => {
    if (err instanceof ImmichError) return c.json({ error: err.message }, 502);
    console.error(err);
    return c.json({ error: 'Error interno' }, 500);
  });

  app.get('/api/config', (c) => {
    const config: AppConfig = { immich: immich !== null, immichPublicUrl, fileBrowserBaseUrl, version };
    return c.json(config);
  });

  app.get('/api/timeline', (c) => {
    const query = parseTimelineQuery(c);
    if (typeof query === 'string') return c.json({ error: query }, 400);
    return c.json(stores.timeline.query(query));
  });

  app.get('/api/slices/:id', (c) => {
    const id = parseId(c.req.param('id'));
    const detail = id ? sliceDetail(id) : null;
    return detail ? c.json(detail) : notFound(c);
  });

  app.get('/api/slices/:id/thumbnail', (c) => {
    const id = parseId(c.req.param('id'));
    const thumbnail = id ? stores.slices.thumbnail(id) : null;
    if (!thumbnail) return notFound(c);
    // A drawn preview changes when the renderer does, while the G-code (and its hash) stays the same.
    const etag = thumbnail.render === null ? `"${thumbnail.hash}"` : `"${thumbnail.hash}-r${thumbnail.render}"`;
    const headers = { etag, 'cache-control': 'private, max-age=86400' };
    if (c.req.header('if-none-match') === etag) return c.body(null, 304, headers);
    return c.body(thumbnail.png as Uint8Array<ArrayBuffer>, 200, { ...headers, 'content-type': 'image/png' });
  });

  app.get('/api/slices/:id/file', async (c) => {
    const id = parseId(c.req.param('id'));
    const row = id ? stores.slices.row(id) : null;
    return row ? sendLibraryFile(c, row.path, 'text/plain; charset=utf-8') : notFound(c);
  });

  app.get('/api/slices/:id/diff/:otherId', (c) => {
    const a = parseId(c.req.param('id'));
    const b = parseId(c.req.param('otherId'));
    const configA = a ? stores.slices.config(a) : null;
    const configB = b ? stores.slices.config(b) : null;
    return configA && configB ? c.json(diffConfigs(configA, configB)) : notFound(c);
  });

  app.put('/api/slices/:id/model', async (c) => {
    const id = parseId(c.req.param('id'));
    if (!id || !stores.slices.row(id)) return notFound(c);
    const body = (await c.req.json().catch(() => null)) as { modelId?: unknown } | null;
    if (!body || !('modelId' in body)) return c.json({ error: 'Falta modelId' }, 400);
    if (body.modelId === null) {
      stores.slices.clearManualLink(id);
      relink();
    } else {
      const modelId = typeof body.modelId === 'number' ? parseId(String(body.modelId)) : null;
      if (!modelId || !stores.models.row(modelId)) return c.json({ error: 'Modelo inválido' }, 400);
      stores.slices.setManualLink(id, modelId);
    }
    return c.json(sliceDetail(id));
  });

  app.put('/api/slices/:id/discarded', async (c) => {
    const id = parseId(c.req.param('id'));
    if (!id || !stores.slices.row(id)) return notFound(c);
    const body = (await c.req.json().catch(() => null)) as { discarded?: unknown } | null;
    if (!body || typeof body.discarded !== 'boolean') return c.json({ error: 'Falta discarded' }, 400);
    stores.slices.setDiscarded(id, body.discarded, new Date().toISOString());
    return c.json(sliceDetail(id));
  });

  app.get('/api/models', (c) => c.json(stores.models.list(c.req.query('q') ?? '')));

  const modelDetail = (id: number): ModelDetail => {
    const row = stores.models.row(id)!;
    return {
      ...stores.models.summary(id)!,
      sourceUrl: row.source_url,
      author: row.author,
      license: row.license,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      files: stores.modelFiles.listByModel(id),
      slices: stores.slices.listByModel(id),
      prints: stores.prints.listByModel(id),
    };
  };

  app.get('/api/models/:id', (c) => {
    const id = parseId(c.req.param('id'));
    if (!id || !stores.models.row(id)) return notFound(c);
    return c.json(modelDetail(id));
  });

  app.put('/api/models/:id/archived', async (c) => {
    const id = parseId(c.req.param('id'));
    if (!id || !stores.models.row(id)) return notFound(c);
    const body = (await c.req.json().catch(() => null)) as { archived?: unknown } | null;
    if (!body || typeof body.archived !== 'boolean') return c.json({ error: 'Falta archived' }, 400);
    stores.models.setArchived(id, body.archived, new Date().toISOString());
    return c.json(modelDetail(id));
  });

  app.get('/api/model-files/:id/file', async (c) => {
    const id = parseId(c.req.param('id'));
    const row = id ? stores.modelFiles.row(id) : null;
    if (!row) return notFound(c);
    return sendLibraryFile(c, row.path, MODEL_CONTENT_TYPES[row.ext] ?? 'application/octet-stream');
  });

  const routes = { stores, immich };
  registerModelWriteRoutes(app, routes);
  registerPrintRoutes(app, routes);
  registerSeriesRoutes(app, routes);
  registerSpoolRoutes(app, routes);
  registerEventRoutes(app, routes);
  registerCalibrationRoutes(app, routes);
  registerImmichRoutes(app, routes);

  app.all('/api/*', notFound);

  return app;
}
