import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.ts';
import { gcode, insertPrint, makeLibrary } from './library.ts';

const fixture = (name: string) => readFileSync(join(import.meta.dirname, 'fixtures', name), 'utf8');

let lib: ReturnType<typeof makeLibrary>;
let app: ReturnType<typeof createApp>;
let ids: Record<string, number>;

const json = (method: string, body: unknown) => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

async function get<T = any>(path: string): Promise<T> {
  const res = await app.request(path);
  expect(res.status, path).toBe(200);
  return (await res.json()) as T;
}

beforeEach(async () => {
  lib = makeLibrary();
  lib.write('31.02_Print_Ready/Soporte de ventilador 30 mm/soporte-ventilador-30.stl', 'solid soporte');
  lib.write('31.02_Print_Ready/Soporte de ventilador 30 mm/notas.scad', 'cube();');
  lib.write('31.02_Print_Ready/Mercusys/obj_1_full plate v4.stl', 'solid mercusys');
  lib.write('31.04_Impresiones/soporte-ventilador-30_PLA_29m54s.gcode', fixture('orca-soporte-ventilador-30.gcode'));
  lib.write('31.04_Impresiones/MercusysSoporte.gcode', fixture('orca-mercusys-soporte.gcode'));
  lib.write('31.04_Impresiones/flowrate_0_PLA_1h18m.gcode', fixture('orca-flowrate-calibration.gcode'));
  lib.write('31.04_Impresiones/suelto.gcode', gcode({ objects: ['suelto.stl'], slicedAt: '2026-12-11 at 09:00:00' }));
  await lib.scanner.scan();

  const slice = (name: string) => lib.stores.slices.linkStates().find((s) => s.file_name === name)!.id;
  const model = (name: string) => lib.stores.models.all().find((m) => m.name === name)!.id;
  ids = {
    soporte: slice('soporte-ventilador-30_PLA_29m54s.gcode'),
    mercusys: slice('MercusysSoporte.gcode'),
    flowrate: slice('flowrate_0_PLA_1h18m.gcode'),
    suelto: slice('suelto.gcode'),
    soporteModel: model('Soporte de ventilador 30 mm'),
    mercusysModel: model('Mercusys'),
  };
  ids.series = Number(lib.db.sqlite.prepare("INSERT INTO series (name, goal) VALUES ('Soporte ventilador', 'Que encaje')").run().lastInsertRowid);
  ids.print1 = insertPrint(lib.db, { sliceId: ids.soporte, seriesId: ids.series, startedAt: '2026-11-14T13:00:00', result: 'failed', notes: 'Se despegó' });
  ids.print2 = insertPrint(lib.db, { sliceId: ids.soporte, seriesId: ids.series, startedAt: '2026-11-15T10:00:00', result: 'ok' });
  ids.print3 = insertPrint(lib.db, { sliceId: ids.mercusys, startedAt: '2026-11-28T09:00:00' });
  lib.db.sqlite
    .prepare("INSERT INTO print_photos (print_id, asset_id, taken_at, position) VALUES (?, 'b', NULL, 1), (?, 'a', '2026-11-15T11:00:00', 0)")
    .run(ids.print2, ids.print2);

  app = createApp({
    stores: lib.stores,
    libraryDir: lib.root,
    relink: () => lib.scanner.relink(),
    immich: null,
    immichPublicUrl: null,
    fileBrowserBaseUrl: 'http://nas.example/files',
    version: 'v0.2.0',
  });
});

afterEach(() => lib.cleanup());

describe('config', () => {
  it('reports the version, Immich and the file browser', async () => {
    expect(await get('/api/config')).toEqual({ immich: false, immichPublicUrl: null, fileBrowserBaseUrl: 'http://nas.example/files', version: 'v0.2.0' });
  });
});

describe('timeline', () => {
  const summary = (items: any[]) => items.map((i) => `${i.type}:${i.type === 'print' ? i.print.id : i.slice.fileName}`);

  it('shows prints and the slices without prints, newest first', async () => {
    const items = await get<any[]>('/api/timeline');
    expect(summary(items)).toEqual([
      'slice:suelto.gcode',
      'slice:flowrate_0_PLA_1h18m.gcode',
      `print:${ids.print3}`,
      `print:${ids.print2}`,
      `print:${ids.print1}`,
    ]);
    const print = items.find((i) => i.print?.id === ids.print2);
    expect(print.date).toBe('2026-11-15T10:00:00');
    expect(print.model).toEqual({ id: ids.soporteModel, name: 'Soporte de ventilador 30 mm', kind: 'model' });
    expect(print.print).toMatchObject({ result: 'ok', photoCount: 2, coverAssetId: 'a', series: { id: ids.series, name: 'Soporte ventilador' } });
    expect(print.slice).toMatchObject({ id: ids.soporte, totalGrams: 3.98, filamentTypes: ['PLA'], hasThumbnail: true, printCount: 2 });
  });

  it('filters by kind', async () => {
    expect(summary(await get('/api/timeline?kind=prints'))).toEqual([`print:${ids.print3}`, `print:${ids.print2}`, `print:${ids.print1}`]);
    expect(summary(await get('/api/timeline?kind=unprinted'))).toEqual(['slice:suelto.gcode', 'slice:flowrate_0_PLA_1h18m.gcode']);
    expect(summary(await get('/api/timeline?kind=slices'))).toHaveLength(4);
  });

  it('filters by result, model, series and calibration', async () => {
    expect(summary(await get('/api/timeline?result=failed'))).toEqual([`print:${ids.print1}`]);
    expect(summary(await get('/api/timeline?result=pending'))).toEqual([`print:${ids.print3}`]);
    expect(summary(await get(`/api/timeline?modelId=${ids.mercusysModel}`))).toEqual([`print:${ids.print3}`]);
    expect(summary(await get(`/api/timeline?seriesId=${ids.series}`))).toEqual([`print:${ids.print2}`, `print:${ids.print1}`]);
    expect(summary(await get('/api/timeline?calibration=1'))).toEqual(['slice:flowrate_0_PLA_1h18m.gcode']);
  });

  it('searches file names, objects, model names and print notes', async () => {
    expect(summary(await get('/api/timeline?q=suelto'))).toEqual(['slice:suelto.gcode']);
    expect(summary(await get('/api/timeline?q=HandsOnKatie'))).toEqual([`print:${ids.print3}`]);
    expect(summary(await get('/api/timeline?q=ventilador'))).toEqual([`print:${ids.print2}`, `print:${ids.print1}`]);
    expect(summary(await get('/api/timeline?q=despeg'))).toEqual([`print:${ids.print1}`]);
    expect(await get('/api/timeline?q=100%25')).toEqual([]);
  });

  it('toggles a slice as discarded and validates the body', async () => {
    const put = (id: number, body: unknown) => app.request(`/api/slices/${id}/discarded`, json('PUT', body));
    const res = await put(ids.suelto!, { discarded: true });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: ids.suelto, discarded: true });
    expect((await get(`/api/slices/${ids.suelto}`)).discarded).toBe(true);
    expect(await (await put(ids.suelto!, { discarded: false })).json()).toMatchObject({ discarded: false });
    expect((await put(ids.suelto!, { discarded: 'yes' })).status).toBe(400);
    expect((await put(ids.suelto!, {})).status).toBe(400);
    expect((await put(999999, { discarded: true })).status).toBe(404);
  });

  it('hides discarded slices from all and unprinted but not from slices and discarded', async () => {
    await app.request(`/api/slices/${ids.suelto}/discarded`, json('PUT', { discarded: true }));
    await app.request(`/api/slices/${ids.soporte}/discarded`, json('PUT', { discarded: true }));
    expect(summary(await get('/api/timeline'))).toEqual(['slice:flowrate_0_PLA_1h18m.gcode', `print:${ids.print3}`, `print:${ids.print2}`, `print:${ids.print1}`]);
    expect(summary(await get('/api/timeline?kind=unprinted'))).toEqual(['slice:flowrate_0_PLA_1h18m.gcode']);
    const slices = await get<any[]>('/api/timeline?kind=slices');
    expect(slices).toHaveLength(4);
    expect(slices.find((i) => i.slice.id === ids.suelto).slice.discarded).toBe(true);
    expect(summary(await get('/api/timeline?kind=discarded'))).toEqual(['slice:suelto.gcode', 'slice:soporte-ventilador-30_PLA_29m54s.gcode']);
    expect(summary(await get('/api/timeline?q=suelto'))).toEqual([]);
    expect(summary(await get('/api/timeline?kind=unprinted&q=suelto'))).toEqual([]);
    expect(summary(await get('/api/timeline?kind=slices&q=suelto'))).toEqual(['slice:suelto.gcode']);
    expect(summary(await get('/api/timeline?kind=discarded&q=suelto'))).toEqual(['slice:suelto.gcode']);
    expect(summary(await get('/api/timeline?q=ventilador'))).toEqual([`print:${ids.print2}`, `print:${ids.print1}`]);
    expect((await get<any[]>('/api/timeline?q=ventilador'))[0].print.slice.discarded).toBe(true);
  });

  it('pages with limit and before', async () => {
    expect(summary(await get('/api/timeline?limit=2'))).toEqual(['slice:suelto.gcode', 'slice:flowrate_0_PLA_1h18m.gcode']);
    expect(summary(await get('/api/timeline?limit=2&before=2026-12-08T20:08:30'))).toEqual([`print:${ids.print3}`, `print:${ids.print2}`]);
  });

  it.each(['kind=todo', 'result=bien', 'modelId=abc', 'limit=0', 'before=ayer'])('rejects %s', async (query) => {
    expect((await app.request(`/api/timeline?${query}`)).status).toBe(400);
  });
});

describe('slices', () => {
  it('returns every column but the thumbnail bytes, with its model and prints', async () => {
    const slice = await get(`/api/slices/${ids.soporte}`);
    expect(slice).toMatchObject({
      id: ids.soporte,
      fileName: 'soporte-ventilador-30_PLA_29m54s.gcode',
      slicedAt: '2026-11-14T12:23:55',
      slicedAtSource: 'header',
      slicer: 'OrcaSlicer',
      slicerVersion: '2.5.0',
      objects: ['soporte-ventilador-30.stl'],
      estimatedSeconds: 1794,
      hasThumbnail: true,
      thumbnailWidth: 300,
      thumbnailGenerated: false,
      modelLink: 'auto',
      modelLinkReason: 'object:soporte-ventilador-30.stl',
      isCalibration: false,
      model: { id: ids.soporteModel, sliceCount: 1, printCount: 2, fileCount: 2, viewableFileCount: 1, thumbnailSliceId: ids.soporte },
    });
    expect(slice.config.layer_height).toBe('0.2');
    expect(slice.prints.map((p: any) => p.id)).toEqual([ids.print2, ids.print1]);
    expect(slice).not.toHaveProperty('thumbnail');
    expect((await app.request('/api/slices/999')).status).toBe(404);
    expect((await app.request('/api/slices/abc')).status).toBe(404);
  });

  it('serves the thumbnail with an ETag', async () => {
    const res = await app.request(`/api/slices/${ids.soporte}/thumbnail`);
    expect(res.headers.get('content-type')).toBe('image/png');
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    const again = await app.request(`/api/slices/${ids.soporte}/thumbnail`, { headers: { 'if-none-match': res.headers.get('etag')! } });
    expect(again.status).toBe(304);
    expect((await app.request('/api/slices/999/thumbnail')).status).toBe(404);
  });

  it('serves a preview drawn from the toolpaths when the file has no thumbnail, with its own ETag', async () => {
    expect(await get(`/api/slices/${ids.suelto}`)).toMatchObject({ hasThumbnail: true, thumbnailGenerated: true, thumbnailWidth: 400 });
    const res = await app.request(`/api/slices/${ids.suelto}/thumbnail`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    expect(res.headers.get('etag')).toMatch(/^"[0-9a-f]{64}-r\d+"$/);
  });

  it('gives the same thumbnail version as the ETag everywhere, and a new one whenever the picture changes', async () => {
    const version = async () => {
      const res = await app.request(`/api/slices/${ids.soporte}/thumbnail`);
      const etag = res.headers.get('etag')!.slice(1, -1);
      const slice = await get(`/api/slices/${ids.soporte}`);
      const models = await get<any[]>('/api/models');
      const timeline = await get<any[]>('/api/timeline');
      expect([
        slice.thumbnailVersion,
        slice.model.thumbnailVersion,
        slice.prints[0].slice.thumbnailVersion,
        models.find((m) => m.id === ids.soporteModel).thumbnailVersion,
        timeline.find((i) => i.print?.id === ids.print2).slice.thumbnailVersion,
      ]).toEqual(Array(5).fill(etag));
      expect((await app.request(`/api/slices/${ids.soporte}/thumbnail?v=${etag}`)).status).toBe(200);
      return etag;
    };
    const drawn = { width: 1, height: 1, png: Buffer.from([1]) };
    const embedded = await version();
    lib.stores.slices.setRenderedThumbnail(ids.soporte!, drawn, 1);
    const replaced = await version();
    lib.stores.slices.setRenderedThumbnail(ids.soporte!, drawn, 2);
    expect(new Set([embedded, replaced, await version()]).size).toBe(3);

    lib.stores.slices.setRenderedThumbnail(ids.soporte!, null, 3);
    expect(await get(`/api/slices/${ids.soporte}`)).toMatchObject({ hasThumbnail: false, thumbnailVersion: null, model: { thumbnailSliceId: null, thumbnailVersion: null } });
  });

  it('serves the G-code and answers 404 once it is gone', async () => {
    const res = await app.request(`/api/slices/${ids.suelto}/file`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('; printing object suelto.stl');
    lib.remove('31.04_Impresiones/suelto.gcode');
    const gone = await app.request(`/api/slices/${ids.suelto}/file`);
    expect(gone.status).toBe(404);
    expect((await gone.json()).error).toContain('biblioteca');
  });

  it('diffs the config of two slices', async () => {
    const diff = await get(`/api/slices/${ids.soporte}/diff/${ids.mercusys}`);
    expect(diff.sameCount).toBeGreaterThan(100);
    expect(diff.changed.length + diff.profiles.length).toBeGreaterThan(0);
    expect((await app.request(`/api/slices/${ids.soporte}/diff/999`)).status).toBe(404);
  });

  it('links a slice by hand and goes back to the automatic link', async () => {
    const manual = await (await app.request(`/api/slices/${ids.soporte}/model`, json('PUT', { modelId: ids.mercusysModel }))).json();
    expect(manual).toMatchObject({ modelId: ids.mercusysModel, modelLink: 'manual', modelLinkReason: null, model: { id: ids.mercusysModel } });
    lib.scanner.relink();
    expect((await get(`/api/slices/${ids.soporte}`)).modelLink).toBe('manual');

    const auto = await (await app.request(`/api/slices/${ids.soporte}/model`, json('PUT', { modelId: null }))).json();
    expect(auto).toMatchObject({ modelId: ids.soporteModel, modelLink: 'auto' });

    expect((await app.request(`/api/slices/${ids.soporte}/model`, json('PUT', { modelId: 999 }))).status).toBe(400);
    expect((await app.request(`/api/slices/${ids.soporte}/model`, json('PUT', {}))).status).toBe(400);
    expect((await app.request('/api/slices/999/model', json('PUT', { modelId: null }))).status).toBe(404);
  });
});

describe('models', () => {
  it('lists and searches models', async () => {
    const all = await get<any[]>('/api/models');
    expect(all.map((m) => m.name)).toEqual(['Mercusys', 'Soporte de ventilador 30 mm']);
    expect((await get<any[]>('/api/models?q=notas')).map((m) => m.name)).toEqual(['Soporte de ventilador 30 mm']);
  });

  it('returns a model with its files, slices and prints', async () => {
    const model = await get(`/api/models/${ids.soporteModel}`);
    expect(model).toMatchObject({ name: 'Soporte de ventilador 30 mm', folder: '31.02_Print_Ready/Soporte de ventilador 30 mm', notes: '', tags: [] });
    expect(model.files.map((f: any) => [f.fileName, f.ext, f.viewable])).toEqual([
      ['notas.scad', 'scad', false],
      ['soporte-ventilador-30.stl', 'stl', true],
    ]);
    expect(model.slices.map((s: any) => s.id)).toEqual([ids.soporte]);
    expect(model.prints.map((p: any) => p.id)).toEqual([ids.print2, ids.print1]);
    expect((await app.request('/api/models/999')).status).toBe(404);
  });

  it('serves model files', async () => {
    const model = await get(`/api/models/${ids.soporteModel}`);
    const stl = model.files.find((f: any) => f.ext === 'stl');
    const res = await app.request(`/api/model-files/${stl.id}/file`);
    expect(res.headers.get('content-type')).toBe('model/stl');
    expect(await res.text()).toBe('solid soporte');
  });
});

describe('prints and series', () => {
  it('returns a print with its photos in order', async () => {
    const print = await get(`/api/prints/${ids.print2}`);
    expect(print).toMatchObject({ id: ids.print2, result: 'ok', defects: [], calibration: null, conclusion: '', sliceId: ids.soporte });
    expect(print.photos).toEqual([
      { assetId: 'a', takenAt: '2026-11-15T11:00:00', position: 0 },
      { assetId: 'b', takenAt: null, position: 1 },
    ]);
    expect((await app.request('/api/prints/999')).status).toBe(404);
  });

  it('lists series and returns one with its prints oldest first', async () => {
    expect(await get('/api/series')).toMatchObject([{ id: ids.series, name: 'Soporte ventilador', printCount: 2, lastPrintAt: '2026-11-15T10:00:00' }]);
    const series = await get(`/api/series/${ids.series}`);
    expect(series).toMatchObject({ goal: 'Que encaje', conclusion: '' });
    expect(series.prints.map((p: any) => [p.id, p.slice.layerHeight])).toEqual([
      [ids.print1, 0.2],
      [ids.print2, 0.2],
    ]);
  });

  it('returns JSON 404 for unknown API routes', async () => {
    const res = await app.request('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'No existe' });
  });
});
