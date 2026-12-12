import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReminderService } from '../server/reminders/ReminderService.ts';
import { gcode, insertPrint, makeLibrary } from './library.ts';

const HOUR = 3600 * 1000;
const T0 = Date.parse('2026-12-10T08:00:00Z');

let lib: ReturnType<typeof makeLibrary>;
let clock: number;
let calls: { url: string; init: RequestInit }[];

const service = (extra = {}) =>
  new ReminderService(lib.stores, { ntfyUrl: 'http://ntfy/', ntfyTopic: 'servidor', ntfyToken: 'tk', publicUrl: 'https://log.example', afterHours: 6, now: () => clock, ...extra });

async function scanAt(time: number) {
  clock = time;
  await lib.scanner.scan();
}

beforeEach(async () => {
  lib = makeLibrary({ now: () => clock });
  calls = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response('ok');
  });
  lib.write('31.04_Impresiones/vieja.gcode', gcode({ slicedAt: '2026-12-09 at 07:00:00' }));
  await scanAt(T0);
});

afterEach(() => {
  vi.unstubAllGlobals();
  lib.cleanup();
});

const sliceId = (name: string) => lib.stores.slices.linkStates().find((s) => s.file_name === name)!.id;

describe('ReminderService', () => {
  it('does not announce slices that existed when the database was first checked', async () => {
    const reminders = service();
    clock = T0 + 10 * HOUR;
    expect(await reminders.check()).toBe(0);
    expect(await reminders.check()).toBe(0);
    expect(calls).toHaveLength(0);
    expect(lib.stores.slices.row(sliceId('vieja.gcode'))!.reminded_at).not.toBeNull();
  });

  it('keeps waiting for a baseline while the database has no slices', async () => {
    const empty = makeLibrary({ now: () => clock });
    try {
      const reminders = new ReminderService(empty.stores, { ntfyUrl: 'http://ntfy/', ntfyTopic: 'servidor', ntfyToken: '', publicUrl: '', afterHours: 6, now: () => clock });
      clock = T0;
      expect(await reminders.check()).toBe(0);
      empty.write('31.04_Impresiones/a.gcode', gcode({ slicedAt: '2026-12-10 at 07:00:00', salt: 'e' }));
      await empty.scanner.scan();
      expect(await reminders.check()).toBe(0);
      clock = T0 + 10 * HOUR;
      expect(await reminders.check()).toBe(0);
      expect(calls).toHaveLength(0);
    } finally {
      empty.cleanup();
    }
  });

  it('notifies once for a slice left unprinted after the delay', async () => {
    const reminders = service();
    await reminders.check();
    lib.write('31.04_Impresiones/Soporte_PLA_10m.gcode', gcode({ slicedAt: '2026-12-10 at 09:00:00', salt: 'n' }));
    await scanAt(T0 + HOUR);
    clock = T0 + 5 * HOUR;
    expect(await reminders.check()).toBe(0);
    clock = T0 + 8 * HOUR;
    expect(await reminders.check()).toBe(1);
    expect(await reminders.check()).toBe(0);
    expect(calls).toHaveLength(1);
    const { url, init } = calls[0]!;
    const id = sliceId('Soporte_PLA_10m.gcode');
    expect(url).toBe('http://ntfy/servidor');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ Title: 'printlog', Authorization: 'Bearer tk', Click: `https://log.example/#/impresion/nueva?slice=${id}` });
    expect(init.body).toBe('¿Cómo salió Soporte_PLA_10m.gcode?');
  });

  it('never notifies a discarded slice', async () => {
    const reminders = service();
    await reminders.check();
    lib.write('31.04_Impresiones/descartada.gcode', gcode({ slicedAt: '2026-12-10 at 09:00:00', salt: 'd' }));
    await scanAt(T0 + HOUR);
    lib.stores.slices.setDiscarded(sliceId('descartada.gcode'), true, new Date(clock).toISOString());
    clock = T0 + 8 * HOUR;
    expect(await reminders.check()).toBe(0);
    expect(calls).toHaveLength(0);
  });

  it('skips calibration slices, printed slices and slices older than three days, and omits optional headers', async () => {
    const reminders = service({ ntfyToken: null, publicUrl: null });
    await reminders.check();
    lib.write('31.04_Impresiones/flowrate_0_PLA_1h.gcode', gcode({ slicedAt: '2026-12-10 at 09:00:00', salt: '1' }));
    lib.write('31.04_Impresiones/impresa.gcode', gcode({ slicedAt: '2026-12-10 at 09:00:00', salt: '2' }));
    lib.write('31.04_Impresiones/nueva.gcode', gcode({ slicedAt: '2026-12-10 at 09:00:00', salt: '3' }));
    await scanAt(T0 + HOUR);
    insertPrint(lib.db, { sliceId: sliceId('impresa.gcode'), startedAt: '2026-12-10T10:00:00' });
    clock = T0 + 8 * HOUR;
    expect(await reminders.check()).toBe(1);
    expect((calls[0]!.init.headers as Record<string, string>)).toEqual({ Title: 'printlog' });
    expect(calls[0]!.init.body).toContain('nueva.gcode');
    lib.write('31.04_Impresiones/tarde.gcode', gcode({ slicedAt: '2026-12-10 at 09:00:00', salt: '4' }));
    await scanAt(T0 + 9 * HOUR);
    clock = T0 + 9 * HOUR + 4 * 24 * HOUR;
    expect(await reminders.check()).toBe(0);
  });

  it('retries a slice when ntfy fails', async () => {
    const reminders = service();
    await reminders.check();
    lib.write('31.04_Impresiones/nueva.gcode', gcode({ slicedAt: '2026-12-10 at 09:00:00', salt: '3' }));
    await scanAt(T0 + HOUR);
    clock = T0 + 8 * HOUR;
    vi.stubGlobal('fetch', async () => new Response('no', { status: 500 }));
    await expect(reminders.check()).rejects.toThrow('500');
    expect(lib.stores.slices.row(sliceId('nueva.gcode'))!.reminded_at).toBeNull();
  });
});
