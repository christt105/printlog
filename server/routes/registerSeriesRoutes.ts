import type { Hono } from 'hono';
import type { SeriesDetail } from '../../shared/types/SeriesDetail.ts';
import { parseSeriesInput } from '../validation/parseSeriesInput.ts';
import { notFound, parseId, readInput } from './http.ts';
import type { RouteContext } from './RouteContext.ts';

export function registerSeriesRoutes(app: Hono, { stores }: RouteContext): void {
  const detail = (id: number): SeriesDetail | null => {
    const series = stores.series.get(id);
    return series ? { ...series, prints: stores.prints.listBySeries(id) } : null;
  };

  app.get('/api/series', (c) => c.json(stores.series.list()));

  app.get('/api/series/:id', (c) => {
    const id = parseId(c.req.param('id'));
    const series = id ? detail(id) : null;
    return series ? c.json(series) : notFound(c);
  });

  app.post('/api/series', async (c) => {
    const input = await readInput(c, parseSeriesInput);
    if (input instanceof Response) return input;
    return c.json(detail(stores.series.create(input)), 201);
  });

  app.put('/api/series/:id', async (c) => {
    const id = parseId(c.req.param('id'));
    if (!id || !stores.series.get(id)) return notFound(c);
    const input = await readInput(c, parseSeriesInput);
    if (input instanceof Response) return input;
    stores.series.update(id, input);
    return c.json(detail(id));
  });

  app.delete('/api/series/:id', (c) => {
    const id = parseId(c.req.param('id'));
    return id && stores.series.delete(id) ? c.body(null, 204) : notFound(c);
  });
}
