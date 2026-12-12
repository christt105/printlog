import { photoUrl } from '../api.ts';
import { ICONS } from '../icons.ts';
import { Icon } from './Icon.tsx';

interface Props {
  assetId: string;
  immichPublicUrl: string | null;
  onClose: () => void;
}

/** Full screen photo at Immich preview size, with links to the original file and to Immich. */
export function PhotoViewer({ assetId, immichPublicUrl, onClose }: Props) {
  return (
    <div class="photo-viewer" role="dialog" aria-modal="true" aria-label="Foto">
      <header>
        <button type="button" class="icon-button" onClick={onClose} aria-label="Cerrar">
          <Icon d={ICONS.close} size={24} />
        </button>
        <span class="viewer-links">
          <a class="button small" href={`/api/immich/assets/${encodeURIComponent(assetId)}/original`} target="_blank" rel="noreferrer">
            <Icon d={ICONS.image} size={16} /> Original
          </a>
          {immichPublicUrl && (
            <a class="button small" href={`${immichPublicUrl.replace(/\/+$/, '')}/photos/${assetId}`} target="_blank" rel="noreferrer">
              <Icon d={ICONS.external} size={16} /> Immich
            </a>
          )}
        </span>
      </header>
      <div class="photo-viewer-body" onClick={onClose}>
        <img src={photoUrl(assetId, 'preview')} alt="" />
      </div>
    </div>
  );
}
