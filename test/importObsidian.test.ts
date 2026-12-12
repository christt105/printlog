import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImmichAsset } from '../server/immich/ImmichAsset.ts';
import type { ImmichLookup } from '../server/import/ImmichLookup.ts';
import { importObsidian } from '../server/importObsidian.ts';
import { jpegTakenAt } from './exifJpeg.ts';
import { gcode, makeLibrary } from './library.ts';

type Library = ReturnType<typeof makeLibrary>;

let lib: Library;
let notes: string;

beforeEach(() => {
  lib = makeLibrary();
  notes = mkdtempSync(join(tmpdir(), 'printlog-notes-'));
  mkdirSync(join(notes, 'prints'));
  mkdirSync(join(notes, 'models'));
});

afterEach(() => {
  lib.cleanup();
  rmSync(notes, { recursive: true, force: true });
});

const FOLDER = '31.02_Print_Ready/Soporte';

function modelNote(frontmatter: string, body = ''): string {
  return `---\ntype: print-model\n${frontmatter}\n---\n# Titulo\n${body}`;
}

function printNote(frontmatter: string, body = 'Notas.'): string {
  return `---\ntype: print\n${frontmatter}\n---\n# Titulo\n${body}\n`;
}

const folderUrl = (folder: string) => `http://x/files/Disco/30-39_Creativo/31_3D_Modeling_Printing/${encodeURI(folder)}`;

function writeNote(kind: 'prints' | 'models', name: string, content: string) {
  writeFileSync(join(notes, kind, `${name}.md`), content);
}

function fakeImmich(overrides: Partial<Record<keyof ImmichLookup, unknown>> = {}) {
  const calls = { upload: vi.fn(), addToAlbum: vi.fn(async () => {}) };
  const immich: ImmichLookup = {
    asset: vi.fn(async (id: string) => ({ id, takenAt: '2026-12-09T18:00:00', fileName: `${id}.jpg` })),
    findByFileName: vi.fn(async () => [] as ImmichAsset[]),
    findByLocalTime: vi.fn(async () => [] as ImmichAsset[]),
    upload: calls.upload.mockResolvedValue('uploaded-id'),
    addToAlbum: calls.addToAlbum,
    ...overrides,
  } as ImmichLookup;
  return { immich, ...calls };
}

async function run(extra: Record<string, unknown> = {}, immich: ImmichLookup | null = null) {
  return importObsidian({
    db: lib.db,
    stores: lib.stores,
    libraryDir: lib.root,
    immich,
    printsDir: join(notes, 'prints'),
    modelsDir: join(notes, 'models'),
    ...extra,
  });
}

async function indexedLibrary() {
  lib.write(`${FOLDER}/soporte.stl`, 'solid a');
  lib.write('31.04_Impresiones/pieza_PLA_10m.gcode', gcode({ objects: ['soporte.stl'], slicedAt: '2026-12-09 at 18:00:00', grams: 10.2 }));
  lib.write('31.04_Impresiones/vieja_PLA_10m.gcode', gcode({ objects: ['soporte.stl'], slicedAt: '2026-12-01 at 09:00:00', salt: 'old' }));
  await lib.scanner.scan();
}

const printRows = () => lib.db.sqlite.prepare('SELECT * FROM prints ORDER BY id').all() as unknown as import('../server/db/PrintRow.ts').PrintRow[];

describe('model notes', () => {
  it('fills only empty fields of an existing model and never overwrites edits', async () => {
    await indexedLibrary();
    const model = lib.stores.models.byFolder(FOLDER)!;
    lib.stores.models.update(model.id, { notes: '', sourceUrl: null, author: 'Yo', license: null, tags: [], status: null });
    writeNote('models', 'Soporte', modelNote(`carpeta: ${folderUrl(FOLDER)}\nautor: Otro\nlicencia: MIT\nurl: https://e.x\nestado: Idea\ntags:\n  - a`, 'Nota del modelo'));
    const report = await run();
    const row = lib.stores.models.byFolder(FOLDER)!;
    expect(row).toMatchObject({ author: 'Yo', license: 'MIT', source_url: 'https://e.x', status: 'Idea', notes: 'Nota del modelo', name: model.name });
    expect(JSON.parse(row.tags)).toEqual(['a']);
    expect(report.modelsUpdated).toBe(1);
    expect(report.modelsCreated).toBe(0);
  });

  it('renames a folder model to the note name only while it still has the folder name', async () => {
    await indexedLibrary();
    const model = lib.stores.models.byFolder(FOLDER)!;
    expect(model.name).toBe('Soporte');
    writeNote('models', 'Soporte con nombre largo', modelNote(`carpeta: ${folderUrl(FOLDER)}`));
    await run();
    expect(lib.stores.models.byFolder(FOLDER)!.name).toBe('Soporte con nombre largo');

    writeNote('models', 'Otro nombre', modelNote(`carpeta: ${folderUrl(FOLDER)}`));
    await run();
    expect(lib.stores.models.byFolder(FOLDER)!.name).toBe('Soporte con nombre largo');
  });

  it('creates a model for a folder without files and attaches files added later', async () => {
    writeNote('models', 'Futuro', modelNote(`carpeta: ${folderUrl('31.02_Print_Ready/Futuro')}\nlicencia: MIT`));
    await run();
    const created = lib.stores.models.byFolder('31.02_Print_Ready/Futuro')!;
    expect(created).toMatchObject({ name: 'Futuro', license: 'MIT' });
    lib.write('31.02_Print_Ready/Futuro/futuro.stl', 'solid');
    await lib.scanner.scan();
    expect(lib.stores.models.all().filter((m) => m.name === 'Futuro')).toHaveLength(1);
  });

  it('creates a manual model once and reuses it by name', async () => {
    writeNote('models', 'Funda', modelNote('estado: Idea'));
    await run();
    await run();
    const manual = lib.stores.models.all().filter((m) => m.name === 'Funda');
    expect(manual).toHaveLength(1);
    expect(manual[0]).toMatchObject({ folder: null, status: 'Idea' });
  });
});

describe('print notes', () => {
  it('picks the slice by gcode name and starts 5 minutes after it when sliced that day', async () => {
    await indexedLibrary();
    writeNote(
      'prints',
      '2026-12-09 Pieza',
      printNote('fecha: 2026-12-09\nresultado: bien\ncalidad: 4\ngramos: 10.5\ntags:\n  - opengrid\n  - hilos\nfilamento: PLA blanco', 'Salio bien. `vieja_PLA_10m.gcode`'),
    );
    await run();
    const [row] = printRows();
    const slice = lib.stores.slices.byFileName('vieja_PLA_10m.gcode')[0]!;
    expect(row).toMatchObject({ slice_id: slice.id, model_id: null, result: 'ok', rating: 4 });
    expect(row!.started_at).toBe('2026-12-09T12:00:00');
  });

  it('starts 5 minutes after a slice made on the print date', async () => {
    await indexedLibrary();
    writeNote('prints', '2026-12-09 Pieza', printNote('fecha: 2026-12-09', '`pieza_PLA_10m.gcode`'));
    await run();
    expect(printRows()[0]!.started_at).toBe('2026-12-09T18:05:00');
  });

  it('falls back to the latest slice of the model before the end of the print day', async () => {
    await indexedLibrary();
    writeNote('models', 'Soporte', modelNote(`carpeta: ${folderUrl(FOLDER)}`));
    writeNote('prints', '2026-12-09 Pieza', printNote('fecha: 2026-12-09\nmodelo: "[[Soporte]]"\ngramos: 10.4\ntags:\n  - sobreextrusion\nfilamento: PLA blanco'));
    await run();
    const [row] = printRows();
    const slice = lib.stores.slices.byFileName('pieza_PLA_10m.gcode')[0]!;
    expect(row).toMatchObject({ slice_id: slice.id, grams_used: null, defects: '["overextrusion"]' });
    expect(row!.started_at).toBe('2026-12-09T18:05:00');
    expect(row!.notes).toBe('Notas.\n\nFilamento: PLA blanco');
  });

  it('keeps the note grams when they differ from the estimate by more than half a gram', async () => {
    await indexedLibrary();
    writeNote('prints', '2026-12-09 A', printNote('fecha: 2026-12-09\ngramos: 12', '`pieza_PLA_10m.gcode`'));
    await run();
    expect(printRows()[0]!.grams_used).toBe(12);
  });

  it('uses the model note when there is no slice and noon when there is no photo', async () => {
    writeNote('models', 'Funda', modelNote('estado: Idea'));
    writeNote('prints', '2026-11-01 Funda', printNote('fecha: 2026-11-01\nmodelo: "[[Funda]]"\ntags:\n  - calibracion'));
    await run();
    const [row] = printRows();
    expect(row).toMatchObject({ slice_id: null, started_at: '2026-11-01T12:00:00' });
    expect(row!.model_id).toBe(lib.stores.models.all().find((m) => m.name === 'Funda')!.id);
    expect(row!.notes).toBe('Notas.\n\nEtiquetas: calibracion');
  });

  it('is idempotent', async () => {
    await indexedLibrary();
    writeNote('models', 'Soporte', modelNote(`carpeta: ${folderUrl(FOLDER)}`));
    writeNote('prints', '2026-12-09 Pieza', printNote('fecha: 2026-12-09\nmodelo: "[[Soporte]]"'));
    await run();
    const again = await run();
    expect(printRows()).toHaveLength(1);
    expect(again).toMatchObject({ printsCreated: 0, printsSkipped: 1, modelsCreated: 0, modelsUpdated: 0 });
  });

  it('writes nothing on a dry run', async () => {
    await indexedLibrary();
    writeNote('models', 'Nuevo', modelNote('estado: Idea'));
    writeNote('prints', '2026-12-09 Pieza', printNote('fecha: 2026-12-09\nfotos:\n  - a.jpg'));
    const { immich, addToAlbum } = fakeImmich();
    const modelsBefore = lib.stores.models.all().length;
    const report = await run({ dryRun: true, photoMap: { 'a.jpg': 'asset-a' } }, immich);
    expect(printRows()).toHaveLength(0);
    expect(lib.stores.models.all()).toHaveLength(modelsBefore);
    expect(lib.db.sqlite.prepare('SELECT COUNT(*) AS n FROM imports').get()).toEqual({ n: 0 });
    expect(addToAlbum).not.toHaveBeenCalled();
    expect(report).toMatchObject({ printsCreated: 1, modelsCreated: 1 });
  });
});

describe('photos', () => {
  const photoPrint = (photos: string[], cover = '') =>
    printNote(`fecha: 2026-12-09\ncarpeta: ${folderUrl('31.04_Impresiones/Pieza')}\n${cover ? `cover: ${cover}\n` : ''}fotos:\n${photos.map((p) => `  - ${p}`).join('\n')}`);

  const links = () =>
    (lib.db.sqlite.prepare('SELECT asset_id, taken_at, position FROM print_photos ORDER BY position').all() as unknown as { asset_id: string; taken_at: string | null; position: number }[]).map(
      (r) => [r.asset_id, r.position],
    );

  it('resolves by photo map, then EXIF time, then file name, and reports the rest as missing', async () => {
    lib.write('31.04_Impresiones/Pieza/exif.jpg', jpegTakenAt('2026:12:09 17:30:00'));
    lib.write('31.04_Impresiones/Pieza/ambiguous.jpg', jpegTakenAt('2026:12:09 17:40:00'));
    writeNote('prints', 'P', photoPrint(['mapped.jpg', 'exif.jpg', 'named.jpg', 'ambiguous.jpg', 'none.jpg']));
    const at = (id: string, takenAt: string): ImmichAsset => ({ id, takenAt, fileName: `${id}.jpg` });
    const { immich, addToAlbum } = fakeImmich({
      findByLocalTime: vi.fn(async (t: string) =>
        t === '2026-12-09T17:30:00' ? [at('by-exif', t)] : t === '2026-12-09T17:40:00' ? [at('x1', t), at('x2', t)] : [],
      ),
      findByFileName: vi.fn(async (n: string) => (n === 'named.jpg' ? [at('by-name', '2026-12-09T18:10:00')] : [])),
    });
    const report = await run({ photoMap: { 'mapped.jpg': 'by-map' } }, immich);
    expect(links()).toEqual([
      ['by-map', 0],
      ['by-exif', 1],
      ['by-name', 2],
    ]);
    expect(report).toMatchObject({ photosLinked: 3, photosMissing: 2 });
    expect(report.lines.find((l) => l.includes('none.jpg'))).toContain('missing');
    expect(addToAlbum).toHaveBeenCalledWith(['by-map', 'by-exif', 'by-name']);
    expect(printRows()[0]!.started_at).toBe('2026-12-09T17:25:00');
  });

  it('puts the cover first and links a shared asset once', async () => {
    writeNote('prints', 'P', photoPrint(['a.jpg', 'b.jpg', 'c.jpg'], 'c.jpg'));
    await run({ photoMap: { 'a.jpg': 'same', 'b.jpg': 'same', 'c.jpg': 'other' } }, fakeImmich().immich);
    expect(links()).toEqual([
      ['other', 0],
      ['same', 1],
    ]);
  });

  it('uploads missing photos only when asked and skips the album with noAlbum', async () => {
    lib.write('31.04_Impresiones/Pieza/new.jpg', jpegTakenAt('2026:12:09 17:30:00'));
    writeNote('prints', 'P', photoPrint(['new.jpg']));
    const without = fakeImmich();
    await run({ dryRun: true }, without.immich);
    expect(without.upload).not.toHaveBeenCalled();
    const asked = fakeImmich();
    await run({ uploadMissing: true, noAlbum: true }, asked.immich);
    expect(asked.upload).toHaveBeenCalledTimes(1);
    expect(asked.addToAlbum).not.toHaveBeenCalled();
    expect(links()).toEqual([['uploaded-id', 0]]);
  });

  it('does not upload without --upload-missing', async () => {
    lib.write('31.04_Impresiones/Pieza/new.jpg', jpegTakenAt('2026:12:09 17:30:00'));
    writeNote('prints', 'P', photoPrint(['new.jpg']));
    const { immich, upload } = fakeImmich();
    const report = await run({}, immich);
    expect(upload).not.toHaveBeenCalled();
    expect(report.photosMissing).toBe(1);
    expect(links()).toEqual([]);
  });
});
