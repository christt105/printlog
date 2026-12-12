import { useState } from 'preact/hooks';
import { ICONS } from '../icons.ts';
import { Icon } from './Icon.tsx';

interface Props {
  /** Image sources to try in order; the placeholder shows when none loads. */
  sources: string[];
  class?: string;
  alt?: string;
  /** Crop to fill (photos) instead of fitting the whole image (slice previews). */
  cover?: boolean;
  /** Icon path shown when there is no image. */
  placeholder?: string;
}

/** Fixed-size image box that never changes size while loading and falls back to the next source on error. */
export function Thumb({ sources, class: className = '', alt = '', cover = false, placeholder = ICONS.layers }: Props) {
  const [failed, setFailed] = useState(0);
  const src = sources[failed];
  return (
    <div class={`thumb ${className}`}>
      {src ? (
        <img
          key={src}
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          class={cover ? 'cover' : ''}
          onError={() => setFailed((n) => n + 1)}
        />
      ) : (
        <Icon d={placeholder} size={22} />
      )}
    </div>
  );
}
