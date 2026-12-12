import type { SpoolSummary } from '../../../shared/types/SpoolSummary.ts';
import { ICONS } from '../icons.ts';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';
import { SpoolLabel } from './SpoolLabel.tsx';

interface Props {
  spools: SpoolSummary[];
  value: number | null;
  onPick: (id: number | null) => void;
  onClose: () => void;
}

/** Chooses the spool of a print: active spools first, archived ones after. */
export function SpoolPickerSheet({ spools, value, onPick, onClose }: Props) {
  const active = spools.filter((s) => !s.archived);
  const archived = spools.filter((s) => s.archived);
  const option = (s: SpoolSummary) => (
    <button key={s.id} type="button" class="pick" aria-pressed={s.id === value} onClick={() => onPick(s.id)}>
      <SpoolLabel spool={s} />
      {s.id === value && <Icon d={ICONS.check} />}
    </button>
  );
  return (
    <Sheet title="Bobina" onClose={onClose}>
      <div class="pick-list">
        <button type="button" class="pick" aria-pressed={value === null} onClick={() => onPick(null)}>
          <span class="swatch unknown" aria-hidden="true" />
          <span class="item-body">
            <span class="item-title">Sin bobina</span>
          </span>
          {value === null && <Icon d={ICONS.check} />}
        </button>
        {active.map(option)}
      </div>
      {archived.length > 0 && (
        <>
          <h3 class="pick-heading">Archivadas</h3>
          <div class="pick-list">{archived.map(option)}</div>
        </>
      )}
      {spools.length === 0 && <p class="empty">Todavía no hay bobinas. Se añaden en la pestaña Filamento.</p>}
    </Sheet>
  );
}
