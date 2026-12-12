import { ICONS } from '../icons.ts';
import type { Tab } from '../Route.ts';
import { Icon } from './Icon.tsx';

const TABS: { tab: Tab; href: string; label: string; icon: string }[] = [
  { tab: 'diary', href: '#/', label: 'Diario', icon: ICONS.diary },
  { tab: 'models', href: '#/modelos', label: 'Modelos', icon: ICONS.cube },
  { tab: 'series', href: '#/series', label: 'Series', icon: ICONS.series },
  { tab: 'filament', href: '#/filamento', label: 'Filamento', icon: ICONS.spool },
];

export function TabBar({ active }: { active: Tab | null }) {
  return (
    <nav class="tabbar" aria-label="Secciones">
      {TABS.map((t) => (
        <a key={t.tab} href={t.href} class={active === t.tab ? 'active' : ''} aria-current={active === t.tab ? 'page' : undefined}>
          <Icon d={t.icon} size={24} />
          <span>{t.label}</span>
        </a>
      ))}
    </nav>
  );
}
