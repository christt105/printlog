import type { Hono } from 'hono';
import { filamentUsage } from '../../shared/inventory/filament.ts';
import type { FilamentUsage } from '../../shared/types/FilamentUsage.ts';
import type { Spool } from '../../shared/types/Spool.ts';
import type { SpoolDetail } from '../../shared/types/SpoolDetail.ts';
import type { SpoolSummary } from '../../shared/types/SpoolSummary.ts';
import { parseSpoolInput } from '../validation/parseSpoolInput.ts';
import { notFound, parseId, readInput } from './http.ts';
import type { RouteContext } from './RouteContext.ts';

export function registerSpoolRoutes(app: Hono, { stores }: RouteContext): void {
  const usage = (spools: Spool[]): FilamentUsage => filamentUsage(spools, stores.prints.inventoryUsages());

  const detail = (id: number): SpoolDetail | null => {
    const spool = stores.spools.get(id);
    if (!spool) return null;
    const spoolUsage = usage([spool]).perSpool[0]!;
    return { ...spool, usage: spoolUsage, prints: stores.prints.listBySpool(id) };
  };

  app.get('/api/spools', (c) => {
    const spools = stores.spools.list();
    const perSpool = new Map(usage(spools).perSpool.map((u) => [u.spoolId, u]));
    const summaries = spools.map((spool): SpoolSummary => {
      const u = perSpool.get(spool.id)!;
      return { ...spool, remainingGrams: u.remainingGrams, percentUsed: u.percentUsed, printCount: u.prints };
    });
    return c.json(summaries);
  });

  app.get('/api/spools/:id', (c) => {
    const id = parseId(c.req.param('id'));
    const spool = id ? detail(id) : null;
    return spool ? c.json(spool) : notFound(c);
  });

  app.post('/api/spools', async (c) => {
    const input = await readInput(c, parseSpoolInput);
    if (input instanceof Response) return input;
    return c.json(detail(stores.spools.create(input)), 201);
  });

  app.put('/api/spools/:id', async (c) => {
    const id = parseId(c.req.param('id'));
    if (!id || !stores.spools.get(id)) return notFound(c);
    const input = await readInput(c, parseSpoolInput);
    if (input instanceof Response) return input;
    stores.spools.update(id, input);
    return c.json(detail(id));
  });

  app.delete('/api/spools/:id', (c) => {
    const id = parseId(c.req.param('id'));
    return id && stores.spools.delete(id) ? c.body(null, 204) : notFound(c);
  });

  app.get('/api/filament/usage', (c) => c.json(usage(stores.spools.list())));
}
