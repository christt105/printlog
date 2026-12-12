import { useState } from 'preact/hooks';
import { toLocalDateTime } from '../../../shared/localDateTime.ts';
import type { EventKind } from '../../../shared/types/EventKind.ts';
import type { PrinterEvent } from '../../../shared/types/PrinterEvent.ts';
import { EVENT_KIND_LABELS, EVENT_KINDS } from '../../../shared/vocab.ts';
import { useApi } from '../api.ts';
import { ConfirmDelete } from '../components/ConfirmDelete.tsx';
import { FormError } from '../components/FormError.tsx';
import { LabeledField } from '../components/LabeledField.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { WrapChips } from '../components/WrapChips.tsx';
import { deleteEvent, saveEvent } from '../inventoryApi.ts';
import { navigate } from '../router.ts';

const KIND_OPTIONS = EVENT_KINDS.map((value) => ({ value, label: EVENT_KIND_LABELS[value] }));

function nowLocal(): string {
  return toLocalDateTime(Date.now(), Intl.DateTimeFormat().resolvedOptions().timeZone).slice(0, 16);
}

function EventForm({ event }: { event: PrinterEvent | null }) {
  const [occurredAt, setOccurredAt] = useState(() => (event ? event.occurredAt.slice(0, 16) : nowLocal()));
  const [kind, setKind] = useState<EventKind>(event?.kind ?? 'maintenance');
  const [title, setTitle] = useState(event?.title ?? '');
  const [notes, setNotes] = useState(event?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: Event) => {
    e.preventDefault();
    if (!occurredAt) return setError('Falta la fecha');
    if (!title.trim()) return setError('Falta el título');
    setBusy(true);
    setError(null);
    try {
      await saveEvent(event?.id ?? null, { occurredAt: `${occurredAt}:00`, kind, title: title.trim(), notes });
      navigate('/', true);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteEvent(event!.id);
      navigate('/', true);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={event ? 'Editar evento' : 'Registrar evento'} back="/" />
      <form class="lf-form" onSubmit={submit}>
        <LabeledField label="Fecha y hora" htmlFor="event-date">
          <input id="event-date" class="lf-input" type="datetime-local" value={occurredAt} onInput={(e) => setOccurredAt(e.currentTarget.value)} />
        </LabeledField>
        <LabeledField label="Tipo">
          <WrapChips label="Tipo" options={KIND_OPTIONS} value={kind} onChange={(v) => setKind(v as EventKind)} />
        </LabeledField>
        <LabeledField label="Título" htmlFor="event-title">
          <input id="event-title" class="lf-input" type="text" placeholder="Cambio de boquilla" value={title} onInput={(e) => setTitle(e.currentTarget.value)} />
        </LabeledField>
        <LabeledField label="Notas" htmlFor="event-notes">
          <textarea id="event-notes" class="lf-input" rows={4} value={notes} onInput={(e) => setNotes(e.currentTarget.value)} />
        </LabeledField>
        <FormError message={error} />
        <button type="submit" class="primary form-submit" disabled={busy}>
          {busy ? 'Guardando…' : event ? 'Guardar cambios' : 'Registrar evento'}
        </button>
        {event && <ConfirmDelete label="Eliminar evento" warning="Se borra este evento del diario." busy={busy} onConfirm={remove} />}
      </form>
    </>
  );
}

/** Form to log a printer event (no `id`) or edit one. */
export function EventFormPage({ id }: { id?: number }) {
  const { data, error, reload } = useApi<PrinterEvent>(id === undefined ? null : `/api/events/${id}`);
  if (id !== undefined && !data) {
    return (
      <>
        <PageHeader title="Editar evento" back="/" />
        <LoadState error={error} onRetry={reload} rows={2} />
      </>
    );
  }
  return <EventForm event={data} />;
}
