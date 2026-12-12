import { importModels } from './import/importModels.ts';
import { importPrints } from './import/importPrints.ts';
import type { ImportContext } from './import/ImportContext.ts';
import type { ImportOptions } from './import/ImportOptions.ts';
import type { ImportReport } from './import/ImportReport.ts';

/** Imports the old Obsidian print diary: model notes first, then print notes. Safe to run again. */
export async function importObsidian(options: ImportOptions): Promise<ImportReport> {
  const report: ImportReport = {
    lines: [],
    modelsCreated: 0,
    modelsUpdated: 0,
    printsCreated: 0,
    printsSkipped: 0,
    photosLinked: 0,
    photosMissing: 0,
    errors: 0,
  };
  const ctx: ImportContext = {
    options,
    report,
    modelIds: new Map(),
    photos: new Map(),
    say: (line) => {
      report.lines.push(line);
      options.log?.(line);
    },
  };
  importModels(ctx);
  await importPrints(ctx);
  return report;
}
