/** Removes the `_<MATERIAL>_<duration>` suffix OrcaSlicer adds to exported file names, e.g. `openGrid_4x4_PLA_1h27m`. */
export function stripSlicerSuffix(stem: string): string {
  const match = /^(.+)_[^_]+_(?:\d+[dhms])+$/.exec(stem);
  return match ? match[1]! : stem;
}
