import { useEffect, useRef, useState } from 'preact/hooks';
import { guessCalibration } from '../../../shared/calibration/guessCalibration.ts';
import { formatGrams, formatNumber } from '../../../shared/format.ts';
import type { PrintDetail } from '../../../shared/types/PrintDetail.ts';
import type { PrintResult } from '../../../shared/types/PrintResult.ts';
import type { SeriesSummary } from '../../../shared/types/SeriesSummary.ts';
import type { SliceDetail } from '../../../shared/types/SliceDetail.ts';
import type { SpoolSummary } from '../../../shared/types/SpoolSummary.ts';
import { PRINT_RESULTS, RESULT_LABELS } from '../../../shared/vocab.ts';
import { useApi, useConfig } from '../api.ts';
import { calibrationDraft, fieldOfApiError, toPrintInput } from '../forms/printForm.ts';
import type { PrintFormField } from '../forms/PrintFormField.ts';
import type { PrintFormState } from '../forms/PrintFormState.ts';
import { ICONS } from '../icons.ts';
import { rememberSpool } from '../lastSpool.ts';
import { createPrint, deletePrint, setPrintPhotos, updatePrint } from '../printApi.ts';
import { goBack, navigate, returnTo } from '../router.ts';
import { CalibrationFields } from './CalibrationFields.tsx';
import { ChipRow } from './ChipRow.tsx';
import { DateTimeField } from './DateTimeField.tsx';
import { DefectPicker } from './DefectPicker.tsx';
import { FormError } from './FormError.tsx';
import { FormField } from './FormField.tsx';
import { FormSliceHeader } from './FormSliceHeader.tsx';
import { Icon } from './Icon.tsx';
import { PhotoSection } from './PhotoSection.tsx';
import { PhotoViewer } from './PhotoViewer.tsx';
import { RatingInput } from './RatingInput.tsx';
import { SeriesField } from './SeriesField.tsx';
import { SlicePickerSheet } from './SlicePickerSheet.tsx';
import { SpoolLabel } from './SpoolLabel.tsx';
import { SpoolPickerSheet } from './SpoolPickerSheet.tsx';

interface Props {
  /** The print being edited, or `null` to register a new one. */
  print: PrintDetail | null;
  initial: PrintFormState;
}

type ResultChoice = PrintResult | 'pending';

const RESULT_OPTIONS: { value: ResultChoice; label: string }[] = [
  ...PRINT_RESULTS.map((r) => ({ value: r, label: RESULT_LABELS[r] })),
  { value: 'pending', label: 'Pendiente' },
];

const FIELD_OF_KEY: Record<keyof PrintFormState, PrintFormField> = {
  sliceId: 'slice',
  modelId: 'slice',
  seriesId: 'series',
  spoolId: 'spool',
  startedAt: 'startedAt',
  result: 'result',
  defects: 'defects',
  rating: 'rating',
  grams: 'grams',
  notes: 'notes',
  conclusion: 'notes',
  calibrationOn: 'calibration',
  calibration: 'calibration',
  photos: 'form',
};

/** Registers a print or edits one: slice, time, result, photos, filament and notes. */
export function PrintForm({ print, initial }: Props) {
  const config = useConfig();
  const [state, setState] = useState(initial);
  const [sheet, setSheet] = useState<'slice' | 'spool' | null>(!print && initial.sliceId === null ? 'slice' : null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<PrintFormField, string>>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [savedId, setSavedId] = useState<number | null>(print?.id ?? null);
  const calibrationTouched = useRef(print !== null);
  const guessedFor = useRef<number | null>(print?.sliceId ?? null);

  const { data: slice } = useApi<SliceDetail>(state.sliceId !== null ? `/api/slices/${state.sliceId}` : null);
  const { data: spools } = useApi<SpoolSummary[]>('/api/spools');
  const { data: series } = useApi<SeriesSummary[]>('/api/series');

  const set = <K extends keyof PrintFormState>(key: K, value: PrintFormState[K]) => {
    setState((s) => ({ ...s, [key]: value }));
    const field = FIELD_OF_KEY[key];
    setErrors((e) => (e[field] || e.form ? { ...e, [field]: undefined, form: undefined } : e));
  };

  useEffect(() => {
    if (!slice || slice.id !== state.sliceId || guessedFor.current === slice.id || calibrationTouched.current) return;
    guessedFor.current = slice.id;
    const guess = guessCalibration(slice.fileName);
    setState((s) => ({ ...s, calibrationOn: slice.isCalibration, calibration: calibrationDraft(guess) }));
  }, [slice, state.sliceId]);

  useEffect(() => {
    if (!spools || state.spoolId === null || print) return;
    if (!spools.some((s) => s.id === state.spoolId && !s.archived)) set('spoolId', null);
  }, [spools]);

  const sliceInfo = slice && slice.id === state.sliceId ? slice : print?.slice && print.slice.id === state.sliceId ? print.slice : null;
  const modelName = slice && slice.id === state.sliceId ? (slice.model?.name ?? null) : (print?.model?.name ?? null);
  const estimate = sliceInfo?.totalGrams ?? null;
  const spool = spools?.find((s) => s.id === state.spoolId) ?? null;
  const immich = config?.immich === true;
  const changedWhen = print !== null && (state.startedAt !== print.startedAt || state.sliceId !== print.sliceId);
  const suggestionsUrl =
    print && !changedWhen
      ? `/api/prints/${print.id}/photo-suggestions`
      : state.sliceId !== null
        ? `/api/slices/${state.sliceId}/photo-suggestions?startedAt=${encodeURIComponent(state.startedAt)}`
        : null;

  function showErrors(next: Partial<Record<PrintFormField, string>>) {
    setErrors(next);
    requestAnimationFrame(() =>
      document.querySelector('.form-field.invalid, .form-error, .field-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );
  }

  async function save(e: Event) {
    e.preventDefault();
    if (saving || uploading > 0) return;
    const parsed = toPrintInput(state, print === null || print.sliceId !== null || print.model !== null);
    if ('errors' in parsed) return showErrors(parsed.errors);
    setSaving(true);
    setErrors({});
    let created = false;
    try {
      const saved = savedId !== null ? await updatePrint(savedId, parsed.input) : await createPrint(parsed.input);
      if (savedId === null) {
        created = true;
        setSavedId(saved.id);
      }
      if (parsed.input.spoolId !== null) rememberSpool(parsed.input.spoolId);
      const photoIds = state.photos.map((p) => p.id);
      if (immich && photoIds.join() !== saved.photos.map((p) => p.assetId).join()) await setPrintPhotos(saved.id, photoIds);
      returnTo(`/impresion/${saved.id}`);
    } catch (err) {
      const message = (err as Error).message;
      showErrors(created ? { form: `La impresión se guardó, pero las fotos no: ${message}` } : { [fieldOfApiError(message)]: message });
      setSaving(false);
    }
  }

  async function remove() {
    if (!print || !confirm('¿Borrar esta impresión? Las fotos se quedan en Immich.')) return;
    try {
      await deletePrint(print.id);
      navigate('/', true);
    } catch (err) {
      showErrors({ form: (err as Error).message });
    }
  }

  const failedOrPartial = state.result === 'failed' || state.result === 'partial';

  return (
    <>
      <form id="print-form" class="form" onSubmit={save} noValidate>
        <FormField label="Laminado" error={errors.slice}>
          <FormSliceHeader slice={sliceInfo} modelName={modelName} onChange={() => setSheet('slice')} />
        </FormField>

        <FormField label="Resultado" error={errors.result}>
          <ChipRow label="Resultado" options={RESULT_OPTIONS} value={state.result ?? 'pending'} onChange={(v) => set('result', v === 'pending' ? null : v)} />
        </FormField>

        <FormField label="Empezó" htmlFor="print-started" error={errors.startedAt}>
          <DateTimeField id="print-started" value={state.startedAt} onChange={(v) => set('startedAt', v)} />
        </FormField>

        <FormField label="Fotos">
          {config === null ? null : immich ? (
            <PhotoSection
              photos={state.photos}
              onChange={(photos) => set('photos', photos)}
              suggestionsUrl={suggestionsUrl}
              day={state.startedAt.slice(0, 10)}
              onView={setViewing}
              onUploading={setUploading}
            />
          ) : (
            <p class="form-hint">Immich no está configurado, así que aquí no se pueden añadir fotos.</p>
          )}
        </FormField>

        <FormField label="Defectos" error={errors.defects}>
          <DefectPicker value={state.defects} onChange={(v) => set('defects', v)} />
        </FormField>

        <FormField label="Valoración" error={errors.rating}>
          <RatingInput value={state.rating} onChange={(v) => set('rating', v)} />
        </FormField>

        <FormField label="Bobina" error={errors.spool}>
          <button type="button" class="pick form-pick" onClick={() => setSheet('spool')}>
            {spool ? (
              <SpoolLabel spool={spool} />
            ) : (
              <>
                <span class="swatch unknown" aria-hidden="true" />
                <span class="item-body">
                  <span class="item-title">{spools?.length === 0 ? 'Sin bobinas' : 'Sin bobina'}</span>
                </span>
              </>
            )}
            <Icon d={ICONS.chevron} />
          </button>
        </FormField>

        <FormField
          label="Gramos usados"
          htmlFor="print-grams"
          error={errors.grams}
          hint={
            <>
              {estimate !== null && <>Estimado {formatGrams(estimate)}. Vacío usa el estimado.</>}
              {failedOrPartial && <> Si se paró antes, pon los gramos que llegó a gastar.</>}
            </>
          }
        >
          <input
            id="print-grams"
            class="form-input"
            type="text"
            inputMode="decimal"
            placeholder={estimate !== null ? formatNumber(estimate) : 'g'}
            value={state.grams}
            onInput={(e) => set('grams', e.currentTarget.value)}
          />
        </FormField>

        <FormField label="Serie" htmlFor="print-series" error={errors.series}>
          <SeriesField id="print-series" series={series ?? []} value={state.seriesId} onChange={(v) => set('seriesId', v)} />
        </FormField>

        <FormField label="Calibración" error={state.calibrationOn ? null : errors.calibration}>
          <button
            type="button"
            class="chip toggle"
            aria-pressed={state.calibrationOn}
            onClick={() => {
              calibrationTouched.current = true;
              set('calibrationOn', !state.calibrationOn);
              if (!state.calibrationOn && !state.calibration.parameter) set('calibration', calibrationDraft(sliceInfo ? guessCalibration(sliceInfo.fileName) : null));
            }}
          >
            {state.calibrationOn ? <Icon d={ICONS.check} size={16} /> : null} Es una calibración
          </button>
          {state.calibrationOn && (
            <CalibrationFields
              value={state.calibration}
              error={errors.calibration}
              onChange={(v) => {
                calibrationTouched.current = true;
                set('calibration', v);
              }}
            />
          )}
        </FormField>

        <FormField label="Notas" htmlFor="print-notes" error={errors.notes}>
          <textarea id="print-notes" class="form-input" rows={3} value={state.notes} onInput={(e) => set('notes', e.currentTarget.value)} />
        </FormField>

        <FormField label="Conclusión" htmlFor="print-conclusion">
          <textarea
            id="print-conclusion"
            class="form-input"
            rows={2}
            value={state.conclusion}
            placeholder="Qué cambiarías la próxima vez"
            onInput={(e) => set('conclusion', e.currentTarget.value)}
          />
        </FormField>

        {print && (
          <button type="button" class="danger-button" onClick={() => void remove()}>
            <Icon d={ICONS.trash} size={18} /> Borrar impresión
          </button>
        )}

        <div class="form-actions">
          <FormError message={errors.form ?? null} />
          <button type="submit" class="primary" disabled={saving || uploading > 0}>
            {saving ? 'Guardando…' : uploading > 0 ? 'Subiendo fotos…' : 'Guardar'}
          </button>
        </div>
      </form>

      {sheet === 'slice' && (
        <SlicePickerSheet
          title="¿Qué has impreso?"
          sliceId={state.sliceId}
          unprintedFirst
          modelId={null}
          modelName={null}
          onPick={(id) => {
            set('sliceId', id);
            setSheet(null);
          }}
          onClose={() => {
            setSheet(null);
            if (!print && state.sliceId === null) goBack('/');
          }}
        />
      )}
      {sheet === 'spool' && spools && (
        <SpoolPickerSheet
          spools={spools}
          value={state.spoolId}
          onPick={(id) => {
            set('spoolId', id);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {viewing && <PhotoViewer assetId={viewing} immichPublicUrl={config?.immichPublicUrl ?? null} onClose={() => setViewing(null)} />}
    </>
  );
}
