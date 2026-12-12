import { useEffect, useRef, useState } from 'preact/hooks';
import type { ImmichAsset } from '../../../shared/types/ImmichAsset.ts';
import { useApi } from '../api.ts';
import type { PhotoChoice } from '../forms/PhotoChoice.ts';
import type { PhotoUpload } from '../forms/PhotoUpload.ts';
import { ICONS } from '../icons.ts';
import { uploadPhoto } from '../printApi.ts';
import { AssetGrid } from './AssetGrid.tsx';
import { Icon } from './Icon.tsx';
import { PhotoDaySearch } from './PhotoDaySearch.tsx';
import { PhotoStrip } from './PhotoStrip.tsx';
import '../forms.css';

interface Props {
  photos: PhotoChoice[];
  onChange: (photos: PhotoChoice[]) => void;
  /** Endpoint with the photos taken around the print, or `null` while it cannot be asked. */
  suggestionsUrl: string | null;
  /** Day of the print, `YYYY-MM-DD`. */
  day: string;
  onView: (id: string) => void;
  /** Called with the number of uploads still in flight. */
  onUploading: (count: number) => void;
}

let nextUploadKey = 1;

/** Chooses the photos of a print: suggested ones, any day's ones, or new ones taken or uploaded now. */
export function PhotoSection({ photos, onChange, suggestionsUrl, day, onView, onUploading }: Props) {
  const { data: suggested, error } = useApi<ImmichAsset[]>(suggestionsUrl);
  const [uploads, setUploads] = useState<PhotoUpload[]>([]);
  const [searching, setSearching] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const latest = useRef(photos);
  latest.current = photos;

  const pending = uploads.filter((u) => u.error === null).length;
  useEffect(() => onUploading(pending), [pending]);

  const selectedIds = photos.map((p) => p.id);
  const toggle = (asset: ImmichAsset) =>
    onChange(selectedIds.includes(asset.id) ? photos.filter((p) => p.id !== asset.id) : [...photos, { id: asset.id, takenAt: asset.takenAt }]);

  const patchUpload = (key: number, patch: Partial<PhotoUpload> | null) =>
    setUploads((list) => (patch === null ? list.filter((u) => u.key !== key) : list.map((u) => (u.key === key ? { ...u, ...patch } : u))));

  async function onFiles(files: FileList | null) {
    const list = Array.from(files ?? []);
    const started = list.map((file) => ({ key: nextUploadKey++, name: file.name, fraction: 0, error: null }));
    setUploads((current) => [...current, ...started]);
    for (const [i, file] of list.entries()) {
      const key = started[i]!.key;
      try {
        const result = await uploadPhoto(file, (fraction) => patchUpload(key, { fraction }));
        patchUpload(key, null);
        if (!latest.current.some((p) => p.id === result.id)) onChange([...latest.current, { id: result.id, takenAt: result.takenAt }]);
      } catch (err) {
        patchUpload(key, { error: (err as Error).message });
      }
    }
  }

  const fileInput = (ref: typeof camera, capture: boolean) => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      {...(capture ? { capture: 'environment' } : { multiple: true })}
      hidden
      onChange={(e) => {
        void onFiles(e.currentTarget.files);
        e.currentTarget.value = '';
      }}
    />
  );

  return (
    <div class="photo-section">
      {photos.length + uploads.length > 0 && (
        <PhotoStrip
          photos={photos}
          uploads={uploads}
          onView={onView}
          onRemove={(id) => onChange(photos.filter((p) => p.id !== id))}
          onMoveLeft={(id) => {
            const i = photos.findIndex((p) => p.id === id);
            if (i <= 0) return;
            const next = [...photos];
            [next[i - 1], next[i]] = [next[i]!, next[i - 1]!];
            onChange(next);
          }}
          onDismissUpload={(key) => patchUpload(key, null)}
        />
      )}
      <div class="photo-actions">
        <button type="button" class="small" onClick={() => camera.current?.click()}>
          <Icon d={ICONS.camera} size={18} /> Hacer foto
        </button>
        <button type="button" class="small" onClick={() => gallery.current?.click()}>
          <Icon d={ICONS.upload} size={18} /> Subir
        </button>
        <button type="button" class="small" aria-expanded={searching} onClick={() => setSearching((s) => !s)}>
          <Icon d={ICONS.calendar} size={18} /> Buscar por fecha
        </button>
      </div>
      {fileInput(camera, true)}
      {fileInput(gallery, false)}

      {searching && <PhotoDaySearch initialDay={day} selected={selectedIds} onToggle={toggle} />}

      <h3 class="pick-heading">Sugeridas</h3>
      {suggestionsUrl ? (
        <AssetGrid
          assets={suggested}
          error={error}
          selected={selectedIds}
          onToggle={toggle}
          empty="No hay fotos de Immich cerca de esa hora."
          referenceDay={day}
        />
      ) : (
        <p class="form-hint">Elige un laminado para ver las fotos de esa hora.</p>
      )}
    </div>
  );
}
