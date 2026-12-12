import type { SpoolRef } from '../../shared/types/SpoolRef.ts';

/** "Elegoo PLA+": brand and material, as in a spool's title. */
export function spoolTitle(spool: Pick<SpoolRef, 'brand' | 'material'>): string {
  return [spool.brand, spool.material].filter(Boolean).join(' ');
}

/** Price of a kilogram of filament, or null when the spool has no price. */
export function pricePerKg(price: number | null, initialGrams: number): number | null {
  return price === null || initialGrams <= 0 ? null : (price / initialGrams) * 1000;
}

/** Fill level of a remaining-filament bar. */
export function fillLevel(percentLeft: number): 'ok' | 'low' | 'empty' {
  if (percentLeft <= 0) return 'empty';
  return percentLeft < 15 ? 'low' : 'ok';
}
