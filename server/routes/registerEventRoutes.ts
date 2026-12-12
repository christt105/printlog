import type { Hono } from 'hono';
import { parseEventInput } from '../validation/parseEventInput.ts';
import { notFound, parseId, readInput } from './http.ts';
import type { RouteContext } from './RouteContext.ts';

export function registerEventRoutes(app: Hono, { stores }: RouteContext): void {
  app.get('/api/events', (c) => c.json(stores.events.list()));

  app.get('/api/events/:id', (c) => {
    const id = parseId(c.req.param('id'));
    const event = id ? stores.events.get(id) : null;
    return event ? c.json(event) : notFound(c);
  });

  app.post('/api/events', async (c) => {
    const input = await readInput(c, parseEventInput);
    if (input instanceof Response) return input;
    return c.json(stores.events.get(stores.events.create(input)), 201);
  });

  app.put('/api/events/:id', async (c) => {
    const id = parseId(c.req.param('id'));
    if (!id || !stores.events.get(id)) return notFound(c);
    const input = await readInput(c, parseEventInput);
    if (input instanceof Response) return input;
    stores.events.update(id, input);
    return c.json(stores.events.get(id));
  });

  app.delete('/api/events/:id', (c) => {
    const id = parseId(c.req.param('id'));
    return id && stores.events.delete(id) ? c.body(null, 204) : notFound(c);
  });
}
