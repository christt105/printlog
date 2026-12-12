import type { Database } from './Database.ts';
import { ModelFileStore } from './ModelFileStore.ts';
import { ModelStore } from './ModelStore.ts';
import { PrintStore } from './PrintStore.ts';
import { SeriesStore } from './SeriesStore.ts';
import { SliceStore } from './SliceStore.ts';
import type { Stores } from './Stores.ts';
import { TimelineStore } from './TimelineStore.ts';

export function createStores(db: Database): Stores {
  const slices = new SliceStore(db.sqlite);
  const models = new ModelStore(db.sqlite);
  const modelFiles = new ModelFileStore(db.sqlite);
  const series = new SeriesStore(db.sqlite);
  const prints = new PrintStore(db.sqlite, slices, models, series);
  const timeline = new TimelineStore(db.sqlite, slices, models, prints);
  return { slices, models, modelFiles, prints, series, timeline };
}
