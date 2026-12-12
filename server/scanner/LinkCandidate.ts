/** A model as the auto linker sees it. */
export interface LinkCandidate {
  modelId: number;
  name: string;
  /** Stems of every file of the model. */
  fileStems: string[];
  /** True when the model is a folder in one of the folder model dirs, preferred on ties. */
  preferred: boolean;
}
