import type { Database } from './Database.ts';
import { EventStore } from './EventStore.ts';
import { ImportStore } from './ImportStore.ts';
import { MetaStore } from './MetaStore.ts';
import { ModelFileStore } from './ModelFileStore.ts';
import { ModelStore } from './ModelStore.ts';
import { PrintStore } from './PrintStore.ts';
import { SeriesStore } from './SeriesStore.ts';
import { SliceStore } from './SliceStore.ts';
import { SpoolStore } from './SpoolStore.ts';
import type { Stores } from './Stores.ts';
import { TimelineStore } from './TimelineStore.ts';

export function createStores(db: Database, archiveDirs: string[] = []): Stores {
  const slices = new SliceStore(db.sqlite, archiveDirs);
  const models = new ModelStore(db.sqlite, archiveDirs);
  const modelFiles = new ModelFileStore(db.sqlite);
  const series = new SeriesStore(db.sqlite);
  const spools = new SpoolStore(db.sqlite);
  const events = new EventStore(db.sqlite);
  const meta = new MetaStore(db.sqlite);
  const imports = new ImportStore(db.sqlite);
  const prints = new PrintStore(db.sqlite, slices, models, series, spools);
  const timeline = new TimelineStore(db.sqlite, slices, models, prints, events, archiveDirs);
  return { slices, models, modelFiles, prints, series, spools, events, meta, imports, timeline };
}
