/** Result of weighing a spool on a scale. */
export interface WeighingResult {
  /** Filament left according to the scale: scale reading minus the empty spool. */
  realRemainingGrams: number;
  /** Real minus estimated remaining; negative when the spool holds less than the prints suggest. */
  differenceGrams: number;
}

/**
 * Compares a scale reading (spool included) with the remaining grams estimated from the prints.
 * Returns null when the reading or the empty spool weight is missing or not a valid number.
 */
export function weighSpool(
  scaleGrams: number | null,
  emptySpoolGrams: number | null,
  estimatedRemainingGrams: number,
): WeighingResult | null {
  if (scaleGrams === null || emptySpoolGrams === null) return null;
  if (!Number.isFinite(scaleGrams) || !Number.isFinite(emptySpoolGrams) || scaleGrams < 0 || emptySpoolGrams < 0) return null;
  const realRemainingGrams = scaleGrams - emptySpoolGrams;
  return { realRemainingGrams, differenceGrams: realRemainingGrams - estimatedRemainingGrams };
}
