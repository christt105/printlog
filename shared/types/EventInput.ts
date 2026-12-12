import type { EventKind } from './EventKind.ts';

/** Body of `POST /api/events` and `PUT /api/events/:id`. */
export interface EventInput {
  /** Local naive `YYYY-MM-DDTHH:MM:SS`. */
  occurredAt: string;
  kind: EventKind;
  title: string;
  notes: string;
}
