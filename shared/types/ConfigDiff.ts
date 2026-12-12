import type { ConfigChange } from './ConfigChange.ts';
import type { ConfigEntry } from './ConfigEntry.ts';

export interface ConfigDiff {
  changed: ConfigChange[];
  profiles: ConfigChange[];
  onlyA: ConfigEntry[];
  onlyB: ConfigEntry[];
  sameCount: number;
}
