import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ModelSummary } from '../shared/types/ModelSummary.ts';
import { ReminderService } from '../server/reminders/ReminderService.ts';
import { byActivity } from '../web/src/modelOrder.ts';
import { json, makeApp } from './appHelpers.ts';
import { gcode, insertPrint, makeLibrary } from './library.ts';

const HOUR = 3600 * 1000;
const T0 = Date.parse('2026-12-10T08:00:00Z');

let lib: ReturnType<typeof makeLibrary>;
let app: ReturnType<typeof makeApp>;
let clock: number;

const get = async <T = any>(path: string): Promise<T> => {
  const res = await app.request(path);
  expect(res.status, path).toBe(200);
  return (await res.json()) as T;
};
const names = (items: any[]) => items.map((i) => `${i.type}:${i.type === 'print' ? i.print.slice.fileName : i.slice.fileName}`);
const sliceId = (name: string) => lib.stores.slices.linkStates().find((s) => s.file_name === name)!.id;

beforeEach(async () => {
  clock = T0;
  lib = makeLibrary({ now: () => clock });
  lib.write('31.04_Impresiones/nueva.gcode', gcode({ objects: ['nueva.stl'], slicedAt: '2026-12-09 at 10:00:00', salt: 'n' }));
  lib.write('31.09_Archivo/vieja.gcode', gcode({ objects: ['vieja.stl'], slicedAt: '2020-01-01 at 10:00:00', salt: 'v' }));
  lib.write('31.09_Archivo/impresa.gcode', gcode({ objects: ['impresa.stl'], slicedAt: '2020-02-01 at 10:00:00', salt: 'i' }));
  lib.write('31.09_ArchivoOtro/cerca.gcode', gcode({ objects: ['cerca.stl'], slicedAt: '2020-03-01 at 10:00:00', salt: 'c' }));
  await lib.scanner.scan();
  insertPrint(lib.db, { sliceId: sliceId('impresa.gcode'), startedAt: '2020-02-02T10:00:00', result: 'ok' });
  app = makeApp(lib);
});

afterEach(() => lib.cleanup());

describe('archived slices', () => {
  it('flags only slices inside an archive folder', async () => {
    expect((await get(`/api/slices/${sliceId('vieja.gcode')}`)).archived).toBe(true);
    expect((await get(`/api/slices/${sliceId('nueva.gcode')}`)).archived).toBe(false);
    expect((await get(`/api/slices/${sliceId('cerca.gcode')}`)).archived).toBe(false);
  });

  it('hides them from all and unprinted but keeps their prints', async () => {
    expect(names(await get('/api/timeline'))).toEqual(['slice:nueva.gcode', 'slice:cerca.gcode', 'print:impresa.gcode']);
    expect(names(await get('/api/timeline?kind=unprinted'))).toEqual(['slice:nueva.gcode', 'slice:cerca.gcode']);
  });

  it('lists them under slices and archived', async () => {
    expect(names(await get('/api/timeline?kind=slices'))).toEqual([
      'slice:nueva.gcode',
      'slice:cerca.gcode',
      'slice:impresa.gcode',
      'slice:vieja.gcode',
    ]);
    expect(names(await get('/api/timeline?kind=archived'))).toEqual(['slice:impresa.gcode', 'slice:vieja.gcode']);
    expect((await get<any[]>('/api/timeline?kind=archived'))[0].slice.archived).toBe(true);
  });

  it('applies the same rules to search', async () => {
    expect(names(await get('/api/timeline?q=vieja'))).toEqual([]);
    expect(names(await get('/api/timeline?kind=unprinted&q=vieja'))).toEqual([]);
    expect(names(await get('/api/timeline?kind=slices&q=vieja'))).toEqual(['slice:vieja.gcode']);
    expect(names(await get('/api/timeline?kind=archived&q=vieja'))).toEqual(['slice:vieja.gcode']);
    expect(names(await get('/api/timeline?kind=archived&q=nueva'))).toEqual([]);
    expect(names(await get('/api/timeline?q=impresa'))).toEqual(['print:impresa.gcode']);
  });

  it('is empty without archive folders', async () => {
    const plain = makeLibrary({}, []);
    try {
      plain.write('31.09_Archivo/vieja.gcode', gcode({ slicedAt: '2020-01-01 at 10:00:00' }));
      await plain.scanner.scan();
      const res = await makeApp(plain).request('/api/timeline?kind=unprinted');
      expect(names((await res.json()) as any[])).toEqual(['slice:vieja.gcode']);
      expect(await (await makeApp(plain).request('/api/timeline?kind=archived')).json()).toEqual([]);
    } finally {
      plain.cleanup();
    }
  });
});

describe('reminders for archived slices', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('never notifies them', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      calls.push(url);
      return new Response('ok');
    });
    const reminders = new ReminderService(lib.stores, { ntfyUrl: 'http://ntfy/', ntfyTopic: 't', ntfyToken: null, publicUrl: null, afterHours: 6, now: () => clock });
    await reminders.check();
    lib.write('31.09_Archivo/otra.gcode', gcode({ slicedAt: '2026-12-10 at 09:00:00', salt: 'o' }));
    lib.write('31.04_Impresiones/viva.gcode', gcode({ slicedAt: '2026-12-10 at 09:00:00', salt: 'x' }));
    clock = T0 + HOUR;
    await lib.scanner.scan();
    clock = T0 + 8 * HOUR;
    expect(await reminders.check()).toBe(1);
    expect(calls).toHaveLength(1);
  });
});

describe('archived models', () => {
  beforeEach(() => {
    lib.write('31.02_Print_Ready/Pieza/pieza.stl', 'solid');
    return lib.scanner.scan();
  });

  it('toggles and validates', async () => {
    const id = lib.stores.models.all().find((m) => m.name === 'Pieza')!.id;
    const put = (target: number, body: unknown) => app.request(`/api/models/${target}/archived`, json('PUT', body));
    expect((await get(`/api/models/${id}`)).archived).toBe(false);
    const res = await put(id, { archived: true });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id, archived: true });
    expect((await get<any[]>('/api/models')).find((m) => m.id === id).archived).toBe(true);
    expect(await (await put(id, { archived: false })).json()).toMatchObject({ archived: false });
    expect((await put(id, { archived: 'yes' })).status).toBe(400);
    expect((await put(id, {})).status).toBe(400);
    expect((await put(999999, { archived: true })).status).toBe(404);
    expect((await put(NaN, { archived: true })).status).toBe(404);
  });

  it('survives rescans, renames and a missing folder', async () => {
    const id = lib.stores.models.all().find((m) => m.name === 'Pieza')!.id;
    lib.stores.models.setArchived(id, true, '2026-12-11T10:00:00.000Z');
    await lib.scanner.scan();
    lib.write('31.02_Print_Ready/Pieza/otro.stl', 'solid otro');
    await lib.scanner.scan();
    lib.remove('31.02_Print_Ready/Pieza');
    await lib.scanner.scan();
    expect(lib.stores.models.row(id)!.archived_at).toBe('2026-12-11T10:00:00.000Z');
  });

  it('reports active slices and last activity without discarded or archived slices', async () => {
    lib.write('31.02_Print_Ready/Mixto/mixto.stl', 'solid');
    lib.write('31.04_Impresiones/Mixto_a.gcode', gcode({ objects: ['Mixto.stl'], slicedAt: '2026-11-01 at 10:00:00', salt: 'a' }));
    lib.write('31.04_Impresiones/Mixto_b.gcode', gcode({ objects: ['Mixto.stl'], slicedAt: '2026-11-05 at 10:00:00', salt: 'b' }));
    lib.write('31.09_Archivo/Mixto_c.gcode', gcode({ objects: ['Mixto.stl'], slicedAt: '2026-11-09 at 10:00:00', salt: 'c' }));
    await lib.scanner.scan();
    const model = () => lib.stores.models.list('Mixto').find((m) => m.name === 'Mixto')!;
    expect(model().sliceCount).toBe(3);
    expect(model().activeSliceCount).toBe(2);
    expect(model().lastActivityAt).toBe('2026-11-05T10:00:00');
    lib.stores.slices.setDiscarded(sliceId('Mixto_b.gcode'), true, '2026-12-01T00:00:00.000Z');
    expect(model().activeSliceCount).toBe(1);
    expect(model().lastActivityAt).toBe('2026-11-01T10:00:00');
  });
});

describe('byActivity', () => {
  const model = (name: string, extra: Partial<ModelSummary> = {}) => ({ name, archived: false, activeSliceCount: 0, lastActivityAt: null, ...extra }) as ModelSummary;

  it('ranks by last activity, then active slices, then name, with archived last', () => {
    const list = [
      model('Zeta'),
      model('Alfa'),
      model('OnlyOldSlices', { sliceCount: 3 } as Partial<ModelSummary>),
      model('Con laminado', { activeSliceCount: 1 }),
      model('Reciente', { lastActivityAt: '2026-12-01T10:00:00' }),
      model('Antiguo', { lastActivityAt: '2026-01-01T10:00:00' }),
      model('Archivado', { archived: true, lastActivityAt: '2026-12-11T10:00:00' }),
    ];
    expect(list.sort(byActivity).map((m) => m.name)).toEqual(['Reciente', 'Antiguo', 'Con laminado', 'Alfa', 'OnlyOldSlices', 'Zeta', 'Archivado']);
  });
});
