import { createApp } from '../server/app.ts';
import type { ImmichClient } from '../server/immich/ImmichClient.ts';
import type { makeLibrary } from './library.ts';

export const json = (method: string, body: unknown) => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export function makeApp(lib: ReturnType<typeof makeLibrary>, immich: Partial<ImmichClient> | null = null) {
  return createApp({
    stores: lib.stores,
    libraryDir: lib.root,
    relink: () => lib.scanner.relink(),
    immich: immich as ImmichClient | null,
    immichPublicUrl: null,
    fileBrowserBaseUrl: null,
    version: 'test',
  });
}

export const printBody = (overrides: Record<string, unknown> = {}) => ({
  sliceId: null,
  modelId: null,
  seriesId: null,
  spoolId: null,
  startedAt: '2026-12-01T10:00:00',
  result: null,
  defects: [],
  rating: null,
  gramsUsed: null,
  notes: '',
  conclusion: '',
  calibration: null,
  ...overrides,
});

export const spoolBody = (overrides: Record<string, unknown> = {}) => ({
  brand: 'Sunlu',
  material: 'PLA',
  color: 'Negro',
  colorHex: '#111111',
  initialGrams: 1000,
  spoolWeightGrams: 200,
  price: 20,
  purchasedOn: '2026-11-01',
  notes: '',
  archived: false,
  ...overrides,
});
