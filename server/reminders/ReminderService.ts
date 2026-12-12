import type { Stores } from '../db/Stores.ts';
import type { ReminderOptions } from './ReminderOptions.ts';

const BASELINE_KEY = 'reminders_baseline';
const MAX_AGE_MS = 3 * 24 * 3600 * 1000;
const DEFAULT_INTERVAL_MINUTES = 15;

/**
 * Sends an ntfy notification asking how a slice turned out when it was first seen a while ago and nobody logged a
 * print for it. The first check on a database marks every existing slice as reminded, so a fresh deploy stays quiet.
 */
export class ReminderService {
  private readonly stores: Stores;
  private readonly options: ReminderOptions;
  private readonly now: () => number;
  private timer: NodeJS.Timeout | null = null;

  constructor(stores: Stores, options: ReminderOptions) {
    this.stores = stores;
    this.options = options;
    this.now = options.now ?? Date.now;
  }

  start(): void {
    if (this.timer) return;
    const run = () => void this.check().catch((err) => this.options.log?.(`El recordatorio falló: ${err instanceof Error ? err.message : err}`));
    run();
    this.timer = setInterval(run, (this.options.intervalMinutes ?? DEFAULT_INTERVAL_MINUTES) * 60_000);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Notifies about every due slice and returns how many notifications were sent. */
  async check(): Promise<number> {
    const now = this.now();
    const nowIso = new Date(now).toISOString();
    if (this.stores.meta.get(BASELINE_KEY) === null) {
      this.stores.slices.markAllReminded(nowIso);
      this.stores.meta.set(BASELINE_KEY, nowIso);
      return 0;
    }
    const olderThan = new Date(now - this.options.afterHours * 3600 * 1000).toISOString();
    const newerThan = new Date(now - MAX_AGE_MS).toISOString();
    let sent = 0;
    for (const slice of this.stores.slices.reminderCandidates(newerThan, olderThan)) {
      await this.notify(slice.id, slice.file_name);
      this.stores.slices.markReminded(slice.id, nowIso);
      sent++;
    }
    return sent;
  }

  private async notify(sliceId: number, fileName: string): Promise<void> {
    const { ntfyUrl, ntfyTopic, ntfyToken, publicUrl } = this.options;
    const headers: Record<string, string> = { Title: 'printlog' };
    if (ntfyToken) headers.Authorization = `Bearer ${ntfyToken}`;
    if (publicUrl) headers.Click = `${publicUrl}/#/impresion/nueva?slice=${sliceId}`;
    const response = await fetch(`${ntfyUrl.replace(/\/+$/, '')}/${encodeURIComponent(ntfyTopic)}`, {
      method: 'POST',
      headers,
      body: `¿Cómo salió ${fileName}?`,
    });
    if (!response.ok) throw new Error(`ntfy respondió ${response.status}`);
  }
}
