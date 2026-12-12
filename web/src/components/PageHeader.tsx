import type { ComponentChildren } from 'preact';
import { ICONS } from '../icons.ts';
import { goBack } from '../router.ts';
import { Icon } from './Icon.tsx';

interface Props {
  title: string;
  /** Where the back button goes when there is no history to return to; no back button when absent. */
  back?: string;
  actions?: ComponentChildren;
}

/** Sticky page title bar with an optional back button and actions. */
export function PageHeader({ title, back, actions }: Props) {
  return (
    <header class={`page-header${back ? ' with-back' : ''}`}>
      {back && (
        <button class="icon-button" onClick={() => goBack(back)} aria-label="Volver">
          <Icon d={ICONS.back} size={24} />
        </button>
      )}
      <h1>{title}</h1>
      {actions && <div class="header-actions">{actions}</div>}
    </header>
  );
}
