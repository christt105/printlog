import { photoUrl } from '../api.ts';
import type { PhotoChoice } from '../forms/PhotoChoice.ts';
import type { PhotoUpload } from '../forms/PhotoUpload.ts';
import { ICONS } from '../icons.ts';
import { Icon } from './Icon.tsx';
import { Thumb } from './Thumb.tsx';

interface Props {
  photos: PhotoChoice[];
  uploads: PhotoUpload[];
  onView: (id: string) => void;
  onRemove: (id: string) => void;
  onMoveLeft: (id: string) => void;
  onDismissUpload: (key: number) => void;
}

/** The photos chosen for a print, in order, plus the uploads still in flight. */
export function PhotoStrip({ photos, uploads, onView, onRemove, onMoveLeft, onDismissUpload }: Props) {
  return (
    <div class="photo-strip">
      {photos.map((p, i) => (
        <div key={p.id} class="strip-item">
          <button type="button" class="strip-photo" onClick={() => onView(p.id)} aria-label={`Ver foto ${i + 1}`}>
            <Thumb sources={[photoUrl(p.id)]} cover class="fill" placeholder={ICONS.image} />
            {i === 0 && <span class="photo-time">Portada</span>}
          </button>
          <div class="strip-tools">
            <button type="button" class="strip-tool" disabled={i === 0} onClick={() => onMoveLeft(p.id)} aria-label="Mover a la izquierda">
              <Icon d={ICONS.back} size={16} />
            </button>
            <button type="button" class="strip-tool" onClick={() => onRemove(p.id)} aria-label="Quitar foto">
              <Icon d={ICONS.close} size={16} />
            </button>
          </div>
        </div>
      ))}
      {uploads.map((u) => (
        <div key={u.key} class="strip-item">
          <div class={`strip-photo upload${u.error ? ' failed' : ''}`} role="status">
            {u.error ? (
              <>
                <span>No se pudo subir</span>
                <button type="button" class="small" onClick={() => onDismissUpload(u.key)}>
                  Quitar
                </button>
              </>
            ) : (
              <>
                <span class="upload-percent">{Math.round(u.fraction * 100)} %</span>
                <span class="upload-bar" style={{ width: `${Math.round(u.fraction * 100)}%` }} />
              </>
            )}
          </div>
          <span class="strip-name">{u.error ?? u.name}</span>
        </div>
      ))}
    </div>
  );
}
