import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import type { Route, Tab } from './Route.ts';

/** Parses a location hash like `#/laminado/12` or `#/impresion/nueva?slice=3`. */
export function parseRoute(hash: string): Route {
  const [path = '/', query = ''] = (hash.replace(/^#/, '') || '/').split('?');
  const parts = path.split('/').filter(Boolean);
  const id = (value: string | undefined) => (value && /^\d+$/.test(value) ? Number(value) : null);
  const [first, second, third, fourth] = parts;

  if (parts.length === 0) return { name: 'timeline' };
  switch (first) {
    case 'laminado': {
      const sliceId = id(second);
      if (sliceId === null) break;
      if (parts.length === 2) return { name: 'slice', id: sliceId };
      if (parts.length === 3 && third === '3d') return { name: 'sliceViewer', id: sliceId };
      break;
    }
    case 'comparar': {
      const a = id(second);
      const b = id(third);
      if (a !== null && b !== null && parts.length === 3) return { name: 'compare', a, b };
      break;
    }
    case 'impresion': {
      if (second === 'nueva' && parts.length === 2) return { name: 'printNew', query };
      if (second === 'desde-foto' && parts.length === 2) return { name: 'printFromPhoto' };
      const printId = id(second);
      if (printId === null) break;
      if (parts.length === 2) return { name: 'print', id: printId };
      if (parts.length === 3 && third === 'editar') return { name: 'printEdit', id: printId };
      break;
    }
    case 'modelos':
      if (parts.length === 1) return { name: 'models' };
      break;
    case 'modelo': {
      if (second === 'nuevo' && parts.length === 2) return { name: 'modelNew' };
      const modelId = id(second);
      if (modelId === null) break;
      if (parts.length === 2) return { name: 'model', id: modelId };
      if (parts.length === 3 && third === 'editar') return { name: 'modelEdit', id: modelId };
      const fileId = id(fourth);
      if (parts.length === 4 && third === 'archivo' && fileId !== null) return { name: 'modelFile', modelId, fileId };
      break;
    }
    case 'series':
      if (parts.length === 1) return { name: 'seriesList' };
      break;
    case 'serie': {
      const seriesId = id(second);
      if (seriesId !== null && parts.length === 2) return { name: 'series', id: seriesId };
      break;
    }
    case 'filamento':
      if (parts.length === 1) return { name: 'filament' };
      break;
    case 'bobina': {
      if (second === 'nueva' && parts.length === 2) return { name: 'spoolNew' };
      const spoolId = id(second);
      if (spoolId === null) break;
      if (parts.length === 2) return { name: 'spool', id: spoolId };
      if (parts.length === 3 && third === 'editar') return { name: 'spoolEdit', id: spoolId };
      break;
    }
    case 'evento': {
      if (second === 'nuevo' && parts.length === 2) return { name: 'eventNew' };
      const eventId = id(second);
      if (eventId !== null && parts.length === 3 && third === 'editar') return { name: 'eventEdit', id: eventId };
      break;
    }
    case 'ajustes-impresora':
      if (parts.length === 1) return { name: 'printerSettings' };
      break;
  }
  return { name: 'notFound' };
}

/** Value of a query parameter of the current hash route. */
export function hashParam(name: string): string | null {
  const query = location.hash.split('?')[1] ?? '';
  return new URLSearchParams(query).get(name);
}

/** Tab a route is shown under. */
export function tabOf(route: Route): Tab | null {
  switch (route.name) {
    case 'timeline':
    case 'slice':
    case 'compare':
    case 'print':
    case 'printNew':
    case 'printFromPhoto':
    case 'printEdit':
    case 'sliceViewer':
    case 'eventNew':
    case 'eventEdit':
      return 'diary';
    case 'models':
    case 'model':
    case 'modelNew':
    case 'modelEdit':
    case 'modelFile':
      return 'models';
    case 'seriesList':
    case 'series':
      return 'series';
    case 'filament':
    case 'spoolNew':
    case 'spool':
    case 'spoolEdit':
    case 'printerSettings':
      return 'filament';
    case 'soon':
      return route.tab;
    case 'notFound':
      return null;
  }
}

const visited: { hash: string; scrollY: number }[] = [];
let replacing = false;

function currentHash(): string {
  return location.hash || '#/';
}

/**
 * Current route. Going back to the previous hash restores its scroll position; any other
 * navigation starts at the top.
 */
export function useRoute(): Route {
  const [state, setState] = useState(() => ({ route: parseRoute(location.hash), scrollY: 0 }));

  useEffect(() => {
    visited.push({ hash: currentHash(), scrollY: 0 });
    const onChange = () => {
      const hash = currentHash();
      const top = visited.at(-1);
      if (top) top.scrollY = window.scrollY;
      const previous = visited.at(-2);
      let scrollY = 0;
      if (replacing) {
        replacing = false;
        visited.splice(-1, 1, { hash, scrollY: 0 });
      } else if (previous?.hash === hash) {
        visited.pop();
        scrollY = previous.scrollY;
      } else {
        visited.push({ hash, scrollY: 0 });
      }
      setState({ route: parseRoute(hash), scrollY });
    };
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);

  useLayoutEffect(() => {
    window.scrollTo(0, state.scrollY);
  }, [state]);

  return state.route;
}

/** Goes to a hash path, replacing the current entry when asked. */
export function navigate(path: string, replace = false) {
  if (replace) {
    replacing = true;
    history.replaceState(null, '', `#${path}`);
    dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = path;
  }
}

/** Goes back when the previous entry is ours, else to `fallback`. */
export function goBack(fallback: string) {
  if (visited.length > 1) history.back();
  else navigate(fallback);
}

/** Returns to `path`: back when it is the previous entry, else by replacing the current one so it is not left behind. */
export function returnTo(path: string) {
  if (visited.at(-2)?.hash === `#${path}`) history.back();
  else navigate(path, true);
}
