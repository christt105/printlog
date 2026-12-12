import { useEffect, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import type { GcodeViewerProps } from './GcodeViewer.tsx';
import { ViewerStatus } from './ViewerStatus.tsx';
import './viewers.css';

/** Loads the G-code viewer on demand so gcode-preview and three stay out of the main chunk. */
export function LazyGcodeViewer(props: GcodeViewerProps) {
  const [Viewer, setViewer] = useState<ComponentType<GcodeViewerProps> | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    import('./GcodeViewer.tsx')
      .then((module) => setViewer(() => module.GcodeViewer))
      .catch(() => setFailed(true));
  }, []);

  if (Viewer) {
    return <Viewer {...props} />;
  }
  return (
    <div class="viewer">
      <ViewerStatus message={failed ? 'No se pudo cargar el G-code' : 'Cargando G-code...'} />
    </div>
  );
}
