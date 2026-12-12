import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { json, makeApp, printBody, spoolBody } from './appHelpers.ts';
import { gcode, makeLibrary } from './library.ts';

let lib: ReturnType<typeof makeLibrary>;
let app: ReturnType<typeof makeApp>;
let slice: number;

async function create(path: string, body: unknown) {
  return (await app.request(path, json('POST', body))).json();
}

beforeEach(async () => {
  lib = makeLibrary();
  lib.write('31.04_Impresiones/pieza_PLA_10m.gcode', gcode({ objects: ['pieza.stl'], grams: 50 }));
  await lib.scanner.scan();
  slice = lib.stores.slices.linkStates()[0]!.id;
  app = makeApp(lib);
});

afterEach(() => lib.cleanup());

describe('filament', () => {
  it('computes remaining grams, usage and cost on a known dataset', async () => {
    const a = await create('/api/spools', spoolBody({ initialGrams: 1000, price: 20 }));
    const b = await create('/api/spools', spoolBody({ brand: 'Otra', initialGrams: 500, price: null, archived: true }));
    await create('/api/prints', printBody({ sliceId: slice, spoolId: a.id, result: 'ok' }));
    await create('/api/prints', printBody({ sliceId: slice, spoolId: a.id, result: 'failed', gramsUsed: 10, startedAt: '2026-12-02T10:00:00' }));
    await create('/api/prints', printBody({ spoolId: b.id, result: 'ok', gramsUsed: 125 }));
    await create('/api/prints', printBody({ sliceId: slice, startedAt: '2026-12-03T10:00:00' }));

    const spools = await (await app.request('/api/spools')).json();
    expect(spools.map((s: { id: number }) => s.id)).toEqual([a.id, b.id]);
    expect(spools[0]).toMatchObject({ remainingGrams: 940, percentUsed: 6, printCount: 2 });
    expect(spools[1]).toMatchObject({ remainingGrams: 375, percentUsed: 25, printCount: 1, archived: true });

    const detail = await (await app.request(`/api/spools/${a.id}`)).json();
    expect(detail.usage).toMatchObject({ totalGrams: 60, totalCost: 1.2, prints: 2, wastedGrams: 10, wastedCost: 0.2 });
    expect(detail.usage.gramsByResult).toEqual({ ok: 50, partial: 0, failed: 10, pending: 0 });
    expect(detail.prints.map((p: { startedAt: string }) => p.startedAt)).toEqual(['2026-12-02T10:00:00', '2026-12-01T10:00:00']);

    const usage = await (await app.request('/api/filament/usage')).json();
    expect(usage.overall).toMatchObject({ totalGrams: 235, prints: 4 });
    expect(usage.unassignedGrams).toBe(50);
    expect(usage.unassignedPrints).toBe(1);
    expect(usage.perSpool).toHaveLength(2);
  });

  it('answers 404 for an unknown spool and an empty usage without data', async () => {
    expect((await app.request('/api/spools/9')).status).toBe(404);
    const usage = await (await app.request('/api/filament/usage')).json();
    expect(usage).toMatchObject({ overall: { totalGrams: 0, prints: 0 }, perSpool: [], unassignedGrams: 0 });
  });

  it('lists calibration prints newest first with their parameters', async () => {
    const calibration = { parameter: 'flow', from: 0.9, to: 1.1, chosen: 0.97, unit: null };
    await create('/api/prints', printBody({ sliceId: slice, calibration, startedAt: '2026-12-01T10:00:00' }));
    await create('/api/prints', printBody({ sliceId: slice, startedAt: '2026-12-02T10:00:00' }));
    await create('/api/prints', printBody({ sliceId: slice, calibration: { ...calibration, parameter: 'pa', chosen: 0.04 }, startedAt: '2026-12-03T10:00:00' }));

    const entries = await (await app.request('/api/calibrations')).json();
    expect(entries.map((e: { calibration: { parameter: string } }) => e.calibration.parameter)).toEqual(['pa', 'flow']);
    expect(entries[1].calibration).toEqual(calibration);
    expect(entries[1].print.startedAt).toBe('2026-12-01T10:00:00');
  });
});
