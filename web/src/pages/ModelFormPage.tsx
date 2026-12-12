import { useState } from 'preact/hooks';
import type { ModelDetail } from '../../../shared/types/ModelDetail.ts';
import { useApi } from '../api.ts';
import { ChipsWithFree } from '../components/ChipsWithFree.tsx';
import { FormError } from '../components/FormError.tsx';
import { LabeledField } from '../components/LabeledField.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { saveModel } from '../inventoryApi.ts';
import { navigate } from '../router.ts';

const STATUSES = ['Idea', 'Por imprimir', 'Impreso'];

function ModelForm({ model }: { model: ModelDetail | null }) {
  const manual = model === null || model.folder === null;
  const [name, setName] = useState(model?.name ?? '');
  const [sourceUrl, setSourceUrl] = useState(model?.sourceUrl ?? '');
  const [author, setAuthor] = useState(model?.author ?? '');
  const [license, setLicense] = useState(model?.license ?? '');
  const [status, setStatus] = useState(model?.status ?? '');
  const [tags, setTags] = useState(model?.tags.join(', ') ?? '');
  const [notes, setNotes] = useState(model?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: Event) => {
    e.preventDefault();
    if (manual && !name.trim()) return setError('Falta el nombre');
    setBusy(true);
    setError(null);
    try {
      const saved = await saveModel(model?.id ?? null, {
        ...(manual ? { name: name.trim() } : {}),
        sourceUrl: sourceUrl.trim() || null,
        author: author.trim() || null,
        license: license.trim() || null,
        status: status.trim() || null,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        notes,
      });
      navigate(`/modelo/${saved.id}`, true);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={model ? 'Editar modelo' : 'Nuevo modelo'} back={model ? `/modelo/${model.id}` : '/modelos'} />
      <form class="lf-form" onSubmit={submit}>
        <LabeledField
          label="Nombre"
          htmlFor="model-name"
          hint={manual ? undefined : 'El nombre viene de la carpeta de la biblioteca; para cambiarlo, renombra la carpeta.'}
        >
          <input id="model-name" class="lf-input" type="text" value={name} disabled={!manual} onInput={(e) => setName(e.currentTarget.value)} />
        </LabeledField>
        <LabeledField label="Enlace de origen" htmlFor="model-url">
          <input id="model-url" class="lf-input" type="text" inputMode="url" placeholder="https://www.printables.com/..." value={sourceUrl} onInput={(e) => setSourceUrl(e.currentTarget.value)} />
        </LabeledField>
        <LabeledField label="Autor" htmlFor="model-author">
          <input id="model-author" class="lf-input" type="text" value={author} onInput={(e) => setAuthor(e.currentTarget.value)} />
        </LabeledField>
        <LabeledField label="Licencia" htmlFor="model-license">
          <input id="model-license" class="lf-input" type="text" placeholder="CC BY-NC" value={license} onInput={(e) => setLicense(e.currentTarget.value)} />
        </LabeledField>
        <LabeledField label="Estado" htmlFor="model-status">
          <ChipsWithFree id="model-status" label="Estado" options={STATUSES} value={status} placeholder="Otro estado" onChange={setStatus} />
        </LabeledField>
        <LabeledField label="Etiquetas" htmlFor="model-tags" hint="Separadas por comas.">
          <input id="model-tags" class="lf-input" type="text" placeholder="soporte, ventilador" value={tags} onInput={(e) => setTags(e.currentTarget.value)} />
        </LabeledField>
        <LabeledField label="Notas" htmlFor="model-notes" hint="Admite Markdown.">
          <textarea id="model-notes" class="lf-input" rows={6} value={notes} onInput={(e) => setNotes(e.currentTarget.value)} />
        </LabeledField>
        <FormError message={error} />
        <button type="submit" class="primary form-submit" disabled={busy}>
          {busy ? 'Guardando…' : model ? 'Guardar cambios' : 'Crear modelo'}
        </button>
      </form>
    </>
  );
}

/** Form to create a manual model (no `id`) or edit a model's details. */
export function ModelFormPage({ id }: { id?: number }) {
  const { data, error, reload } = useApi<ModelDetail>(id === undefined ? null : `/api/models/${id}`);
  if (id !== undefined && !data) {
    return (
      <>
        <PageHeader title="Editar modelo" back={`/modelo/${id}`} />
        <LoadState error={error} onRetry={reload} rows={2} />
      </>
    );
  }
  return <ModelForm model={data} />;
}
