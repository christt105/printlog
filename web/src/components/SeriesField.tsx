import { useState } from 'preact/hooks';
import type { SeriesSummary } from '../../../shared/types/SeriesSummary.ts';
import { createSeries } from '../printApi.ts';

interface Props {
  id: string;
  series: SeriesSummary[];
  value: number | null;
  onChange: (id: number | null) => void;
}

const NEW = 'new';

/** Series select with an inline "Nueva serie" that creates one by name and selects it. */
export function SeriesField({ id, series, value, onChange }: Props) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<SeriesSummary[]>([]);

  async function create() {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await createSeries({ name: name.trim(), goal: '', conclusion: '' });
      setCreated((list) => [...list, saved]);
      onChange(saved.id);
      setCreating(false);
      setName('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const known = new Set(series.map((s) => s.id));
  const sorted = [...series, ...created.filter((s) => !known.has(s.id))].sort((a, b) =>
    (b.lastPrintAt ?? b.createdAt).localeCompare(a.lastPrintAt ?? a.createdAt),
  );

  return (
    <>
      <select
        id={id}
        class="form-input"
        value={creating ? NEW : value === null ? '' : String(value)}
        onChange={(e) => {
          const v = e.currentTarget.value;
          setCreating(v === NEW);
          if (v !== NEW) onChange(v === '' ? null : Number(v));
        }}
      >
        <option value="">Sin serie</option>
        {sorted.map((s) => (
          <option key={s.id} value={String(s.id)}>
            {s.name}
          </option>
        ))}
        <option value={NEW}>+ Nueva serie…</option>
      </select>
      {creating && (
        <div class="inline-create">
          <input
            class="form-input"
            type="text"
            placeholder="Nombre de la serie"
            aria-label="Nombre de la nueva serie"
            value={name}
            autoFocus
            onInput={(e) => setName(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void create();
              }
            }}
          />
          <button type="button" class="primary" disabled={!name.trim() || busy} onClick={() => void create()}>
            Crear
          </button>
        </div>
      )}
      {error && <p class="field-error">{error}</p>}
    </>
  );
}
