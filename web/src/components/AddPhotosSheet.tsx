import { useState } from 'preact/hooks';
import type { PrintDetail } from '../../../shared/types/PrintDetail.ts';
import type { PhotoChoice } from '../forms/PhotoChoice.ts';
import { setPrintPhotos } from '../printApi.ts';
import { PhotoSection } from './PhotoSection.tsx';
import { Sheet } from './Sheet.tsx';

interface Props {
  print: PrintDetail;
  onView: (id: string) => void;
  onSaved: (print: PrintDetail) => void;
  onClose: () => void;
}

/** Adds, removes and reorders the photos of a saved print. */
export function AddPhotosSheet({ print, onView, onSaved, onClose }: Props) {
  const [photos, setPhotos] = useState<PhotoChoice[]>(() => print.photos.map((p) => ({ id: p.assetId, takenAt: p.takenAt })));
  const [uploading, setUploading] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      onSaved(await setPrintPhotos(print.id, photos.map((p) => p.id)));
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <Sheet title="Fotos de la impresión" onClose={onClose}>
      <PhotoSection
        photos={photos}
        onChange={setPhotos}
        suggestionsUrl={`/api/prints/${print.id}/photo-suggestions`}
        day={print.startedAt.slice(0, 10)}
        onView={onView}
        onUploading={setUploading}
      />
      <div class="form-actions in-sheet">
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="button" class="primary" disabled={saving || uploading > 0} onClick={() => void save()}>
          {saving ? 'Guardando…' : uploading > 0 ? 'Subiendo fotos…' : `Guardar ${photos.length} ${photos.length === 1 ? 'foto' : 'fotos'}`}
        </button>
      </div>
    </Sheet>
  );
}
