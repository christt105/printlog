import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { ICONS } from '../icons.ts';
import { Icon } from './Icon.tsx';

interface Props {
  title: string;
  /** Fits the content instead of taking most of the screen. */
  compact?: boolean;
  onClose: () => void;
  children: ComponentChildren;
}

/** Bottom sheet dialog; closes on the backdrop, the close button or Escape. */
export function Sheet({ title, compact = false, onClose, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    document.body.classList.add('locked');
    return () => {
      removeEventListener('keydown', onKey);
      document.body.classList.remove('locked');
    };
  }, [onClose]);

  return (
    <div class="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class={`sheet${compact ? ' compact' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <button type="button" class="icon-button" onClick={onClose} aria-label="Cerrar">
            <Icon d={ICONS.close} size={22} />
          </button>
        </header>
        <div class="sheet-body">{children}</div>
      </div>
    </div>
  );
}
