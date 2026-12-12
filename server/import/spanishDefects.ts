import type { DefectId } from '../../shared/types/DefectId.ts';

export const SPANISH_DEFECT_TAGS: Record<string, DefectId> = {
  hilos: 'stringing',
  stringing: 'stringing',
  sobreextrusion: 'overextrusion',
  subextrusion: 'underextrusion',
  'primera-capa': 'first_layer',
  adhesion: 'adhesion',
  warping: 'warping',
  'capas-desplazadas': 'layer_shift',
  'capas-separadas': 'layer_separation',
  grumos: 'blobs',
  'pata-de-elefante': 'elephant_foot',
  puentes: 'bridging',
  voladizos: 'overhangs',
  soportes: 'supports',
  atasco: 'clog',
  medidas: 'dimensions',
  superficie: 'surface',
};
