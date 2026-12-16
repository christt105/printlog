import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.ts';
import { createStores } from './db/createStores.ts';
import { Database } from './db/Database.ts';
import { ImmichClient } from './immich/ImmichClient.ts';
import { loadConfig } from './loadConfig.ts';
import { LibraryScanner } from './scanner/LibraryScanner.ts';
import { ReminderService } from './reminders/ReminderService.ts';
import { PeriodicScanner } from './scanner/PeriodicScanner.ts';

const config = loadConfig();
const db = new Database(config.dbPath);
const stores = createStores(db, config.archiveDirs);
const immich =
  config.immichUrl && config.immichApiKey ? new ImmichClient(config.immichUrl, config.immichApiKey, config.immichAlbum, config.immichAlbumDisabled) : null;

const reminders =
  config.ntfyUrl && config.ntfyTopic
    ? new ReminderService(stores, {
        ntfyUrl: config.ntfyUrl,
        ntfyTopic: config.ntfyTopic,
        ntfyToken: config.ntfyToken,
        publicUrl: config.publicUrl,
        afterHours: config.reminderAfterHours,
        log: (message) => console.warn(message),
      })
    : null;

const scanner = new LibraryScanner(db, stores, {
  libraryDir: config.libraryDir,
  modelDirs: config.modelDirs,
  folderModelDirs: config.folderModelDirs,
  stableSeconds: config.stableSeconds,
  timeZone: config.timeZone,
  log: (message) => console.warn(message),
});

const periodic = new PeriodicScanner(
  scanner,
  config.scanIntervalSeconds,
  (report) => {
    reminders?.start();
    if (report.hashed > 0 || report.missingSlices > 0 || report.missingModelFiles > 0 || report.linkChanges > 0 || report.previews > 0) {
      console.log(
        `Escaneo: ${report.gcodes} gcode, ${report.modelFiles} archivos de modelo; ${report.newSlices} laminados nuevos, ` +
          `${report.movedSlices} movidos, ${report.missingSlices} desaparecidos; ${report.newModelFiles} archivos de modelo nuevos, ` +
          `${report.newModels} modelos nuevos; ${report.linkChanges} enlaces cambiados; ${report.previews} vistas previas dibujadas; ` +
          `${report.hashed} leídos en ${report.durationMs} ms`,
      );
    }
  },
  (error) => {
    reminders?.start();
    console.error('El escaneo falló:', error instanceof Error ? error.message : error);
  },
);

const app = createApp({
  stores,
  libraryDir: config.libraryDir,
  relink: () => scanner.relink(),
  immich,
  immichPublicUrl: immich ? config.immichPublicUrl : null,
  fileBrowserBaseUrl: config.fileBrowserBaseUrl,
  version: config.version,
});

app.use(
  '/*',
  serveStatic({
    root: config.staticDir,
    onFound: (path, c) => {
      const hashed = path.includes('/assets/');
      c.header('cache-control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  }),
);
app.get('*', serveStatic({ path: `${config.staticDir}/index.html` }));

const server = serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(`printlog ${config.version} escuchando en :${port}, biblioteca ${config.libraryDir} (Immich ${immich ? 'activado' : 'desactivado'})`);
  periodic.start();
});

let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    server.close();
    reminders?.stop();
    void periodic.stop().finally(() => {
      db.close();
      process.exit(0);
    });
  });
}
