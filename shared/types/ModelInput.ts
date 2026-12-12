/**
 * Body of `POST /api/models` and `PUT /api/models/:id`. `name` is required for manual models and ignored for
 * models defined by a library folder.
 */
export interface ModelInput {
  name?: string;
  notes: string;
  sourceUrl: string | null;
  author: string | null;
  license: string | null;
  tags: string[];
  status: string | null;
}
