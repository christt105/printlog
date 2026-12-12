import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { json, makeApp, printBody, spoolBody } from './appHelpers.ts';
import { gcode, makeLibrary } from './library.ts';

let lib: ReturnType<typeof makeLibrary>;
let app: ReturnType<typeof makeApp>;
let sliceId: number;

const send = async (path: string, method: string, body?: unknown) => app.request(path, body === undefined ? { method } : json(method, body));

beforeEach(async () => {
  lib = makeLibrary();
  lib.write('31.02_Print_Ready/Caja/caja.stl', 'solid caja');
  lib.write('31.04_Impresiones/caja_PLA_10m.gcode', gcode({ objects: ['caja.stl'], grams: 12 }));
  await lib.scanner.scan();
  sliceId = lib.stores.slices.linkStates()[0]!.id;
  app = makeApp(lib);
});

afterEach(() => lib.cleanup());

describe('prints', () => {
  it('creates a print with a short code and returns the detail', async () => {
    const res = await send('/api/prints', 'POST', printBody({ sliceId, startedAt: '2026-12-01T10:00', result: 'ok', defects: ['stringing', 'stringing'], rating: 4 }));
    expect(res.status).toBe(201);
    const print = await res.json();
    expect(print).toMatchObject({ sliceId, startedAt: '2026-12-01T10:00:00', result: 'ok', defects: ['stringing'], rating: 4, gramsUsed: null, photos: [], spool: null });
    expect(print.code).toMatch(/^[A-HJKMNP-Z2-9]{4}$/);
    expect(print.model.name).toBe('Caja');
  });

  it('generates distinct codes', async () => {
    const codes = new Set<string>();
    for (let i = 0; i < 30; i++) codes.add((await (await send('/api/prints', 'POST', printBody())).json()).code);
    expect(codes.size).toBe(30);
  });

  it('keeps gramsUsed null so the slice estimate counts', async () => {
    const print = await (await send('/api/prints', 'POST', printBody({ sliceId }))).json();
    expect(print.gramsUsed).toBeNull();
    const usage = await (await app.request('/api/filament/usage')).json();
    expect(usage.overall.totalGrams).toBe(12);
  });

  it('ignores the model when a slice is given and keeps it otherwise', async () => {
    const modelId = lib.stores.models.all()[0]!.id;
    const manual = lib.stores.models.createManual({ name: 'Manual', notes: '', sourceUrl: null, author: null, license: null, tags: [], status: null });
    const withSlice = await (await send('/api/prints', 'POST', printBody({ sliceId, modelId: manual }))).json();
    expect(withSlice.model.id).toBe(modelId);
    const without = await (await send('/api/prints', 'POST', printBody({ modelId: manual }))).json();
    expect(without.model.id).toBe(manual);
  });

  it.each([
    [{ startedAt: 'ayer' }, 'Fecha de inicio inválida'],
    [{ startedAt: '2026-02-31T10:00:00' }, 'Fecha de inicio inválida'],
    [{ result: 'genial' }, 'Resultado inválido'],
    [{ defects: ['nope'] }, 'Defectos inválidos'],
    [{ rating: 6 }, 'Valoración inválida'],
    [{ gramsUsed: -1 }, 'Gramos inválidos'],
    [{ sliceId: 999 }, 'Laminado inválido'],
    [{ modelId: 999 }, 'Modelo inválido'],
    [{ seriesId: 999 }, 'Serie inválida'],
    [{ spoolId: 999 }, 'Bobina inválida'],
    [{ calibration: { parameter: '' } }, 'Calibración inválida'],
  ])('rejects %j', async (override, error) => {
    const res = await send('/api/prints', 'POST', printBody(override));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error });
  });

  it('rejects a body that is not JSON', async () => {
    const res = await app.request('/api/prints', { method: 'POST', body: 'x' });
    expect(res.status).toBe(400);
  });

  it('updates and deletes, answering 404 for unknown prints', async () => {
    const created = await (await send('/api/prints', 'POST', printBody({ sliceId }))).json();
    const calibration = { parameter: 'flow', from: 0.9, to: 1.1, chosen: 0.98, unit: null };
    const updated = await (await send(`/api/prints/${created.id}`, 'PUT', printBody({ sliceId, result: 'partial', conclusion: 'Mejor', calibration }))).json();
    expect(updated).toMatchObject({ id: created.id, code: created.code, result: 'partial', conclusion: 'Mejor', calibration });
    expect((await send('/api/prints/999', 'PUT', printBody())).status).toBe(404);
    expect((await send(`/api/prints/${created.id}`, 'DELETE')).status).toBe(204);
    expect((await app.request(`/api/prints/${created.id}`)).status).toBe(404);
    expect((await send(`/api/prints/${created.id}`, 'DELETE')).status).toBe(404);
  });

  it('stores photos in order and drops them with the print', async () => {
    const created = await (await send('/api/prints', 'POST', printBody())).json();
    const a = 'a9676bdd-2519-430d-aca2-52e594cb6e81';
    const b = 'b9676bdd-2519-430d-aca2-52e594cb6e81';
    const res = await send(`/api/prints/${created.id}/photos`, 'PUT', { assetIds: [b, a, b] });
    expect((await res.json()).photos.map((p: { assetId: string }) => p.assetId)).toEqual([b, a]);
    expect((await send(`/api/prints/${created.id}/photos`, 'PUT', { assetIds: ['no'] })).status).toBe(400);
    expect((await send('/api/prints/999/photos', 'PUT', { assetIds: [] })).status).toBe(404);
    await send(`/api/prints/${created.id}`, 'DELETE');
    expect(lib.db.sqlite.prepare('SELECT COUNT(*) AS n FROM print_photos').get()).toEqual({ n: 0 });
  });
});

describe('series', () => {
  it('creates, edits and lists series and unlinks prints on delete', async () => {
    const res = await send('/api/series', 'POST', { name: 'Calibración de flujo', goal: 'Afinar', conclusion: '' });
    expect(res.status).toBe(201);
    const series = await res.json();
    expect(series).toMatchObject({ name: 'Calibración de flujo', goal: 'Afinar', printCount: 0, prints: [] });
    const print = await (await send('/api/prints', 'POST', printBody({ seriesId: series.id }))).json();
    expect(print.series).toEqual({ id: series.id, name: 'Calibración de flujo' });
    const updated = await (await send(`/api/series/${series.id}`, 'PUT', { name: 'Flujo', goal: 'Afinar', conclusion: 'Listo' })).json();
    expect(updated).toMatchObject({ name: 'Flujo', conclusion: 'Listo', printCount: 1 });
    expect((await send(`/api/series/${series.id}`, 'DELETE')).status).toBe(204);
    expect((await (await app.request(`/api/prints/${print.id}`)).json()).series).toBeNull();
    expect(await (await app.request('/api/series')).json()).toEqual([]);
  });

  it('validates the name and the id', async () => {
    expect((await send('/api/series', 'POST', { name: '  ' })).status).toBe(400);
    expect((await send('/api/series/9', 'PUT', { name: 'x' })).status).toBe(404);
    expect((await send('/api/series/9', 'DELETE')).status).toBe(404);
  });
});

describe('spools', () => {
  it('creates, edits and deletes spools, unlinking their prints', async () => {
    const res = await send('/api/spools', 'POST', spoolBody({ colorHex: '#AABBCC' }));
    expect(res.status).toBe(201);
    const spool = await res.json();
    expect(spool).toMatchObject({ material: 'PLA', colorHex: '#aabbcc', archived: false, prints: [], usage: { totalGrams: 0, remainingGrams: 1000 } });
    const print = await (await send('/api/prints', 'POST', printBody({ spoolId: spool.id }))).json();
    expect(print.spool).toEqual({ id: spool.id, brand: 'Sunlu', material: 'PLA', color: 'Negro', colorHex: '#aabbcc' });
    const edited = await (await send(`/api/spools/${spool.id}`, 'PUT', spoolBody({ archived: true, price: null }))).json();
    expect(edited).toMatchObject({ archived: true, price: null });
    expect((await send(`/api/spools/${spool.id}`, 'DELETE')).status).toBe(204);
    expect((await (await app.request(`/api/prints/${print.id}`)).json()).spool).toBeNull();
    expect((await send(`/api/spools/${spool.id}`, 'DELETE')).status).toBe(404);
  });

  it.each([
    [{ material: '' }, 'Falta el material'],
    [{ initialGrams: 0 }, 'Gramos iniciales inválidos'],
    [{ colorHex: 'rojo' }, 'Color inválido'],
    [{ price: -3 }, 'Precio inválido'],
    [{ purchasedOn: '2026-13-01' }, 'Fecha de compra inválida'],
  ])('rejects %j', async (override, error) => {
    const res = await send('/api/spools', 'POST', spoolBody(override));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error });
  });
});

describe('models', () => {
  const body = { name: ' Caja a mano ', notes: 'Notas', sourceUrl: 'https://example.com/m', author: 'Yo', license: 'CC0', tags: ['a', 'a', ' b '], status: 'Idea' };

  it('creates a manual model and renames it', async () => {
    const res = await send('/api/models', 'POST', body);
    expect(res.status).toBe(201);
    const model = await res.json();
    expect(model).toMatchObject({ name: 'Caja a mano', folder: null, tags: ['a', 'b'], status: 'Idea' });
    const renamed = await (await send(`/api/models/${model.id}`, 'PUT', { ...body, name: 'Otro nombre' })).json();
    expect(renamed.name).toBe('Otro nombre');
    const detail = await (await app.request(`/api/models/${model.id}`)).json();
    expect(detail).toMatchObject({ notes: 'Notas', sourceUrl: 'https://example.com/m', author: 'Yo', license: 'CC0' });
  });

  it('renames and edits folder models, keeping the name when none is sent', async () => {
    const folderModel = lib.stores.models.all().find((m) => m.folder !== null)!;
    const res = await send(`/api/models/${folderModel.id}`, 'PUT', { ...body, name: ' Nuevo nombre ', status: 'Impreso' });
    expect(await res.json()).toMatchObject({ name: 'Nuevo nombre', status: 'Impreso', tags: ['a', 'b'] });
    expect((await send(`/api/models/${folderModel.id}`, 'PUT', { notes: 'solo notas' })).status).toBe(200);
    expect(lib.stores.models.row(folderModel.id)!.name).toBe('Nuevo nombre');
    const blank = await send(`/api/models/${folderModel.id}`, 'PUT', { ...body, name: '  ' });
    expect((await blank.json()).name).toBe('Nuevo nombre');
  });

  it('validates input', async () => {
    expect((await send('/api/models', 'POST', { notes: '' })).status).toBe(400);
    expect((await send('/api/models', 'POST', { name: 'x', sourceUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect((await send('/api/models', 'POST', { name: 'x', tags: [1] })).status).toBe(400);
    expect((await send('/api/models/999', 'PUT', { name: 'x' })).status).toBe(404);
  });
});

describe('events and the timeline', () => {
  const event = { occurredAt: '2026-12-02T09:30', kind: 'maintenance', title: 'Limpiar boquilla', notes: '' };

  it('runs the CRUD', async () => {
    const res = await send('/api/events', 'POST', event);
    expect(res.status).toBe(201);
    const created = await res.json();
    expect(created).toMatchObject({ occurredAt: '2026-12-02T09:30:00', kind: 'maintenance', title: 'Limpiar boquilla' });
    const updated = await (await send(`/api/events/${created.id}`, 'PUT', { ...event, kind: 'mod', title: 'Ventilador' })).json();
    expect(updated).toMatchObject({ kind: 'mod', title: 'Ventilador' });
    expect(await (await app.request('/api/events')).json()).toHaveLength(1);
    expect((await send(`/api/events/${created.id}`, 'DELETE')).status).toBe(204);
    expect((await app.request(`/api/events/${created.id}`)).status).toBe(404);
  });

  it.each([
    [{ kind: 'otra' }, 'Tipo inválido'],
    [{ title: ' ' }, 'Falta el título'],
    [{ occurredAt: 'hoy' }, 'Fecha inválida'],
  ])('rejects %j', async (override, error) => {
    const res = await send('/api/events', 'POST', { ...event, ...override });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error });
  });

  it('merges events into the timeline and filters them', async () => {
    await send('/api/events', 'POST', event);
    await send('/api/prints', 'POST', printBody({ startedAt: '2026-12-03T10:00:00' }));
    const all = await (await app.request('/api/timeline')).json();
    expect(all.map((i: { type: string }) => i.type)).toEqual(['print', 'event', 'slice']);
    expect(all[1].event.title).toBe('Limpiar boquilla');
    const only = await (await app.request('/api/timeline?kind=events')).json();
    expect(only.map((i: { type: string }) => i.type)).toEqual(['event']);
    const prints = await (await app.request('/api/timeline?kind=prints')).json();
    expect(prints.every((i: { type: string }) => i.type === 'print')).toBe(true);
    const searched = await (await app.request('/api/timeline?q=boquilla')).json();
    expect(searched.map((i: { type: string }) => i.type)).toEqual(['event']);
    const filtered = await (await app.request('/api/timeline?result=ok')).json();
    expect(filtered).toEqual([]);
    expect((await app.request('/api/timeline?before=2026-12-02')).status).toBe(200);
  });
});
