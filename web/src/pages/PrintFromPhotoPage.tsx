import { useState } from 'preact/hooks';
import { addDays, dateTimeLabel, localToday } from '../../../shared/dates.ts';
import type { ImmichAsset } from '../../../shared/types/ImmichAsset.ts';
import type { SliceSummary } from '../../../shared/types/SliceSummary.ts';
import { photoUrl, useApi } from '../api.ts';
import { AssetGrid } from '../components/AssetGrid.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { SliceOption } from '../components/SliceOption.tsx';
import { Thumb } from '../components/Thumb.tsx';
import { ICONS } from '../icons.ts';
import { addMinutesLocal, localNow } from '../localTime.ts';
import { navigate } from '../router.ts';
import '../forms.css';

const RECENT_DAYS = 3;
const START_AFTER_SLICE_MINUTES = 5;

/** Starts registering a print from a photo of it: the photo suggests the slice and the start time. */
export function PrintFromPhotoPage() {
  const today = localToday();
  const [day, setDay] = useState<string | null>(null);
  const [photo, setPhoto] = useState<ImmichAsset | null>(null);
  const range = day ? `from=${day}T00:00:00&to=${day}T23:59:59` : `from=${addDays(today, 1 - RECENT_DAYS)}T00:00:00&to=${localNow(60)}`;
  const { data, error } = useApi<ImmichAsset[]>(`/api/immich/assets?${range}`);
  const { data: slices, error: sliceError } = useApi<SliceSummary[]>(photo ? `/api/immich/assets/${photo.id}/slice-suggestion` : null);
  const assets = data ? [...data].sort((a, b) => b.takenAt.localeCompare(a.takenAt)) : null;

  const pick = (slice: SliceSummary | null) => {
    if (!photo) return;
    const params = new URLSearchParams({ photo: photo.id });
    if (slice) {
      params.set('slice', String(slice.id));
      params.set('startedAt', addMinutesLocal(slice.slicedAt, START_AFTER_SLICE_MINUTES));
    }
    navigate(`/impresion/nueva?${params}`);
  };

  if (photo) {
    return (
      <>
        <PageHeader title="Desde una foto" back="/" />
        <div class="from-photo">
          <Thumb sources={[photoUrl(photo.id, 'preview')]} cover class="fill" placeholder={ICONS.image} />
          <p class="detail-meta">Foto de {dateTimeLabel(photo.takenAt, today)}</p>
          <button type="button" class="small" onClick={() => setPhoto(null)}>
            Otra foto
          </button>
        </div>
        <h3 class="pick-heading">Laminado sugerido</h3>
        {sliceError && <p class="field-error">{sliceError}</p>}
        {!slices && !sliceError && <div class="photo-grid loading" aria-busy="true" aria-label="Buscando laminado" />}
        {slices && slices.length === 0 && <p class="form-hint">No hay ningún laminado de antes de esa foto.</p>}
        {slices && slices.length > 0 && (
          <>
            <div class="pick-list">
              <SliceOption slice={slices[0]!} onPick={() => pick(slices[0]!)} />
            </div>
            {slices.length > 1 && (
              <>
                <h3 class="pick-heading">Otros anteriores</h3>
                <div class="pick-list">
                  {slices.slice(1).map((s) => (
                    <SliceOption key={s.id} slice={s} onPick={() => pick(s)} />
                  ))}
                </div>
              </>
            )}
          </>
        )}
        <button type="button" class="wide-button" onClick={() => pick(null)}>
          Elegir otro laminado
        </button>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Desde una foto" back="/" />
      <p class="form-hint">Toca la foto de la pieza. Se sugiere el último laminado anterior a la foto.</p>
      <div class="day-search">
        <input
          class="form-input"
          type="date"
          value={day ?? ''}
          max={today}
          aria-label="Día de las fotos"
          onChange={(e) => setDay(e.currentTarget.value || null)}
        />
        {day && (
          <button type="button" class="small" onClick={() => setDay(null)}>
            Últimos {RECENT_DAYS} días
          </button>
        )}
      </div>
      <AssetGrid
        assets={assets}
        error={error}
        selected={[]}
        checkable={false}
        onToggle={setPhoto}
        empty={day ? 'Ese día no hay fotos.' : `No hay fotos de los últimos ${RECENT_DAYS} días. Elige un día arriba.`}
        referenceDay={day ?? today}
      />
    </>
  );
}
