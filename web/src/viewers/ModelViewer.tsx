import { useEffect, useRef, useState } from 'preact/hooks';
import {
  AmbientLight,
  Box3,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  GridHelper,
  Group,
  HemisphereLight,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { ThreeMFLoader } from 'three/examples/jsm/loaders/3MFLoader.js';
import { prefersDark } from './prefersDark.ts';
import { ViewerStatus } from './ViewerStatus.tsx';
import './viewers.css';

export interface ModelViewerProps {
  url: string;
  ext: 'stl' | '3mf' | 'obj';
}

const BED_SIZE_MM = 300;
const BED_DIVISIONS = 30;

type LoadState = 'loading' | 'ready' | 'error';

async function loadObject(url: string, ext: ModelViewerProps['ext'], material: Material): Promise<Object3D> {
  if (ext === 'stl') {
    const geometry: BufferGeometry = await new STLLoader().loadAsync(url);
    geometry.computeVertexNormals();
    return new Mesh(geometry, material);
  }
  const object: Group = ext === '3mf' ? await new ThreeMFLoader().loadAsync(url) : await new OBJLoader().loadAsync(url);
  object.traverse((child) => {
    if (child instanceof Mesh) {
      child.material = material;
      if (!child.geometry.getAttribute('normal')) {
        // Normals averaged over vertices shared across sharp edges would shade holes away.
        if (child.geometry.index) child.geometry = child.geometry.toNonIndexed();
        child.geometry.computeVertexNormals();
      }
    }
  });
  return object;
}

function disposeObject(object: Object3D): void {
  object.traverse((child) => {
    if (child instanceof Mesh) {
      child.geometry.dispose();
    }
  });
}

/** Renders an STL, 3MF or OBJ model on a 300x300 mm bed grid with touch orbit controls. */
export function ModelViewer({ url, ext }: ModelViewerProps) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<LoadState>('loading');
  const [size, setSize] = useState<Vector3 | null>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) {
      return;
    }
    setState('loading');
    setSize(null);

    const dark = prefersDark();
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    element.appendChild(renderer.domElement);

    const scene = new Scene();
    scene.add(new AmbientLight(0xffffff, 0.35));
    scene.add(new HemisphereLight(0xffffff, dark ? 0x333333 : 0x999999, 0.8));
    const sun = new DirectionalLight(0xffffff, 1.1);
    sun.position.set(-200, -300, 500);
    scene.add(sun);

    const grid = new GridHelper(BED_SIZE_MM, BED_DIVISIONS, dark ? 0x8a857c : 0x6b6862, dark ? 0x4a4743 : 0xcfcac1);
    grid.rotation.x = Math.PI / 2;
    scene.add(grid);

    const camera = new PerspectiveCamera(40, 1, 1, 5000);
    camera.up.set(0, 0, 1);
    camera.position.set(0, -380, 300);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.screenSpacePanning = true;
    controls.target.set(0, 0, 0);
    controls.update();

    const material = new MeshStandardMaterial({
      color: new Color(dark ? 0xd9d4ca : 0x8f8a80),
      roughness: 0.65,
      metalness: 0.05,
      side: DoubleSide,
    });

    let frame = 0;
    const draw = () => {
      frame = 0;
      renderer.render(scene, camera);
    };
    const requestDraw = () => {
      if (!frame) {
        frame = requestAnimationFrame(draw);
      }
    };
    controls.addEventListener('change', requestDraw);

    const resize = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (width === 0 || height === 0) {
        return;
      }
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      requestDraw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    let disposed = false;
    let model: Object3D | null = null;
    loadObject(url, ext, material)
      .then((object) => {
        if (disposed) {
          disposeObject(object);
          return;
        }
        const box = new Box3().setFromObject(object);
        const dimensions = box.getSize(new Vector3());
        const center = box.getCenter(new Vector3());
        object.position.set(object.position.x - center.x, object.position.y - center.y, object.position.z - box.min.z);
        scene.add(object);
        model = object;

        const radius = Math.max(dimensions.length() / 2, 20);
        const distance = radius / Math.sin((camera.fov * Math.PI) / 360);
        const direction = new Vector3(0.6, -1, 0.75).normalize();
        controls.target.set(0, 0, dimensions.z / 2);
        camera.position.copy(controls.target).addScaledVector(direction, distance * 1.05);
        camera.near = Math.max(distance / 100, 0.1);
        camera.far = distance * 20 + BED_SIZE_MM * 4;
        camera.updateProjectionMatrix();
        controls.update();

        setSize(dimensions);
        setState('ready');
        requestDraw();
      })
      .catch(() => {
        if (!disposed) {
          setState('error');
        }
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      if (model) {
        scene.remove(model);
        disposeObject(model);
      }
      grid.geometry.dispose();
      (grid.material as Material).dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [url, ext]);

  return (
    <div class="viewer" ref={host}>
      {state === 'loading' && <ViewerStatus message="Cargando modelo..." />}
      {state === 'error' && <ViewerStatus message="No se pudo cargar el modelo" />}
      {size && (
        <div class="viewer-readout">
          {size.x.toFixed(1)} x {size.y.toFixed(1)} x {size.z.toFixed(1)} mm
        </div>
      )}
    </div>
  );
}
