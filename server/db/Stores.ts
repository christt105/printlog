import type { EventStore } from './EventStore.ts';
import type { ImportStore } from './ImportStore.ts';
import type { MetaStore } from './MetaStore.ts';
import type { ModelFileStore } from './ModelFileStore.ts';
import type { ModelStore } from './ModelStore.ts';
import type { PrintStore } from './PrintStore.ts';
import type { SeriesStore } from './SeriesStore.ts';
import type { SliceStore } from './SliceStore.ts';
import type { SpoolStore } from './SpoolStore.ts';
import type { TimelineStore } from './TimelineStore.ts';

/** Every store over one database. */
export interface Stores {
  slices: SliceStore;
  models: ModelStore;
  modelFiles: ModelFileStore;
  prints: PrintStore;
  series: SeriesStore;
  spools: SpoolStore;
  events: EventStore;
  meta: MetaStore;
  imports: ImportStore;
  timeline: TimelineStore;
}
