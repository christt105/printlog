import { useEffect, useRef, useState } from 'preact/hooks';
import { WebGLPreview } from 'gcode-preview';
import { measureGcode } from './measureGcode.ts';
import { prefersDark } from './prefersDark.ts';
import { ViewerStatus } from './ViewerStatus.tsx';
import './viewers.css';

export interface GcodeViewerProps {
  url: string;
}

type LoadState = 'loading' | 'ready' | 'error';

/** Renders G-code toolpaths layer by layer with a touch friendly layer slider. */
export function GcodeViewer({ url }: GcodeViewerProps) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const preview = useRef<WebGLPreview | null>(null);
  const pending = useRef(0);
  const [state, setState] = useState<LoadState>('loading');
  const [layerCount, setLayerCount] = useState(0);
  const [layer, setLayer] = useState(0);
  const [travel, setTravel] = useState(false);

  useEffect(() => {
    const element = host.current;
    const target = canvas.current;
    if (!element || !target) {
      return;
    }
    setState('loading');
    setLayerCount(0);
    setLayer(0);
    setTravel(false);

    const dark = prefersDark();
    let instance: WebGLPreview | null = null;
    const observer = new ResizeObserver(() => {
      if (instance && element.clientWidth > 0 && element.clientHeight > 0) {
        instance.resize();
      }
    });
    observer.observe(element);

    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error(String(response.status));
        }
        return response.text();
      })
      .then((text) => {
        const diagonal = measureGcode(text);
        if (diagonal === null) {
          throw new Error('empty');
        }
        const { width, height } = element.getBoundingClientRect();
        const aspect = width > 0 && height > 0 ? width / height : 1;
        const distance = Math.max((diagonal * 2.4) / Math.min(1, aspect), 140);
        const created = new WebGLPreview({
          canvas: target,
          buildVolume: { x: 300, y: 300, z: 340 },
          backgroundColor: dark ? '#262422' : '#f1efeb',
          travelColor: dark ? '#6b8cff' : '#2563eb',
          extrusionColor: dark ? '#fb923c' : '#c2410c',
          topLayerColor: dark ? '#fde68a' : '#7c2d12',
          renderTravel: false,
          lineWidth: 2,
          initialCameraPosition: [-distance * 0.25, distance * 0.6, distance * 0.75],
        });
        instance = created;
        preview.current = created;
        created.processGCode(text);
        const count = created.layers.length;
        created.endLayer = count;
        created.render();
        setLayerCount(count);
        setLayer(count);
        setState('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState('error');
        }
      });

    return () => {
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(pending.current);
      preview.current = null;
      instance?.dispose();
    };
  }, [url]);

  const rerender = () => {
    cancelAnimationFrame(pending.current);
    pending.current = requestAnimationFrame(() => preview.current?.render());
  };

  const onLayer = (value: number) => {
    setLayer(value);
    if (preview.current) {
      preview.current.endLayer = value;
      rerender();
    }
  };

  const onTravel = (value: boolean) => {
    setTravel(value);
    if (preview.current) {
      preview.current.renderTravel = value;
      rerender();
    }
  };

  return (
    <div>
      <div class="viewer" ref={host}>
        <canvas ref={canvas} />
        {state === 'loading' && <ViewerStatus message="Cargando G-code..." />}
        {state === 'error' && <ViewerStatus message="No se pudo cargar el G-code" />}
      </div>
      {state === 'ready' && (
        <div class="gcode-layers">
          <div class="gcode-layers-row">
            <strong>
              Capa {layer} de {layerCount}
            </strong>
            <label class="gcode-travel">
              <input type="checkbox" checked={travel} onChange={(event) => onTravel(event.currentTarget.checked)} />
              Desplazamientos
            </label>
          </div>
          <input
            type="range"
            min={1}
            max={layerCount}
            value={layer}
            aria-label="Capa"
            onInput={(event) => onLayer(Number(event.currentTarget.value))}
          />
        </div>
      )}
    </div>
  );
}
