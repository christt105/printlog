import { localToday, shortDate } from '../../../shared/dates.ts';
import { formatNumber } from '../../../shared/format.ts';
import type { CalibrationEntry } from '../../../shared/types/CalibrationEntry.ts';
import type { PrintCalibration } from '../../../shared/types/PrintCalibration.ts';
import type { PrinterEvent } from '../../../shared/types/PrinterEvent.ts';
import { useApi } from '../api.ts';
import { EventCard } from '../components/EventCard.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { Section } from '../components/Section.tsx';
import { sliceName } from '../text.ts';

function value(n: number | null, unit: string | null): string {
  return n === null ? '-' : `${formatNumber(n, 3)}${unit ? ` ${unit}` : ''}`;
}

function range(c: PrintCalibration): string {
  if (c.from === null && c.to === null) return 'Sin rango';
  return `${value(c.from, null)} a ${value(c.to, c.unit)}`;
}

function groupByParameter(entries: CalibrationEntry[]): [string, CalibrationEntry[]][] {
  const groups = new Map<string, CalibrationEntry[]>();
  for (const entry of entries) {
    const key = entry.calibration.parameter;
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  return [...groups];
}

function current(entries: CalibrationEntry[]): CalibrationEntry | null {
  return entries.find((e) => e.calibration.chosen !== null) ?? null;
}

export function PrinterSettingsPage() {
  const calibrations = useApi<CalibrationEntry[]>('/api/calibrations');
  const events = useApi<PrinterEvent[]>('/api/events');
  const currentYear = localToday().slice(0, 4);

  if (!calibrations.data || !events.data) {
    return (
      <>
        <PageHeader title="Ajustes de impresora" back="/filamento" />
        <LoadState error={calibrations.error ?? events.error} onRetry={() => (calibrations.reload(), events.reload())} rows={3} />
      </>
    );
  }

  const groups = groupByParameter(calibrations.data);
  const calibrationEvents = events.data.filter((e) => e.kind === 'calibration');
  const empty = groups.length === 0 && calibrationEvents.length === 0;

  return (
    <>
      <PageHeader title="Ajustes de impresora" back="/filamento" />
      {empty && <p class="empty">Aún no hay calibraciones. Marca una impresión como calibración para ver aquí el valor elegido.</p>}

      {groups.length > 0 && (
        <Section title="Valores actuales">
          <dl class="info card">
            {groups.map(([parameter, entries]) => {
              const latest = current(entries);
              return (
                <div key={parameter}>
                  <dt>{parameter}</dt>
                  <dd>
                    {latest ? (
                      <>
                        <strong>{value(latest.calibration.chosen, latest.calibration.unit)}</strong>
                        <span class="muted"> · {shortDate(latest.print.startedAt, currentYear)}</span>
                      </>
                    ) : (
                      <span class="muted">Sin valor elegido</span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </Section>
      )}

      {groups.map(([parameter, entries]) => (
        <Section key={parameter} title={parameter} count={entries.length}>
          <div class="card list">
            {entries.map(({ print, calibration }) => (
              <a key={print.id} class="spool-print" href={`#/impresion/${print.id}`}>
                <span class="spool-print-date">{shortDate(print.startedAt, currentYear)}</span>
                <span class="spool-print-main">
                  <span class="item-title">{print.model?.name ?? (print.slice ? sliceName(print.slice.fileName) : `Impresión ${print.id}`)}</span>
                  <span class="item-sub">{range(calibration)}</span>
                </span>
                <span class="spool-print-end">
                  <span class="time">Elegido</span>
                  <strong>{value(calibration.chosen, calibration.unit)}</strong>
                </span>
              </a>
            ))}
          </div>
        </Section>
      ))}

      {calibrationEvents.length > 0 && (
        <Section title="Eventos de calibración" count={calibrationEvents.length}>
          <div class="stack">
            {calibrationEvents.map((e) => (
              <EventCard key={e.id} event={e} date={shortDate(e.occurredAt, currentYear)} />
            ))}
          </div>
        </Section>
      )}
    </>
  );
}
