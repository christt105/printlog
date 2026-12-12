/** Body of `POST /api/series` and `PUT /api/series/:id`. */
export interface SeriesInput {
  name: string;
  goal: string;
  conclusion: string;
}
