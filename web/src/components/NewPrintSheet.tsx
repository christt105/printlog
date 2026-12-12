import { ICONS } from '../icons.ts';
import { navigate } from '../router.ts';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';
import '../forms.css';

interface Props {
  /** Offers starting from a photo, which needs Immich. */
  withPhotos: boolean;
  onClose: () => void;
}

/** How to start registering a print: by choosing its slice or from a photo of it. */
export function NewPrintSheet({ withPhotos, onClose }: Props) {
  const go = (path: string) => {
    onClose();
    navigate(path);
  };
  return (
    <Sheet title="Registrar impresión" compact onClose={onClose}>
      <div class="pick-list">
        <button type="button" class="pick start-option" onClick={() => go('/impresion/nueva')}>
          <Icon d={ICONS.layers} size={26} />
          <span class="item-body">
            <span class="item-title">Elegir laminado</span>
            <span class="item-sub">Los últimos, primero los que aún no has impreso</span>
          </span>
        </button>
        {withPhotos && (
          <button type="button" class="pick start-option" onClick={() => go('/impresion/desde-foto')}>
            <Icon d={ICONS.camera} size={26} />
            <span class="item-body">
              <span class="item-title">Desde una foto</span>
              <span class="item-sub">Elige la foto de la pieza y te sugiere el laminado</span>
            </span>
          </button>
        )}
      </div>
    </Sheet>
  );
}
