export interface ImportedModel {
  name: string;
  sourceUrl: string | null;
  author: string | null;
  license: string | null;
  status: string | null;
  tags: string[];
  folder: string | null;
  coverUrl: string | null;
  notes: string;
}
