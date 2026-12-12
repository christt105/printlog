import { useState } from 'preact/hooks';
import type { SpoolDetail } from '../../../shared/types/SpoolDetail.ts';
import type { SpoolInput } from '../../../shared/types/SpoolInput.ts';
import { useApi } from '../api.ts';
import { ChipsWithFree } from '../components/ChipsWithFree.tsx';
import { ColorPicker } from '../components/ColorPicker.tsx';
import { ConfirmDelete } from '../components/ConfirmDelete.tsx';
import { FormError } from '../components/FormError.tsx';
import { LabeledField } from '../components/LabeledField.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { deleteSpool, saveSpool } from '../inventoryApi.ts';
import { numberText, parseDecimal } from '../numberInput.ts';
import { navigate } from '../router.ts';

const MATERIALS = ['PLA', 'PLA+', 'PETG', 'ABS', 'ASA', 'TPU'];
const WEIGHTS = ['250', '500', '1000'];

interface FormState {
  brand: string;
  material: string;
  color: string;
  colorHex: string | null;
  initialGrams: string;
  spoolWeight: string;
  price: string;
  purchasedOn: string;
  notes: string;
  archived: boolean;
}

function initialState(spool: SpoolDetail | null): FormState {
  return {
    brand: spool?.brand ?? '',
    material: spool?.material ?? 'PLA',
    color: spool?.color ?? '',
    colorHex: spool?.colorHex ?? null,
    initialGrams: spool ? String(spool.initialGrams) : '1000',
    spoolWeight: numberText(spool?.spoolWeightGrams ?? null),
    price: numberText(spool?.price ?? null),
    purchasedOn: spool?.purchasedOn ?? '',
    notes: spool?.notes ?? '',
    archived: spool?.archived ?? false,
  };
}

function toInput(form: FormState): SpoolInput | string {
  const material = form.material.trim();
  if (!material) return 'Falta el material';
  const initialGrams = parseDecimal(form.initialGrams);
  if (initialGrams === null || initialGrams <= 0) return 'Los gramos iniciales deben ser un número mayor que 0';
  const spoolWeightGrams = parseDecimal(form.spoolWeight);
  if (form.spoolWeight.trim() && (spoolWeightGrams === null || spoolWeightGrams < 0)) return 'El peso del carrete vacío no es válido';
  const price = parseDecimal(form.price);
  if (form.price.trim() && (price === null || price < 0)) return 'El precio no es válido';
  return {
    brand: form.brand.trim() || null,
    material,
    color: form.color.trim() || null,
    colorHex: form.colorHex,
    initialGrams,
    spoolWeightGrams,
    price,
    purchasedOn: form.purchasedOn || null,
    notes: form.notes,
    archived: form.archived,
  };
}

function SpoolForm({ spool }: { spool: SpoolDetail | null }) {
  const [form, setForm] = useState(() => initialState(spool));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));
  const back = spool ? `/bobina/${spool.id}` : '/filamento';

  const submit = async (event: Event) => {
    event.preventDefault();
    const input = toInput(form);
    if (typeof input === 'string') return setError(input);
    setBusy(true);
    setError(null);
    try {
      const saved = await saveSpool(spool?.id ?? null, input);
      navigate(`/bobina/${saved.id}`, true);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteSpool(spool!.id);
      navigate('/filamento', true);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={spool ? 'Editar bobina' : 'Nueva bobina'} back={back} />
      <form class="lf-form" onSubmit={submit}>
        <LabeledField label="Marca" htmlFor="spool-brand">
          <input id="spool-brand" class="lf-input" type="text" placeholder="Elegoo" value={form.brand} onInput={(e) => set({ brand: e.currentTarget.value })} />
        </LabeledField>
        <LabeledField label="Material" htmlFor="spool-material">
          <ChipsWithFree id="spool-material" label="Material" options={MATERIALS} value={form.material} placeholder="Otro material" onChange={(material) => set({ material })} />
        </LabeledField>
        <LabeledField label="Nombre del color" htmlFor="spool-color">
          <input id="spool-color" class="lf-input" type="text" placeholder="Negro" value={form.color} onInput={(e) => set({ color: e.currentTarget.value })} />
        </LabeledField>
        <LabeledField label="Color">
          <ColorPicker value={form.colorHex} onChange={(colorHex) => set({ colorHex })} />
        </LabeledField>
        <LabeledField label="Gramos de filamento" htmlFor="spool-grams">
          <ChipsWithFree id="spool-grams" label="Gramos" options={WEIGHTS} value={form.initialGrams} placeholder="Otra cantidad" inputMode="decimal" onChange={(initialGrams) => set({ initialGrams })} />
        </LabeledField>
        <LabeledField label="Peso del carrete vacío (opcional)" htmlFor="spool-empty" hint="Con él puedes pesar la bobina y saber cuánto filamento queda de verdad.">
          <div class="input-unit">
            <input id="spool-empty" class="lf-input" type="text" inputMode="decimal" placeholder="200" value={form.spoolWeight} onInput={(e) => set({ spoolWeight: e.currentTarget.value })} />
            <span>g</span>
          </div>
        </LabeledField>
        <LabeledField label="Precio" htmlFor="spool-price">
          <div class="input-unit">
            <input id="spool-price" class="lf-input" type="text" inputMode="decimal" placeholder="18,99" value={form.price} onInput={(e) => set({ price: e.currentTarget.value })} />
            <span>€</span>
          </div>
        </LabeledField>
        <LabeledField label="Fecha de compra" htmlFor="spool-date">
          <input id="spool-date" class="lf-input" type="date" value={form.purchasedOn} onInput={(e) => set({ purchasedOn: e.currentTarget.value })} />
        </LabeledField>
        <LabeledField label="Notas" htmlFor="spool-notes">
          <textarea id="spool-notes" class="lf-input" rows={3} value={form.notes} onInput={(e) => set({ notes: e.currentTarget.value })} />
        </LabeledField>
        {spool && (
          <label class="lf-check">
            <input type="checkbox" checked={form.archived} onChange={(e) => set({ archived: e.currentTarget.checked })} />
            <span>Archivada (vacía o ya no se usa)</span>
          </label>
        )}

        <FormError message={error} />
        <button type="submit" class="primary form-submit" disabled={busy}>
          {busy ? 'Guardando…' : spool ? 'Guardar cambios' : 'Crear bobina'}
        </button>
        {spool && (
          <ConfirmDelete
            label="Eliminar bobina"
            warning="Se borra la bobina. Sus impresiones se conservan, pero se quedan sin bobina."
            busy={busy}
            onConfirm={remove}
          />
        )}
      </form>
    </>
  );
}

/** Form to register a spool (no `id`) or edit one. */
export function SpoolFormPage({ id }: { id?: number }) {
  const { data, error, reload } = useApi<SpoolDetail>(id === undefined ? null : `/api/spools/${id}`);
  if (id !== undefined && !data) {
    return (
      <>
        <PageHeader title="Editar bobina" back={`/bobina/${id}`} />
        <LoadState error={error} onRetry={reload} rows={2} />
      </>
    );
  }
  return <SpoolForm spool={data} />;
}
