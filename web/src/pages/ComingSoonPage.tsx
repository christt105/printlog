import { PageHeader } from '../components/PageHeader.tsx';
import { Icon } from '../components/Icon.tsx';
import { ICONS } from '../icons.ts';

/** Placeholder for a screen that a later version adds. */
export function ComingSoonPage({ title, back }: { title: string; back: string }) {
  return (
    <>
      <PageHeader title={title} back={back} />
      <div class="empty soon">
        <Icon d={ICONS.nozzle} size={40} />
        <p class="soon-title">Próximamente</p>
        <p>Esta pantalla todavía no está lista.</p>
        <a class="button" href={`#${back}`}>
          Volver
        </a>
      </div>
    </>
  );
}
