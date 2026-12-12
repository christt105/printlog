export interface SpoolRow {
  id: number;
  brand: string | null;
  material: string;
  color: string | null;
  color_hex: string | null;
  initial_grams: number;
  spool_weight_grams: number | null;
  price: number | null;
  purchased_on: string | null;
  notes: string;
  archived: number;
  created_at: string;
  updated_at: string;
}
