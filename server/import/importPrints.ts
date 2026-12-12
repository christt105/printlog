import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SliceRow } from '../db/SliceRow.ts';
import { addSecondsNaive } from '../photos/naiveLocal.ts';
import type { PrintInput } from '../../shared/types/PrintInput.ts';
import type { ImportContext } from './ImportContext.ts';
import { noteFiles } from './importModels.ts';
import { parsePrintNote } from './parsePrintNote.ts';
import { resolvePhoto } from './resolvePhoto.ts';
import type { ImportedPrint } from './types/ImportedPrint.ts';

const GRAMS_TOLERANCE = 0.5;
const START_OFFSET_SECONDS = 5 * 60;

function findSlice(ctx: ImportContext, note: ImportedPrint, modelId: number | null): { slice: SliceRow | null; how: string } {
  const { slices } = ctx.options.stores;
  for (const name of note.gcodeNames) {
    const hit = slices.byFileName(name)[0];
    if (hit) return { slice: hit, how: `gcode name ${name}` };
  }
  if (modelId !== null && note.date !== null) {
    const hit = slices.latestForModelBefore(modelId, `${note.date}T23:59:59`);
    if (hit) return { slice: hit, how: `latest slice of model #${modelId} (${hit.file_name})` };
  }
  return { slice: null, how: 'no slice' };
}

function noteText(note: ImportedPrint): string {
  const extras: string[] = [];
  if (note.otherTags.length > 0) extras.push(`Etiquetas: ${note.otherTags.join(', ')}`);
  if (note.filamentText !== null) extras.push(`Filamento: ${note.filamentText}`);
  return [note.notes, extras.join('. ')].filter((part) => part !== '').join('\n\n');
}

async function importPrint(ctx: ImportContext, file: string): Promise<void> {
  const { stores, db, dryRun, noAlbum, immich, printsDir } = ctx.options;
  if (stores.imports.targetId(file) !== null) {
    ctx.report.printsSkipped++;
    ctx.say(`print  ${file}: already imported`);
    return;
  }
  const note = parsePrintNote(file, readFileSync(join(printsDir, file), 'utf8'));
  const modelId = note.modelNoteName === null ? null : (ctx.modelIds.get(note.modelNoteName) ?? null);
  const { slice, how: sliceHow } = findSlice(ctx, note, modelId);

  const names = [...new Set([...(note.cover === null ? [] : [note.cover]), ...note.photos])];
  const resolved: { name: string; assetId: string | null; takenAt: string | null; how: string }[] = [];
  for (const name of names) resolved.push({ name, ...(await resolvePhoto(ctx, note.folder, name)) });
  const assets: { assetId: string; takenAt: string | null }[] = [];
  for (const photo of resolved) {
    if (photo.assetId !== null && !assets.some((a) => a.assetId === photo.assetId)) assets.push({ assetId: photo.assetId, takenAt: photo.takenAt });
  }
  const times = resolved.map((p) => p.takenAt).filter((t): t is string => t !== null).sort();

  let startedAt: string;
  let startedHow: string;
  if (slice !== null && note.date !== null && slice.sliced_at.slice(0, 10) === note.date) {
    startedAt = addSecondsNaive(slice.sliced_at, START_OFFSET_SECONDS);
    startedHow = 'slice time + 5 min';
  } else if (times.length > 0) {
    startedAt = addSecondsNaive(times[0]!, -START_OFFSET_SECONDS);
    startedHow = 'earliest photo - 5 min';
  } else if (note.date !== null) {
    startedAt = `${note.date}T12:00:00`;
    startedHow = 'note date at noon';
  } else {
    ctx.report.errors++;
    ctx.say(`print  ${file}: ERROR the note has no date and no photo times`);
    return;
  }

  const grams =
    note.grams === null || (slice?.total_grams != null && Math.abs(note.grams - slice.total_grams) <= GRAMS_TOLERANCE) ? null : note.grams;
  const input: PrintInput = {
    sliceId: slice?.id ?? null,
    modelId: slice === null ? modelId : null,
    seriesId: null,
    spoolId: null,
    startedAt,
    result: note.result,
    defects: note.defects,
    rating: note.rating,
    gramsUsed: grams,
    notes: noteText(note),
    conclusion: note.conclusion,
    calibration: null,
  };

  let id: number | null = null;
  if (!dryRun) {
    id = db.transaction(() => {
      const created = stores.prints.create(input);
      stores.imports.record(file, 'print', created);
      return created;
    });
    stores.prints.setPhotos(id, assets);
    if (!noAlbum && immich && assets.length > 0) {
      await immich.addToAlbum(assets.map((a) => a.assetId)).catch((err: Error) => ctx.say(`print  ${file}: could not add to album: ${err.message}`));
    }
  }
  ctx.report.printsCreated++;
  ctx.say(
    `print  ${file}: ${dryRun ? 'would create' : 'created'}${id === null ? '' : ` #${id}`} started ${startedAt} (${startedHow}), ` +
      `slice: ${sliceHow}, model: ${slice?.model_id ?? modelId ?? 'none'}, grams: ${grams === null ? 'slice estimate' : grams}, ` +
      `result: ${note.result ?? 'pending'}, ${assets.length} photo(s)`,
  );
  for (const photo of resolved) {
    if (photo.assetId === null) ctx.report.photosMissing++;
    else ctx.report.photosLinked++;
    ctx.say(`photo  ${photo.name}: ${photo.assetId ?? '-'} via ${photo.how}`);
  }
}

/** Creates one print per note that was not imported before. */
export async function importPrints(ctx: ImportContext): Promise<void> {
  for (const file of noteFiles(ctx.options.printsDir)) {
    try {
      await importPrint(ctx, file);
    } catch (err) {
      ctx.report.errors++;
      ctx.say(`print  ${file}: ERROR ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
