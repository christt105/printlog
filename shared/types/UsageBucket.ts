/** Grams, cost and print count attributed to one model or series; `id` is null for the "Sin modelo" / "Sin serie" bucket. */
export interface UsageBucket {
  id: number | null;
  name: string;
  grams: number;
  cost: number;
  prints: number;
}
