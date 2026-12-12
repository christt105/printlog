const PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/;

/** Wall-clock milliseconds of a naive local `YYYY-MM-DDTHH:MM:SS` string, computed in UTC so DST never applies. */
export function naiveToMs(local: string): number {
  const m = PATTERN.exec(local);
  if (!m) throw new RangeError(`Invalid local datetime: ${local}`);
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
  return Date.UTC(y, mo - 1, d, h, mi, s);
}

export function msToNaive(ms: number): string {
  return new Date(ms).toISOString().slice(0, 19);
}

export function addSecondsNaive(local: string, seconds: number): string {
  return msToNaive(naiveToMs(local) + seconds * 1000);
}

/** Normalises an Immich `localDateTime` (a local time labelled with Z and milliseconds) to a naive local string. */
export function normalizeLocal(value: string): string {
  return value.slice(0, 19);
}
