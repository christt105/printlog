import { useState } from 'preact/hooks';
import type { ImmichAsset } from '../../../shared/types/ImmichAsset.ts';
import { useApi } from '../api.ts';
import { AssetGrid } from './AssetGrid.tsx';

interface Props {
  /** Day shown first, `YYYY-MM-DD`. */
  initialDay: string;
  selected: string[];
  onToggle: (asset: ImmichAsset) => void;
}

/** Lists the Immich photos of one day, newest first. */
export function PhotoDaySearch({ initialDay, selected, onToggle }: Props) {
  const [day, setDay] = useState(initialDay);
  const { data, error } = useApi<ImmichAsset[]>(day ? `/api/immich/assets?from=${day}T00:00:00&to=${day}T23:59:59` : null);
  const assets = data ? [...data].sort((a, b) => b.takenAt.localeCompare(a.takenAt)) : null;
  return (
    <div class="day-search">
      <input class="form-input" type="date" value={day} aria-label="Día de las fotos" onChange={(e) => setDay(e.currentTarget.value)} />
      {day && <AssetGrid assets={assets} error={error} selected={selected} onToggle={onToggle} empty="Ese día no hay fotos." referenceDay={day} />}
    </div>
  );
}
