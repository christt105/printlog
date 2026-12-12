import type { Hono } from 'hono';
import type { RouteContext } from './RouteContext.ts';

export function registerCalibrationRoutes(app: Hono, { stores }: RouteContext): void {
  app.get('/api/calibrations', (c) => c.json(stores.prints.calibrations()));
}
