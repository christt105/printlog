/** Bottom tab a route belongs to. */
export type Tab = 'diary' | 'models' | 'series' | 'filament';

/** A parsed hash route. */
export type Route =
  | { name: 'timeline' }
  | { name: 'slice'; id: number }
  | { name: 'compare'; a: number; b: number }
  | { name: 'print'; id: number }
  | { name: 'printNew'; query: string }
  | { name: 'printFromPhoto' }
  | { name: 'printEdit'; id: number }
  | { name: 'sliceViewer'; id: number }
  | { name: 'modelFile'; modelId: number; fileId: number }
  | { name: 'models' }
  | { name: 'model'; id: number }
  | { name: 'seriesList' }
  | { name: 'series'; id: number }
  | { name: 'filament' }
  | { name: 'soon'; title: string; tab: Tab; back: string }
  | { name: 'notFound' };
