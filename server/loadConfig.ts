import { join } from 'node:path';
import type { Config } from './Config.ts';

function text(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function list(value: string | undefined, fallback: string): string[] {
  return (text(value) ?? fallback)
    .split(',')
    .map((d) => d.trim().replace(/^\/+|\/+$/g, ''))
    .filter((d) => d !== '');
}

function seconds(value: string | undefined, fallback: number, name: string): number {
  const n = Number(text(value) ?? fallback);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${name} must be a number of seconds, got "${value}"`);
  return n;
}

/** Reads the configuration from environment variables. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const immichUrl = text(env.IMMICH_URL);
  return {
    port: Number(env.PORT ?? 8080),
    dbPath: text(env.DB_PATH) ?? join(text(env.DATA_DIR) ?? '/data', 'printlog.db'),
    staticDir: text(env.STATIC_DIR) ?? 'dist',
    libraryDir: text(env.LIBRARY_DIR) ?? '/library',
    modelDirs: list(env.MODEL_DIRS, '31.01_Source,31.02_Print_Ready'),
    folderModelDirs: list(env.FOLDER_MODEL_DIRS, '31.02_Print_Ready'),
    archiveDirs: list(env.ARCHIVE_DIRS, '31.09_Archivo'),
    scanIntervalSeconds: Math.max(1, seconds(env.SCAN_INTERVAL_SECONDS, 60, 'SCAN_INTERVAL_SECONDS')),
    stableSeconds: seconds(env.STABLE_SECONDS, 60, 'STABLE_SECONDS'),
    immichUrl,
    immichApiKey: text(env.IMMICH_API_KEY),
    immichPublicUrl: text(env.IMMICH_PUBLIC_URL) ?? immichUrl,
    immichAlbum: text(env.IMMICH_ALBUM) ?? 'Impresiones 3D',
    immichAlbumDisabled: ['1', 'true', 'yes'].includes(text(env.IMMICH_ALBUM_DISABLED)?.toLowerCase() ?? ''),
    fileBrowserBaseUrl: text(env.FILEBROWSER_BASE_URL),
    ntfyUrl: text(env.NTFY_URL),
    ntfyTopic: text(env.NTFY_TOPIC),
    ntfyToken: text(env.NTFY_TOKEN),
    publicUrl: text(env.PUBLIC_URL)?.replace(/\/+$/, '') ?? null,
    reminderAfterHours: seconds(env.REMINDER_AFTER_HOURS, 6, 'REMINDER_AFTER_HOURS'),
    timeZone: text(env.TZ) ?? 'Europe/Madrid',
    version: text(env.APP_VERSION) ?? 'dev',
  };
}
