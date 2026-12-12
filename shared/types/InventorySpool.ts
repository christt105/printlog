export interface InventorySpool {
  id: number;
  brand: string | null;
  material: string;
  color: string | null;
  initialGrams: number;
  price: number | null;
  archived: boolean;
}
