/** Lowercase extensions (without the dot) that the scanner records as model files. */
export const MODEL_EXTENSIONS: ReadonlySet<string> = new Set([
  'stl',
  '3mf',
  'obj',
  'step',
  'stp',
  'iges',
  'igs',
  'amf',
  'ply',
  'scad',
  'fcstd',
  'f3d',
  'f3z',
  'sldprt',
  'sldasm',
  'blend',
  'skp',
]);

/** Model formats the web viewer can display. */
export const VIEWABLE_EXTENSIONS: ReadonlySet<string> = new Set(['stl', '3mf', 'obj', 'step', 'stp']);
