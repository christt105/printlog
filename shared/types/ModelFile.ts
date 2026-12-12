export interface ModelFile {
  id: number;
  modelId: number | null;
  path: string;
  fileName: string;
  ext: string;
  size: number | null;
  /** True for formats the web viewer can show (stl, 3mf, obj, step). */
  viewable: boolean;
  missingSince: string | null;
}
