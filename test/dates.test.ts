import { describe, expect, it } from 'vitest';
import { addDays, dateTimeLabel, dayLabel, formatDuration, localToday, shortDate, timeOf } from '../shared/dates.ts';

describe('dates', () => {
  it('computes today in a time zone', () => {
    const lateUtc = Date.UTC(2026, 11, 12, 23, 30);
    expect(localToday(lateUtc, 'Europe/Madrid')).toBe('2026-12-13');
    expect(localToday(lateUtc, 'UTC')).toBe('2026-12-12');
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('labels days relative to today', () => {
    expect(dayLabel('2026-12-12', '2026-12-12')).toBe('Hoy');
    expect(dayLabel('2026-12-11', '2026-12-12')).toBe('Ayer');
    expect(dayLabel('2026-01-01', '2026-01-02')).toBe('Ayer');
    expect(dayLabel('2025-12-31', '2026-01-01')).toBe('Ayer');
    expect(dayLabel('2026-12-10', '2026-12-12')).toBe('10 dic');
    expect(dayLabel('2026-09-03', '2026-12-12')).toBe('3 sept');
    expect(dayLabel('2018-01-31', '2026-12-12')).toBe('31 ene 2018');
  });

  it('formats short dates and times', () => {
    expect(shortDate('2026-11-14T12:34:28')).toBe('14 nov 2026');
    expect(shortDate('2026-11-14', '2026')).toBe('14 nov');
    expect(timeOf('2026-11-14T12:34:28')).toBe('12:34');
    expect(dateTimeLabel('2026-12-12T08:05:00', '2026-12-12')).toBe('Hoy, 08:05');
    expect(dateTimeLabel('2026-11-14T12:34:28', '2026-12-12')).toBe('14 nov, 12:34');
    expect(dateTimeLabel('2026-11-14', '2026-12-12')).toBe('14 nov');
  });

  it('formats durations', () => {
    expect(formatDuration(0)).toBe('0 s');
    expect(formatDuration(45)).toBe('45 s');
    expect(formatDuration(60)).toBe('1 min');
    expect(formatDuration(1794)).toBe('30 min');
    expect(formatDuration(5197)).toBe('1 h 27 min');
    expect(formatDuration(7200)).toBe('2 h');
    expect(formatDuration(3599)).toBe('1 h');
    expect(formatDuration(93600)).toBe('26 h');
  });
});
