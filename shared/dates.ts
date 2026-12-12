import { toLocalDateTime } from './localDateTime.ts';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

/** Today as `YYYY-MM-DD` in the given time zone (the runtime's zone by default). */
export function localToday(now: number = Date.now(), timeZone: string = Intl.DateTimeFormat().resolvedOptions().timeZone): string {
  return toLocalDateTime(now, timeZone).slice(0, 10);
}

/** Adds whole days to a `YYYY-MM-DD` day. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Short Spanish date of a naive local date or datetime: "12 dic", with the year when it is not `currentYear`. */
export function shortDate(local: string, currentYear?: string): string {
  const [year, month, day] = local.slice(0, 10).split('-');
  const base = `${Number(day)} ${MONTHS[Number(month) - 1]}`;
  return currentYear === undefined || year !== currentYear ? `${base} ${year}` : base;
}

/** Label of a day header: "Hoy", "Ayer", "12 dic", or "12 dic 2025" in another year. */
export function dayLabel(day: string, today: string): string {
  if (day === today) return 'Hoy';
  if (day === addDays(today, -1)) return 'Ayer';
  return shortDate(day, today.slice(0, 4));
}

/** `HH:MM` of a naive local datetime. */
export function timeOf(local: string): string {
  return local.slice(11, 16);
}

/** Day label plus time: "Hoy, 18:51", "12 dic, 18:51". */
export function dateTimeLabel(local: string, today: string): string {
  const time = timeOf(local);
  const day = dayLabel(local.slice(0, 10), today);
  return time ? `${day}, ${time}` : day;
}

/** Human duration: "45 s", "27 min", "1 h 27 min", "2 h". */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total} s`;
  const minutes = Math.round(total / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${minutes} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}
