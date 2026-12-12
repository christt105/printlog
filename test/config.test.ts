import { describe, expect, it } from 'vitest';
import { loadConfig } from '../server/loadConfig.ts';

describe('loadConfig', () => {
  it('uses the documented defaults', () => {
    expect(loadConfig({})).toEqual({
      port: 8080,
      dbPath: '/data/printlog.db',
      staticDir: 'dist',
      libraryDir: '/library',
      modelDirs: ['31.01_Source', '31.02_Print_Ready'],
      folderModelDirs: ['31.02_Print_Ready'],
      archiveDirs: ['31.09_Archivo'],
      scanIntervalSeconds: 60,
      stableSeconds: 60,
      immichUrl: null,
      immichApiKey: null,
      immichPublicUrl: null,
      immichAlbum: 'Impresiones 3D',
      immichAlbumDisabled: false,
      fileBrowserBaseUrl: null,
      ntfyUrl: null,
      ntfyTopic: null,
      ntfyToken: null,
      publicUrl: null,
      reminderAfterHours: 6,
      timeZone: 'Europe/Madrid',
      version: 'dev',
    });
  });

  it('reads lists, numbers and falls back to the Immich URL for public links', () => {
    const config = loadConfig({
      DATA_DIR: '/tmp/x',
      MODEL_DIRS: ' Modelos/ , Otros ',
      FOLDER_MODEL_DIRS: '',
      ARCHIVE_DIRS: ' Viejo/ , Otro/Sub ',
      STABLE_SECONDS: '0',
      IMMICH_URL: 'http://immich:2283',
      IMMICH_API_KEY: 'k',
      IMMICH_ALBUM_DISABLED: '1',
    });
    expect(config).toMatchObject({
      dbPath: '/tmp/x/printlog.db',
      modelDirs: ['Modelos', 'Otros'],
      folderModelDirs: ['31.02_Print_Ready'],
      archiveDirs: ['Viejo', 'Otro/Sub'],
      stableSeconds: 0,
      immichPublicUrl: 'http://immich:2283',
      immichAlbumDisabled: true,
    });
    expect(() => loadConfig({ STABLE_SECONDS: 'nunca' })).toThrow('STABLE_SECONDS');
  });
});
