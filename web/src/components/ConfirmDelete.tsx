import { useState } from 'preact/hooks';

interface Props {
  label: string;
  warning: string;
  busy: boolean;
  onConfirm: () => void;
}

/** Delete button that asks for a second tap, with a warning, before calling `onConfirm`. */
export function ConfirmDelete({ label, warning, busy, onConfirm }: Props) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" class="danger-button" onClick={() => setAsking(true)} disabled={busy}>
        {label}
      </button>
    );
  }
  return (
    <div class="confirm-delete card" role="alertdialog" aria-label={label}>
      <p>{warning}</p>
      <div class="confirm-actions">
        <button type="button" onClick={() => setAsking(false)} disabled={busy}>
          Cancelar
        </button>
        <button type="button" class="danger-button solid" onClick={onConfirm} disabled={busy}>
          {busy ? 'Eliminando…' : 'Sí, eliminar'}
        </button>
      </div>
    </div>
  );
}
