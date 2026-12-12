/** Current time as a UTC ISO string, the format of `created_at`, `first_seen` and similar columns. */
export function utcNow(): string {
  return new Date().toISOString();
}
