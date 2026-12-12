import { toLocalDateTime } from '../../shared/localDateTime.ts';

const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The phone's local time `seconds` from now, as a naive `YYYY-MM-DDTHH:MM:00`. */
export function localNow(offsetSeconds = 0): string {
  return `${toLocalDateTime(Date.now() + offsetSeconds * 1000, TIME_ZONE).slice(0, 16)}:00`;
}

/** Moves a naive local date time by whole minutes, keeping it naive. */
export function addMinutesLocal(local: string, minutes: number): string {
  const date = new Date(`${local.slice(0, 16)}:00Z`);
  date.setUTCMinutes(date.getUTCMinutes() + minutes);
  return date.toISOString().slice(0, 19);
}
