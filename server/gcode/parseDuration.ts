/** Converts slicer durations such as "1d 2h 3m 4s" or "29m 54s" to seconds. */
export function parseDuration(raw: string): number | null {
  const parts = [...raw.matchAll(/(\d+(?:\.\d+)?)\s*([dhms])/gi)];
  if (parts.length === 0) return null;
  const factors: Record<string, number> = { d: 86400, h: 3600, m: 60, s: 1 };
  let seconds = 0;
  for (const [, amount, unit] of parts) seconds += Number(amount) * factors[unit!.toLowerCase()]!;
  return Math.round(seconds);
}
