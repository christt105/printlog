import { localToday, shortDate, timeOf } from '../../../shared/dates.ts';
import { photoUrl } from '../api.ts';
import { ICONS } from '../icons.ts';
import { Icon } from './Icon.tsx';
import { Thumb } from './Thumb.tsx';

interface Props {
  id: string;
  takenAt: string | null;
  /** Day the time is relative to: other days show their date too. */
  referenceDay: string | null;
  selected: boolean;
  /** Shows the selection mark; off when a tap picks the photo straight away. */
  checkable?: boolean;
  onToggle: () => void;
}

/** A photo that can be tapped to select it, with the time it was taken. */
export function PhotoTile({ id, takenAt, referenceDay, selected, checkable = true, onToggle }: Props) {
  const label = takenAt ? (takenAt.slice(0, 10) === referenceDay ? timeOf(takenAt) : `${shortDate(takenAt, localToday().slice(0, 4))} ${timeOf(takenAt)}`) : null;
  return (
    <button type="button" class="photo-tile" aria-pressed={checkable ? selected : undefined} aria-label={label ? `Foto de las ${label}` : 'Foto'} onClick={onToggle}>
      <Thumb sources={[photoUrl(id)]} cover class="fill" placeholder={ICONS.image} />
      {label && <span class="photo-time">{label}</span>}
      {checkable && <span class="photo-check">{selected && <Icon d={ICONS.check} size={16} />}</span>}
    </button>
  );
}
