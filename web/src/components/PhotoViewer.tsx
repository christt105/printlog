import { photoUrl } from '../api.ts';
import { ICONS } from '../icons.ts';
import { Icon } from './Icon.tsx';

interface Props {
  assetId: string;
  immichPublicUrl: string | null;
  onClose: () => void;
}

/** Full screen photo at Immich preview size. */
export function PhotoViewer({ assetId, immichPublicUrl, onClose }: Props) {
  return (
    <div class="viewer" role="dialog" aria-modal="true" aria-label="Foto">
      <header>
        <button class="icon-button" onClick={onClose} aria-label="Cerrar">
          <Icon d={ICONS.close} size={24} />
        </button>
        {immichPublicUrl && (
          <a class="button small" href={`${immichPublicUrl.replace(/\/+$/, '')}/photos/${assetId}`} target="_blank" rel="noreferrer">
            <Icon d={ICONS.external} size={16} /> Immich
          </a>
        )}
      </header>
      <div class="viewer-body" onClick={onClose}>
        <img src={photoUrl(assetId, 'preview')} alt="" />
      </div>
    </div>
  );
}
