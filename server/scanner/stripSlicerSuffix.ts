/** Removes the `_<MATERIAL>_<duration>` suffix OrcaSlicer adds to exported file names, e.g. `openGrid_4x4_PLA_1h27m`. */
export function stripSlicerSuffix(stem: string): string {
  const match = /^(.+)_[^_]+_(?:\d+[dhms])+$/.exec(stem);
  return match ? match[1]! : stem;
}

/** Removes the `A_` prefix the old Cura and Anet A8 setup put on exported file names, e.g. `A_CorasonPaLore`. */
export function stripLegacyPrefix(stem: string): string {
  const match = /^A_(.+)$/.exec(stem);
  return match ? match[1]! : stem;
}
