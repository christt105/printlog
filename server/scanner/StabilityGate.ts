/**
 * Tells whether a file has kept the same size and mtime for long enough to be read safely (copies over Samba).
 * A file last modified longer ago than the stable time counts as stable on sight.
 */
export class StabilityGate {
  private readonly stableMs: number;
  private readonly observations = new Map<string, { size: number; mtimeMs: number; since: number }>();

  constructor(stableSeconds: number) {
    this.stableMs = stableSeconds * 1000;
  }

  isStable(path: string, size: number, mtimeMs: number, now: number): boolean {
    if (size > 0 && (this.stableMs <= 0 || now - mtimeMs >= this.stableMs)) return true;
    const seen = this.observations.get(path);
    if (!seen || seen.size !== size || seen.mtimeMs !== mtimeMs) {
      this.observations.set(path, { size, mtimeMs, since: now });
      return false;
    }
    return size > 0 && now - seen.since >= this.stableMs;
  }

  forget(path: string): void {
    this.observations.delete(path);
  }

  /** Drops observations of paths that are no longer in the library. */
  retain(paths: Set<string>): void {
    for (const path of this.observations.keys()) if (!paths.has(path)) this.observations.delete(path);
  }

  get pending(): number {
    return this.observations.size;
  }
}
