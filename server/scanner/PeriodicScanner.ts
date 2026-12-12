import type { LibraryScanner } from './LibraryScanner.ts';
import type { ScanReport } from './ScanReport.ts';

/** Runs the library scanner at boot and then every interval, never two passes at once. */
export class PeriodicScanner {
  private readonly scanner: LibraryScanner;
  private readonly intervalMs: number;
  private readonly onReport: (report: ScanReport) => void;
  private readonly onError: (error: unknown) => void;
  private timer: NodeJS.Timeout | null = null;
  private running: Promise<void> | null = null;
  private stopped = false;

  constructor(
    scanner: LibraryScanner,
    intervalSeconds: number,
    onReport: (report: ScanReport) => void,
    onError: (error: unknown) => void,
  ) {
    this.scanner = scanner;
    this.intervalMs = intervalSeconds * 1000;
    this.onReport = onReport;
    this.onError = onError;
  }

  start(): void {
    this.stopped = false;
    void this.tick();
  }

  private async tick(): Promise<void> {
    this.timer = null;
    if (this.stopped) return;
    this.running = this.scanner.scan().then(this.onReport, this.onError);
    await this.running;
    this.running = null;
    if (!this.stopped) this.timer = setTimeout(() => void this.tick(), this.intervalMs);
  }

  /** Cancels the next pass and waits for the current one to finish. */
  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    await this.running;
  }
}
