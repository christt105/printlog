/** Body of `POST /api/spools` and `PUT /api/spools/:id`. */
export interface SpoolInput {
  brand: string | null;
  material: string;
  color: string | null;
  /** `#rrggbb`. */
  colorHex: string | null;
  initialGrams: number;
  spoolWeightGrams: number | null;
  price: number | null;
  /** `YYYY-MM-DD`. */
  purchasedOn: string | null;
  notes: string;
  archived: boolean;
}
