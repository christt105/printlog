import { utimesSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseGcode } from '../server/gcode/parseGcode.ts';
import { PREVIEW_VERSION } from '../server/preview/renderGcodePreview.ts';
import { encodePng } from '../server/preview/encodePng.ts';
import { decodePng } from './decodePng.ts';
import { cubeGcode, gcode, insertPrint, makeLibrary } from './library.ts';

type Library = ReturnType<typeof makeLibrary>;

let lib: Library;

beforeEach(() => {
  lib = makeLibrary();
});

afterEach(() => lib.cleanup());

const sliceRows = () =>
  lib.db.sqlite.prepare('SELECT id, path, file_name, model_id, model_link, model_link_reason, missing_since, is_calibration, sliced_at, sliced_at_source FROM slices ORDER BY id').all() as unknown as {
    id: number;
    path: string;
    file_name: string;
    model_id: number | null;
    model_link: string;
    model_link_reason: string | null;
    missing_since: string | null;
    is_calibration: number;
    sliced_at: string;
    sliced_at_source: string;
  }[];

const modelByName = (name: string) => lib.stores.models.all().find((m) => m.name === name);

describe('library scanner', () => {
  it('indexes slices and models and does nothing on an unchanged rescan', async () => {
    lib.write('31.02_Print_Ready/Soporte ventilador/soporte-ventilador-30.stl', 'solid a');
    lib.write('31.02_Print_Ready/Soporte ventilador/fuente.FCStd', 'cad');
    lib.write('31.01_Source/pieza.stl', 'solid b');
    lib.write('31.01_Source/pieza.blend', 'blend');
    lib.write('31.04_Impresiones/soporte-ventilador-30_PLA_29m54s.gcode', gcode({ objects: ['soporte-ventilador-30.stl'] }));
    lib.write('31.04_Impresiones/.papelera/old.gcode', gcode({ salt: 'hidden' }));

    const first = await lib.scanner.scan();
    expect(first).toMatchObject({ gcodes: 1, modelFiles: 3, newSlices: 1, newModelFiles: 3, newModels: 2, hashed: 4, linkChanges: 1 });
    expect(lib.stores.models.all().map((m) => [m.folder, m.name]).sort()).toEqual([
      ['31.01_Source/pieza.stl', 'pieza'],
      ['31.02_Print_Ready/Soporte ventilador', 'Soporte ventilador'],
    ]);
    const [slice] = sliceRows();
    expect(slice).toMatchObject({
      file_name: 'soporte-ventilador-30_PLA_29m54s.gcode',
      model_id: modelByName('Soporte ventilador')!.id,
      model_link: 'auto',
      model_link_reason: 'object:soporte-ventilador-30.stl',
      sliced_at: '2026-11-14T12:00:00',
      sliced_at_source: 'header',
    });

    const before = JSON.stringify(sliceRows());
    const second = await lib.scanner.scan();
    expect(second).toMatchObject({ hashed: 0, newSlices: 0, movedSlices: 0, missingSlices: 0, newModelFiles: 0, newModels: 0, linkChanges: 0 });
    expect(JSON.stringify(sliceRows())).toBe(before);
  });

  it('keeps the slice id and its prints when a G-code is renamed or moved', async () => {
    lib.write('31.04_Impresiones/pieza.gcode', gcode({ salt: '1' }));
    await lib.scanner.scan();
    const [slice] = sliceRows();
    const printId = insertPrint(lib.db, { sliceId: slice!.id, startedAt: '2026-11-14T13:00:00', result: 'ok' });

    lib.rename('31.04_Impresiones/pieza.gcode', '31.04_Impresiones/pieza-buena.gcode');
    expect(await lib.scanner.scan()).toMatchObject({ movedSlices: 1, newSlices: 0, missingSlices: 0 });
    lib.rename('31.04_Impresiones/pieza-buena.gcode', '31.04_Impresiones/2026-11-14 Pieza/pieza-buena.gcode');
    expect(await lib.scanner.scan()).toMatchObject({ movedSlices: 1, newSlices: 0, missingSlices: 0 });

    const rows = sliceRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: slice!.id, path: '31.04_Impresiones/2026-11-14 Pieza/pieza-buena.gcode', file_name: 'pieza-buena.gcode', missing_since: null });
    expect(lib.stores.prints.detail(printId)!.sliceId).toBe(slice!.id);
  });

  it('keeps the discarded flag across rescans, renames and moves', async () => {
    lib.write('31.04_Impresiones/pieza.gcode', gcode({ salt: '1' }));
    await lib.scanner.scan();
    const [slice] = sliceRows();
    lib.stores.slices.setDiscarded(slice!.id, true, '2026-12-11T10:00:00.000Z');
    await lib.scanner.scan();
    lib.rename('31.04_Impresiones/pieza.gcode', '31.04_Impresiones/otra/pieza-v2.gcode');
    expect(await lib.scanner.scan()).toMatchObject({ movedSlices: 1, newSlices: 0 });
    lib.write('31.04_Impresiones/otra/pieza-v2.gcode', gcode({ salt: '1' }));
    await lib.scanner.scan();
    expect(lib.stores.slices.row(slice!.id)!.discarded_at).toBe('2026-12-11T10:00:00.000Z');
  });

  it('flags a vanished G-code as missing and clears the flag when it comes back', async () => {
    const content = gcode({ salt: 'x' });
    lib.write('31.04_Impresiones/x.gcode', content);
    lib.write('31.04_Impresiones/stays.gcode', gcode({ salt: 'stays' }));
    await lib.scanner.scan();
    lib.remove('31.04_Impresiones/x.gcode');
    expect(await lib.scanner.scan()).toMatchObject({ missingSlices: 1 });
    expect(sliceRows().find((s) => s.file_name === 'x.gcode')!.missing_since).not.toBeNull();
    expect(await lib.scanner.scan()).toMatchObject({ missingSlices: 0 });

    lib.write('31.04_Impresiones/otra carpeta/x.gcode', content);
    expect(await lib.scanner.scan()).toMatchObject({ movedSlices: 1, newSlices: 0 });
    expect(sliceRows().map((s) => [s.path, s.missing_since]).sort()).toEqual([
      ['31.04_Impresiones/otra carpeta/x.gcode', null],
      ['31.04_Impresiones/stays.gcode', null],
    ]);
  });

  it('indexes a copy of the same G-code once and does not hash it again', async () => {
    const content = gcode({ salt: 'dup' });
    lib.write('31.04_Impresiones/a.gcode', content);
    lib.write('31.04_Impresiones/2026-11-27 Copia/a.gcode', content);
    const first = await lib.scanner.scan();
    expect(first).toMatchObject({ newSlices: 1, duplicateGcodes: 1, hashed: 2 });
    expect(await lib.scanner.scan()).toMatchObject({ newSlices: 0, duplicateGcodes: 1, hashed: 0, missingSlices: 0 });
    expect(sliceRows()).toHaveLength(1);

    const original = sliceRows()[0]!.path;
    const copy = original === '31.04_Impresiones/a.gcode' ? '31.04_Impresiones/2026-11-27 Copia/a.gcode' : '31.04_Impresiones/a.gcode';
    lib.remove(original);
    expect(await lib.scanner.scan()).toMatchObject({ movedSlices: 1, missingSlices: 0, hashed: 0 });
    expect(sliceRows()).toMatchObject([{ path: copy, missing_since: null }]);
  });

  it('indexes a G-code whose content changed in place as a new slice and keeps the old one as missing', async () => {
    lib.write('31.04_Impresiones/p.gcode', gcode({ salt: 'v1' }));
    await lib.scanner.scan();
    lib.write('31.04_Impresiones/p.gcode', gcode({ salt: 'v2 with more bytes' }));
    expect(await lib.scanner.scan()).toMatchObject({ newSlices: 1, missingSlices: 1 });
    const rows = sliceRows();
    expect(rows.map((r) => r.missing_since === null)).toEqual([false, true]);
  });

  it('falls back to the file mtime in local time when the header has no date', async () => {
    lib.write('31.04_Impresiones/cura.gcode', gcode({ slicedAt: null }));
    utimesSync(join(lib.root, '31.04_Impresiones/cura.gcode'), new Date('2026-07-01T10:00:00Z'), new Date('2026-07-01T10:00:00Z'));
    await lib.scanner.scan();
    expect(sliceRows()[0]).toMatchObject({ sliced_at: '2026-07-01T12:00:00', sliced_at_source: 'mtime' });
  });

  it('waits until a new file keeps its size and mtime for STABLE_SECONDS', async () => {
    let now = Date.parse('2026-11-14T12:00:00Z');
    lib.cleanup();
    lib = makeLibrary({ stableSeconds: 60, now: () => now });
    lib.write('31.04_Impresiones/copiando.gcode', gcode({ salt: 'copy' }));
    expect(await lib.scanner.scan()).toMatchObject({ newSlices: 0, pending: 1, hashed: 0 });
    now += 30_000;
    expect(await lib.scanner.scan()).toMatchObject({ newSlices: 0, pending: 1 });
    lib.write('31.04_Impresiones/copiando.gcode', gcode({ salt: 'copy, now complete' }));
    now += 40_000;
    expect(await lib.scanner.scan()).toMatchObject({ newSlices: 0, pending: 1 });
    now += 61_000;
    expect(await lib.scanner.scan()).toMatchObject({ newSlices: 1, pending: 0, hashed: 1 });
  });

  it('indexes a file on sight when it was last modified longer ago than STABLE_SECONDS', async () => {
    const now = Date.parse('2026-12-12T01:00:00Z');
    lib.cleanup();
    lib = makeLibrary({ stableSeconds: 60, now: () => now });
    lib.write('31.04_Impresiones/viejo.gcode', gcode({ salt: 'old' }));
    const old = new Date('2026-11-14T12:00:00Z');
    utimesSync(join(lib.root, '31.04_Impresiones/viejo.gcode'), old, old);
    expect(await lib.scanner.scan()).toMatchObject({ newSlices: 1, pending: 0, hashed: 1 });
  });

  it('does not flag anything missing when the library looks empty, as an unmounted share would', async () => {
    lib.write('31.04_Impresiones/x.gcode', gcode());
    await lib.scanner.scan();
    lib.remove('31.04_Impresiones');
    expect(await lib.scanner.scan()).toMatchObject({ complete: false, missingSlices: 0 });
    expect(sliceRows()[0]!.missing_since).toBeNull();
  });

  it('refuses to scan when the library root is not there, so nothing gets flagged missing', async () => {
    lib.write('31.04_Impresiones/x.gcode', gcode());
    await lib.scanner.scan();
    lib.remove('');
    await expect(lib.scanner.scan()).rejects.toThrow();
    expect(sliceRows()[0]!.missing_since).toBeNull();
  });
});

describe('models', () => {
  it('follows a renamed folder model and renames it unless the name was edited', async () => {
    lib.write('31.02_Print_Ready/Soporte/soporte.stl', 'solid s');
    lib.write('31.02_Print_Ready/Galga/galga.stl', 'solid g');
    await lib.scanner.scan();
    const soporte = modelByName('Soporte')!;
    const galga = modelByName('Galga')!;
    lib.db.sqlite.prepare("UPDATE models SET name = 'Galga de tolerancias' WHERE id = ?").run(galga.id);

    lib.rename('31.02_Print_Ready/Soporte', '31.02_Print_Ready/Soporte de ventilador');
    lib.rename('31.02_Print_Ready/Galga', '31.02_Print_Ready/Galgas');
    const report = await lib.scanner.scan();
    expect(report).toMatchObject({ movedModelFiles: 2, renamedModels: 2, newModels: 0, missingModelFiles: 0 });
    expect(lib.stores.models.row(soporte.id)).toMatchObject({ folder: '31.02_Print_Ready/Soporte de ventilador', name: 'Soporte de ventilador' });
    expect(lib.stores.models.row(galga.id)).toMatchObject({ folder: '31.02_Print_Ready/Galgas', name: 'Galga de tolerancias' });
  });

  it('moves a file between folder models and renames file models', async () => {
    lib.write('31.02_Print_Ready/A/pieza.stl', 'solid p');
    lib.write('31.02_Print_Ready/A/otra.stl', 'solid o');
    lib.write('31.02_Print_Ready/B/b.stl', 'solid b');
    lib.write('31.01_Source/vieja.stl', 'solid v');
    await lib.scanner.scan();
    const a = modelByName('A')!;
    const b = modelByName('B')!;
    const vieja = modelByName('vieja')!;

    lib.rename('31.02_Print_Ready/A/pieza.stl', '31.02_Print_Ready/B/pieza.stl');
    lib.rename('31.01_Source/vieja.stl', '31.01_Source/nueva.stl');
    expect(await lib.scanner.scan()).toMatchObject({ movedModelFiles: 2, newModels: 0 });
    const files = lib.stores.modelFiles.all();
    expect(files.find((f) => f.path.endsWith('pieza.stl'))!.model_id).toBe(b.id);
    expect(files.find((f) => f.path.endsWith('otra.stl'))!.model_id).toBe(a.id);
    expect(lib.stores.models.row(vieja.id)).toMatchObject({ folder: '31.01_Source/nueva.stl', name: 'nueva' });
  });

  it('ignores non-viewable files outside folder models and records them inside', async () => {
    lib.write('31.01_Source/escena.blend', 'blend');
    lib.write('31.02_Print_Ready/Caja/caja.scad', 'cube();');
    lib.write('31.02_Print_Ready/Caja/LEEME.txt', 'hola');
    await lib.scanner.scan();
    expect(lib.stores.modelFiles.all().map((f) => [f.path, f.ext])).toEqual([['31.02_Print_Ready/Caja/caja.scad', 'scad']]);
    expect(lib.stores.models.all().map((m) => m.name)).toEqual(['Caja']);
  });
});

describe('auto link', () => {
  it('links by object name, file name and folder name', async () => {
    lib.write('31.02_Print_Ready/Mercusys+MS105G+mount_stls/obj_1_full plate v4.stl', 'solid m');
    lib.write('31.02_Print_Ready/Soporte de ventilador 30 mm/MinFANmountMCBTestBoard.FCStd', 'cad');
    lib.write('31.02_Print_Ready/Soporte de ventilador 30 mm/soporte.stl', 'solid s');
    lib.write('31.02_Print_Ready/Underware rejilla openGrid/rejilla.stl', 'solid u');
    lib.write('31.04_Impresiones/Mercusys.gcode', gcode({ objects: ['obj_1_full plate v4.stl'], salt: 'm' }));
    lib.write('31.04_Impresiones/MinFANmountMCBTestBoard_v2_PLA_33m.gcode', gcode({ objects: ['otro.stl'], salt: 'f' }));
    lib.write('31.04_Impresiones/2026-12-09 Rejilla openGrid Underware/plate.gcode', gcode({ objects: ['plate.stl'], salt: 'u' }));
    lib.write('31.04_Impresiones/nada.gcode', gcode({ objects: ['nada.stl'], salt: 'n' }));
    await lib.scanner.scan();

    const links = Object.fromEntries(sliceRows().map((s) => [s.file_name, [s.model_id, s.model_link, s.model_link_reason]]));
    expect(links['Mercusys.gcode']).toEqual([modelByName('Mercusys+MS105G+mount_stls')!.id, 'auto', 'object:obj_1_full plate v4.stl']);
    expect(links['MinFANmountMCBTestBoard_v2_PLA_33m.gcode']).toEqual([
      modelByName('Soporte de ventilador 30 mm')!.id,
      'auto',
      'file:MinFANmountMCBTestBoard_v2',
    ]);
    expect(links['plate.gcode']).toEqual([modelByName('Underware rejilla openGrid')!.id, 'auto', 'folder:2026-12-09 Rejilla openGrid Underware']);
    expect(links['nada.gcode']).toEqual([null, 'none', null]);
  });

  it('matches names ignoring case, accents and separators and prefers folder models on ties', async () => {
    lib.write('31.01_Source/Portal_Guy_España.stl', 'solid src');
    lib.write('31.02_Print_Ready/Portal Guy/portal guy españa.STL', 'solid ready');
    lib.write('31.04_Impresiones/p.gcode', gcode({ objects: ['PORTAL-GUY-ESPANA.stl'] }));
    await lib.scanner.scan();
    expect(sliceRows()[0]!.model_id).toBe(modelByName('Portal Guy')!.id);
  });

  it('links a slice to a model that appears later', async () => {
    lib.write('31.04_Impresiones/caja_PLA_10m.gcode', gcode({ objects: ['caja.stl'] }));
    await lib.scanner.scan();
    expect(sliceRows()[0]!.model_link).toBe('none');
    lib.write('31.02_Print_Ready/Caja/caja.stl', 'solid c');
    expect(await lib.scanner.scan()).toMatchObject({ linkChanges: 1 });
    expect(sliceRows()[0]).toMatchObject({ model_id: modelByName('Caja')!.id, model_link: 'auto' });
  });

  it('never overwrites a manual link, even after a rename', async () => {
    lib.write('31.02_Print_Ready/Caja/caja.stl', 'solid c');
    lib.write('31.02_Print_Ready/Otra/otra.stl', 'solid o');
    lib.write('31.04_Impresiones/caja.gcode', gcode({ objects: ['caja.stl'] }));
    await lib.scanner.scan();
    const slice = sliceRows()[0]!;
    const otra = modelByName('Otra')!;
    lib.stores.slices.setManualLink(slice.id, otra.id);

    lib.rename('31.04_Impresiones/caja.gcode', '31.04_Impresiones/caja-v2.gcode');
    await lib.scanner.scan();
    expect(sliceRows()[0]).toMatchObject({ model_id: otra.id, model_link: 'manual' });

    lib.stores.slices.clearManualLink(slice.id);
    lib.scanner.relink();
    expect(sliceRows()[0]).toMatchObject({ model_id: modelByName('Caja')!.id, model_link: 'auto' });
  });

  it('flags calibration slices', async () => {
    lib.write('31.04_Impresiones/a.gcode', gcode({ objects: ['temperature_tower.drc'], salt: 'a' }));
    lib.write('31.04_Impresiones/flowrate_0_PLA_1h18m.gcode', gcode({ objects: ['flowrate_0'], salt: 'b' }));
    lib.write('31.04_Impresiones/CuboDeCalibracion.gcode', gcode({ salt: 'c' }));
    lib.write('31.04_Impresiones/pieza.gcode', gcode({ objects: ['pieza.stl'], salt: 'd' }));
    await lib.scanner.scan();
    expect(Object.fromEntries(sliceRows().map((s) => [s.file_name, s.is_calibration]))).toEqual({
      'a.gcode': 1,
      'flowrate_0_PLA_1h18m.gcode': 1,
      'CuboDeCalibracion.gcode': 1,
      'pieza.gcode': 0,
    });
  });
});

describe('previews drawn from toolpaths', () => {
  const thumbnailRow = (fileName: string) =>
    lib.db.sqlite.prepare('SELECT id, thumbnail, thumbnail_width, thumbnail_height, thumbnail_render, preview_checked FROM slices WHERE file_name = ?').get(fileName) as unknown as {
      id: number;
      thumbnail: Uint8Array | null;
      thumbnail_width: number | null;
      thumbnail_height: number | null;
      thumbnail_render: number | null;
      preview_checked: number | null;
    };
  const solidPng = encodePng(300, 300, new Uint8Array(300 * 300 * 4).fill(200));
  const vase = (salt = '') => cubeGcode({ salt, thumbnail: solidPng, config: { spiral_mode: '1', top_shell_layers: '0', sparse_infill_density: '0%' } });
  const fixture = readFileSync(join(import.meta.dirname, 'fixtures', 'orca-soporte-ventilador-30.gcode'), 'utf8');

  it('draws one for a new slice without an embedded thumbnail and keeps embedded ones', async () => {
    lib.write('31.04_Impresiones/cubo_PLA_10m.gcode', cubeGcode());
    lib.write('31.04_Impresiones/soporte-ventilador-30_PLA_29m54s.gcode', fixture);

    expect(await lib.scanner.scan()).toMatchObject({ newSlices: 2, previews: 1 });
    const cube = thumbnailRow('cubo_PLA_10m.gcode');
    expect(cube).toMatchObject({ thumbnail_width: 400, thumbnail_height: 400, thumbnail_render: PREVIEW_VERSION });
    expect(decodePng(cube.thumbnail!)).toMatchObject({ width: 400, height: 400 });
    expect(lib.stores.slices.detail(cube.id)).toMatchObject({ hasThumbnail: true, thumbnailGenerated: true, thumbnailWidth: 400 });

    const embedded = thumbnailRow('soporte-ventilador-30_PLA_29m54s.gcode');
    expect(embedded.thumbnail_render).toBeNull();
    expect(Buffer.from(embedded.thumbnail!).equals(parseGcode(fixture).thumbnail!.png)).toBe(true);
    expect(lib.stores.slices.detail(embedded.id)).toMatchObject({ hasThumbnail: true, thumbnailGenerated: false });

    expect(await lib.scanner.scan()).toMatchObject({ previews: 0 });
  });

  it('backfills slices indexed before previews existed and redraws ones from an older renderer', async () => {
    lib.write('31.09_Archivo/viejo.gcode', cubeGcode({ salt: 'viejo' }));
    lib.write('31.04_Impresiones/cubo.gcode', cubeGcode({ salt: 'cubo' }));
    await lib.scanner.scan();
    lib.db.sqlite.prepare("UPDATE slices SET thumbnail = NULL, thumbnail_width = NULL, thumbnail_height = NULL, thumbnail_render = NULL, preview_checked = NULL WHERE file_name = 'viejo.gcode'").run();
    lib.db.sqlite.prepare("UPDATE slices SET thumbnail_render = 0, preview_checked = 0 WHERE file_name = 'cubo.gcode'").run();

    expect(await lib.scanner.scan()).toMatchObject({ hashed: 0, previews: 2 });
    expect(thumbnailRow('viejo.gcode')).toMatchObject({ thumbnail_width: 400, thumbnail_render: PREVIEW_VERSION });
    expect(thumbnailRow('cubo.gcode').thumbnail_render).toBe(PREVIEW_VERSION);
  });

  it('remembers files with nothing to draw and skips missing ones', async () => {
    lib.write('31.04_Impresiones/vacio.gcode', gcode({ salt: 'vacio' }).replace('G1 X1 Y1 E1', ''));
    lib.write('31.04_Impresiones/cubo.gcode', cubeGcode());
    await lib.scanner.scan();
    expect(thumbnailRow('vacio.gcode')).toMatchObject({ thumbnail: null, thumbnail_render: PREVIEW_VERSION });
    expect(lib.stores.slices.needingPreview(PREVIEW_VERSION)).toEqual([]);

    lib.db.sqlite.prepare("UPDATE slices SET thumbnail = NULL, thumbnail_render = NULL, preview_checked = NULL WHERE file_name = 'cubo.gcode'").run();
    lib.remove('31.04_Impresiones/cubo.gcode');
    lib.write('31.04_Impresiones/otro.gcode', gcode({ salt: 'otro' }));
    expect(await lib.scanner.scan()).toMatchObject({ missingSlices: 1 });
    expect(thumbnailRow('cubo.gcode').thumbnail).toBeNull();
  });

  it('draws an open part instead of its embedded thumbnail', async () => {
    lib.write('31.04_Impresiones/jarron.gcode', vase());
    lib.write('31.04_Impresiones/cerrado.gcode', cubeGcode({ thumbnail: solidPng, config: { spiral_mode: '0', top_shell_layers: '5' } }));

    expect(await lib.scanner.scan()).toMatchObject({ newSlices: 2, previews: 1 });
    const drawn = thumbnailRow('jarron.gcode');
    expect(drawn).toMatchObject({ thumbnail_width: 400, thumbnail_render: PREVIEW_VERSION });
    expect(lib.stores.slices.detail(drawn.id)).toMatchObject({ thumbnailGenerated: true });
    const closed = thumbnailRow('cerrado.gcode');
    expect(closed).toMatchObject({ thumbnail_width: 300, thumbnail_render: null });
    expect(Buffer.from(closed.thumbnail!).equals(solidPng)).toBe(true);

    expect(await lib.scanner.scan()).toMatchObject({ previews: 0 });
  });

  it('corrects open parts indexed before this rule without hashing them again', async () => {
    lib.write('31.04_Impresiones/jarron.gcode', vase());
    lib.write('31.04_Impresiones/soporte.gcode', fixture);
    await lib.scanner.scan();
    lib.db.sqlite
      .prepare("UPDATE slices SET thumbnail = ?, thumbnail_width = 300, thumbnail_height = 300, thumbnail_render = NULL, embedded_replaced = 0 WHERE file_name = 'jarron.gcode'")
      .run(solidPng);
    lib.db.sqlite.prepare('UPDATE slices SET preview_checked = NULL').run();

    expect(await lib.scanner.scan()).toMatchObject({ hashed: 0, newSlices: 0, previews: 1 });
    expect(thumbnailRow('jarron.gcode')).toMatchObject({ thumbnail_width: 400, thumbnail_render: PREVIEW_VERSION });
    expect(thumbnailRow('soporte.gcode')).toMatchObject({ thumbnail_width: 300, thumbnail_render: null });
  });

  it('keeps the embedded thumbnail of an open part with nothing to draw, without trying again', async () => {
    lib.write('31.04_Impresiones/jarron.gcode', vase().replace(/^G1 .*$/gm, ''));
    expect(await lib.scanner.scan()).toMatchObject({ previews: 0 });
    const kept = thumbnailRow('jarron.gcode');
    expect(kept).toMatchObject({ thumbnail_width: 300, thumbnail_render: null, preview_checked: PREVIEW_VERSION });
    expect(Buffer.from(kept.thumbnail!).equals(solidPng)).toBe(true);
    expect(lib.stores.slices.needingPreview(PREVIEW_VERSION)).toEqual([]);
  });

  it('shows a model with the newest open part, not with the embedded thumbnail of an older missing one', async () => {
    lib.write('31.02_Print_Ready/Jarron/jarron.stl', 'solid a');
    lib.write('31.04_Impresiones/jarron.gcode', vase('1'));
    await lib.scanner.scan();
    lib.db.sqlite
      .prepare("UPDATE slices SET thumbnail = ?, thumbnail_render = NULL, embedded_replaced = 0, sliced_at = '2026-12-01T10:00:00'")
      .run(solidPng);
    lib.remove('31.04_Impresiones/jarron.gcode');
    lib.write('31.04_Impresiones/jarron_v2.gcode', vase('2'));
    await lib.scanner.scan();
    const model = lib.stores.models.all().find((m) => m.name === 'Jarron')!;
    expect(lib.stores.slices.listByModel(model.id)).toHaveLength(2);
    expect(lib.stores.models.summary(model.id)!.thumbnailSliceId).toBe(thumbnailRow('jarron_v2.gcode').id);
  });

  it('shows a model with the embedded thumbnail of a slice before a drawn one', async () => {
    lib.write('31.02_Print_Ready/Soporte ventilador/soporte-ventilador-30.stl', 'solid a');
    lib.write('31.04_Impresiones/soporte-ventilador-30_PLA_29m54s.gcode', fixture);
    lib.write('31.04_Impresiones/soporte-ventilador-30_v2.gcode', cubeGcode());
    await lib.scanner.scan();
    const model = lib.stores.models.all().find((m) => m.name === 'Soporte ventilador')!;
    expect(lib.stores.slices.listByModel(model.id)).toHaveLength(2);
    expect(lib.stores.models.summary(model.id)!.thumbnailSliceId).toBe(thumbnailRow('soporte-ventilador-30_PLA_29m54s.gcode').id);
  });
});
