import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { ModelRow } from '../db/ModelRow.ts';
import type { ModelInput } from '../../shared/types/ModelInput.ts';
import type { ImportContext } from './ImportContext.ts';
import { parseModelNote } from './parseModelNote.ts';
import type { ImportedModel } from './types/ImportedModel.ts';

function filled(row: ModelRow, note: ImportedModel): { input: ModelInput; changes: string[] } {
  const changes: string[] = [];
  const pick = (field: string, current: string | null, incoming: string | null): string | null => {
    if (current !== null && current !== '') return current;
    if (incoming !== null && incoming !== '') changes.push(field);
    return incoming !== null && incoming !== '' ? incoming : current;
  };
  const tags = JSON.parse(row.tags) as string[];
  const input: ModelInput = {
    ...(row.folder !== null && row.name === basename(row.folder) && note.name !== '' && note.name !== row.name ? { name: note.name } : {}),
    sourceUrl: pick('sourceUrl', row.source_url, note.sourceUrl),
    author: pick('author', row.author, note.author),
    license: pick('license', row.license, note.license),
    status: pick('status', row.status, note.status),
    notes: pick('notes', row.notes, note.notes) ?? '',
    tags: tags.length === 0 && note.tags.length > 0 ? note.tags : tags,
  };
  if (tags.length === 0 && note.tags.length > 0) changes.push('tags');
  if (input.name !== undefined) changes.push(`name "${row.name}" -> "${input.name}"`);
  return { input, changes };
}

export function noteFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith('.md') && !f.includes('.sync-conflict-'))
    .sort();
}

/** Applies every model note: updates matching models, creates missing ones. */
export function importModels(ctx: ImportContext): void {
  const { stores, dryRun, modelsDir } = ctx.options;
  for (const file of noteFiles(modelsDir)) {
    try {
      const note = parseModelNote(file, readFileSync(join(modelsDir, file), 'utf8'));
      const existing =
        note.folder !== null
          ? stores.models.byFolder(note.folder)
          : (stores.models.all().find((m) => m.folder === null && m.name.toLowerCase() === note.name.toLowerCase()) ?? null);
      if (existing) {
        const { input, changes } = filled(existing, note);
        if (changes.length > 0) {
          if (!dryRun) stores.models.update(existing.id, input);
          ctx.report.modelsUpdated++;
        }
        ctx.modelIds.set(note.name, existing.id);
        ctx.say(`model  ${note.name}: ${changes.length > 0 ? `${dryRun ? 'would fill' : 'filled'} ${changes.join(', ')} of model #${existing.id}` : `unchanged (model #${existing.id})`}`);
        continue;
      }
      const where = note.folder === null ? 'manual model' : `model for folder ${note.folder} (no files yet)`;
      let id: number | null = null;
      if (!dryRun) {
        id = stores.models.create(note.folder, note.name);
        stores.models.update(id, filled(stores.models.row(id)!, note).input);
      }
      ctx.report.modelsCreated++;
      ctx.modelIds.set(note.name, id);
      ctx.say(`model  ${note.name}: ${dryRun ? 'would create' : 'created'} ${where}${id === null ? '' : ` #${id}`}`);
    } catch (err) {
      ctx.report.errors++;
      ctx.say(`model  ${file}: ERROR ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
