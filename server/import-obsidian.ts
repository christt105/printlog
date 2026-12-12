import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createStores } from './db/createStores.ts';
import { Database } from './db/Database.ts';
import { ImmichClient } from './immich/ImmichClient.ts';
import { importObsidian } from './importObsidian.ts';
import { loadConfig } from './loadConfig.ts';
import { LibraryScanner } from './scanner/LibraryScanner.ts';

const USAGE =
  'Usage: npm run import:obsidian -- --prints <dir> --models <dir> [--photo-map <json>] [--upload-missing] [--dry-run] [--no-album]';

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      prints: { type: 'string' },
      models: { type: 'string' },
      'photo-map': { type: 'string' },
      'upload-missing': { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      'no-album': { type: 'boolean', default: false },
    },
  });
  if (!values.prints || !values.models) {
    console.error(USAGE);
    return 2;
  }
  const config = loadConfig();
  const db = new Database(config.dbPath);
  const stores = createStores(db, config.archiveDirs);
  const immich =
    config.immichUrl && config.immichApiKey ? new ImmichClient(config.immichUrl, config.immichApiKey, config.immichAlbum) : null;

  if (stores.slices.count() === 0) {
    console.log('The database has no slices: scanning the library first');
    const report = await new LibraryScanner(db, stores, {
      libraryDir: config.libraryDir,
      modelDirs: config.modelDirs,
      folderModelDirs: config.folderModelDirs,
      stableSeconds: 0,
      timeZone: config.timeZone,
      log: (message) => console.warn(message),
    }).scan();
    console.log(`Scan: ${report.newSlices} slices, ${report.newModels} models`);
  }

  const photoMap = values['photo-map'] ? (JSON.parse(readFileSync(values['photo-map'], 'utf8')) as Record<string, string>) : {};
  const report = await importObsidian({
    db,
    stores,
    libraryDir: config.libraryDir,
    immich,
    printsDir: values.prints,
    modelsDir: values.models,
    photoMap,
    uploadMissing: values['upload-missing'],
    dryRun: values['dry-run'],
    noAlbum: values['no-album'],
    log: (line) => console.log(line),
  });
  console.log(
    `${values['dry-run'] ? 'Dry run: ' : ''}models ${report.modelsCreated} created, ${report.modelsUpdated} updated; prints ${report.printsCreated} created, ` +
      `${report.printsSkipped} already imported; photos ${report.photosLinked} linked, ${report.photosMissing} missing; ${report.errors} error(s)`,
  );
  db.close();
  return report.errors > 0 ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  },
);
