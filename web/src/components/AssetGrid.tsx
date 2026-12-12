import type { ImmichAsset } from '../../../shared/types/ImmichAsset.ts';
import { PhotoTile } from './PhotoTile.tsx';

interface Props {
  assets: ImmichAsset[] | null;
  error: string | null;
  selected: string[];
  onToggle: (asset: ImmichAsset) => void;
  empty: string;
  referenceDay: string | null;
}

/** Grid of Immich photos to pick from, with its loading, error and empty states. */
export function AssetGrid({ assets, error, selected, onToggle, empty, referenceDay }: Props) {
  if (error) return <p class="field-error">{error}</p>;
  if (!assets) return <div class="photo-grid loading" aria-busy="true" aria-label="Cargando fotos" />;
  if (assets.length === 0) return <p class="form-hint">{empty}</p>;
  return (
    <div class="photo-grid">
      {assets.map((a) => (
        <PhotoTile
          key={a.id}
          id={a.id}
          takenAt={a.takenAt}
          referenceDay={referenceDay}
          selected={selected.includes(a.id)}
          onToggle={() => onToggle(a)}
        />
      ))}
    </div>
  );
}
