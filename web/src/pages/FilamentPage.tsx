import { Icon } from '../components/Icon.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { ICONS } from '../icons.ts';

/** Filament tab; the spool inventory and usage arrive in a later version. */
export function FilamentPage() {
  return (
    <>
      <PageHeader title="Filamento" />
      <div class="empty soon">
        <Icon d={ICONS.spool} size={40} />
        <p class="soon-title">Próximamente</p>
        <p>Aquí verás tus bobinas, lo que queda en cada una y cuánto filamento se ha ido en piezas buenas y fallidas.</p>
      </div>
    </>
  );
}
