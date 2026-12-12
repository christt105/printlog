/** Body of `POST /api/models` and `PUT /api/models/:id`. `name` is required on creation; on update it renames the model when given. */
export interface ModelInput {
  name?: string;
  notes: string;
  sourceUrl: string | null;
  author: string | null;
  license: string | null;
  tags: string[];
  status: string | null;
}
