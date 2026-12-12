import type { Hono } from 'hono';
import { parseModelInput } from '../validation/parseModelInput.ts';
import { notFound, parseId, readInput } from './http.ts';
import type { RouteContext } from './RouteContext.ts';

/** Routes that create and edit models; the read routes live in `createApp`. */
export function registerModelWriteRoutes(app: Hono, { stores }: RouteContext): void {
  app.post('/api/models', async (c) => {
    const input = await readInput(c, (body) => parseModelInput(body, true));
    if (input instanceof Response) return input;
    const id = stores.models.createManual({ ...input, name: input.name! });
    return c.json(stores.models.summary(id), 201);
  });

  app.put('/api/models/:id', async (c) => {
    const id = parseId(c.req.param('id'));
    const row = id ? stores.models.row(id) : null;
    if (!id || !row) return notFound(c);
    const input = await readInput(c, (body) => parseModelInput(body, false));
    if (input instanceof Response) return input;
    stores.models.update(id, input);
    return c.json(stores.models.summary(id));
  });
}
