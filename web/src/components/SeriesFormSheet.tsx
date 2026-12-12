import { useState } from 'preact/hooks';
import type { SeriesDetail } from '../../../shared/types/SeriesDetail.ts';
import type { SeriesInput } from '../../../shared/types/SeriesInput.ts';
import { ICONS } from '../icons.ts';
import { createSeries, deleteSeries, updateSeries } from '../printApi.ts';
import { FormField } from './FormField.tsx';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';

interface Props {
  /** The series to edit, or `null` to create one. */
  series: SeriesDetail | null;
  onSaved: (series: SeriesDetail) => void;
  onDeleted?: () => void;
  onClose: () => void;
}

/** Creates or edits a series: name, goal and conclusion, and deletes it. */
export function SeriesFormSheet({ series, onSaved, onDeleted, onClose }: Props) {
  const [form, setForm] = useState<SeriesInput>(() => ({ name: series?.name ?? '', goal: series?.goal ?? '', conclusion: series?.conclusion ?? '' }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof SeriesInput, value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function save(e: Event) {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Falta el nombre');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      onSaved(series ? await updateSeries(series.id, form) : await createSeries(form));
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  async function remove() {
    if (!series || !confirm(`¿Borrar la serie «${series.name}»? Sus impresiones se quedan, solo dejan de estar en la serie.`)) return;
    try {
      await deleteSeries(series.id);
      onDeleted?.();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Sheet title={series ? 'Editar serie' : 'Nueva serie'} onClose={onClose}>
      <form class="form" onSubmit={save} noValidate>
        <FormField label="Nombre" htmlFor="series-name" error={error === 'Falta el nombre' ? error : null}>
          <input
            id="series-name"
            class="form-input"
            type="text"
            value={form.name}
            placeholder="Soporte del router, torre de temperatura…"
            autoFocus={!series}
            onInput={(e) => set('name', e.currentTarget.value)}
          />
        </FormField>
        <FormField label="Objetivo" htmlFor="series-goal">
          <textarea id="series-goal" class="form-input" rows={3} value={form.goal} placeholder="Qué quieres conseguir" onInput={(e) => set('goal', e.currentTarget.value)} />
        </FormField>
        <FormField label="Conclusión" htmlFor="series-conclusion">
          <textarea
            id="series-conclusion"
            class="form-input"
            rows={3}
            value={form.conclusion}
            placeholder="Con qué ajustes te quedas"
            onInput={(e) => set('conclusion', e.currentTarget.value)}
          />
        </FormField>
        {series && (
          <button type="button" class="danger-button" onClick={() => void remove()}>
            <Icon d={ICONS.trash} size={18} /> Borrar serie
          </button>
        )}
        <div class="form-actions in-sheet">
          {error && error !== 'Falta el nombre' && (
            <p class="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" class="primary" disabled={saving}>
            {saving ? 'Guardando…' : series ? 'Guardar' : 'Crear serie'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
