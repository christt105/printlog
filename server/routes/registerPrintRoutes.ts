import type { Hono } from 'hono';
import type { PrintDetail } from '../../shared/types/PrintDetail.ts';
import type { PrintInput } from '../../shared/types/PrintInput.ts';
import { parsePrintInput } from '../validation/parsePrintInput.ts';
import { isAssetId } from './assetId.ts';
import { notFound, parseId, readInput, readJson } from './http.ts';
import type { RouteContext } from './RouteContext.ts';

const MAX_PHOTOS = 60;

export function registerPrintRoutes(app: Hono, { stores, immich }: RouteContext): void {
  /** Message for the first id of the input that does not exist, or null. */
  function missingReference(input: PrintInput): string | null {
    if (input.sliceId !== null && !stores.slices.row(input.sliceId)) return 'Laminado inválido';
    if (input.modelId !== null && !stores.models.row(input.modelId)) return 'Modelo inválido';
    if (input.seriesId !== null && !stores.series.get(input.seriesId)) return 'Serie inválida';
    if (input.spoolId !== null && !stores.spools.get(input.spoolId)) return 'Bobina inválida';
    return null;
  }

  const detail = (id: number): PrintDetail | null => stores.prints.detail(id);

  app.get('/api/prints/:id', (c) => {
    const id = parseId(c.req.param('id'));
    const print = id ? detail(id) : null;
    return print ? c.json(print) : notFound(c);
  });

  app.post('/api/prints', async (c) => {
    const input = await readInput(c, parsePrintInput);
    if (input instanceof Response) return input;
    const error = missingReference(input);
    if (error) return c.json({ error }, 400);
    return c.json(detail(stores.prints.create(input)), 201);
  });

  app.put('/api/prints/:id', async (c) => {
    const id = parseId(c.req.param('id'));
    if (!id || !stores.prints.exists(id)) return notFound(c);
    const input = await readInput(c, parsePrintInput);
    if (input instanceof Response) return input;
    const error = missingReference(input);
    if (error) return c.json({ error }, 400);
    stores.prints.update(id, input);
    return c.json(detail(id));
  });

  app.delete('/api/prints/:id', (c) => {
    const id = parseId(c.req.param('id'));
    return id && stores.prints.delete(id) ? c.body(null, 204) : notFound(c);
  });

  app.put('/api/prints/:id/photos', async (c) => {
    const id = parseId(c.req.param('id'));
    if (!id || !stores.prints.exists(id)) return notFound(c);
    const body = (await readJson(c)) as { assetIds?: unknown } | null;
    const assetIds = body?.assetIds;
    if (!Array.isArray(assetIds) || assetIds.length > MAX_PHOTOS || !assetIds.every(isAssetId)) {
      return c.json({ error: 'Fotos inválidas' }, 400);
    }
    const ordered = [...new Set(assetIds.map((a) => a.toLowerCase()))];
    const previous = new Map(stores.prints.photos(id).map((p) => [p.assetId, p.takenAt]));
    const added = ordered.filter((a) => !previous.has(a));
    const takenAt = new Map<string, string | null>(previous);
    if (immich) {
      for (const assetId of added) {
        takenAt.set(assetId, await immich.asset(assetId).then((a) => a.takenAt, () => null));
      }
      if (added.length) await immich.addToAlbum(added).catch((err) => console.warn('No se pudo añadir al álbum:', err.message));
    }
    stores.prints.setPhotos(id, ordered.map((assetId) => ({ assetId, takenAt: takenAt.get(assetId) ?? null })));
    return c.json(detail(id));
  });
}
