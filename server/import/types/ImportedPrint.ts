import type { DefectId } from '../../../shared/types/DefectId.ts';
import type { PrintResult } from '../../../shared/types/PrintResult.ts';

export interface ImportedPrint {
  title: string;
  date: string | null;
  modelNoteName: string | null;
  gcodeNames: string[];
  folder: string | null;
  photos: string[];
  cover: string | null;
  defects: DefectId[];
  otherTags: string[];
  result: PrintResult | null;
  rating: number | null;
  grams: number | null;
  nozzleTemp: number | null;
  bedTemp: number | null;
  layerHeight: number | null;
  filamentText: string | null;
  estimatedText: string | null;
  notes: string;
  conclusion: string;
  related: string[];
  isCalibration: boolean;
}
