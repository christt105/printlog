import { useEffect, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import type { ModelViewerProps } from './ModelViewer.tsx';
import { ViewerStatus } from './ViewerStatus.tsx';
import './viewers.css';

/** Loads the three.js model viewer on demand so it stays out of the main chunk. */
export function LazyModelViewer(props: ModelViewerProps) {
  const [Viewer, setViewer] = useState<ComponentType<ModelViewerProps> | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    import('./ModelViewer.tsx')
      .then((module) => setViewer(() => module.ModelViewer))
      .catch(() => setFailed(true));
  }, []);

  if (Viewer) {
    return <Viewer {...props} />;
  }
  return (
    <div class="viewer">
      <ViewerStatus message={failed ? 'No se pudo cargar el modelo' : 'Cargando modelo...'} />
    </div>
  );
}
