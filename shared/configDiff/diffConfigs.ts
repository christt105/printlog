import type { ConfigChange } from '../types/ConfigChange.ts';
import type { ConfigDiff } from '../types/ConfigDiff.ts';
import type { ConfigEntry } from '../types/ConfigEntry.ts';
import { isLongValue, isNoiseKey, isProfileKey } from './classify.ts';
import { CONFIG_GROUPS, groupOf } from './groups.ts';
import { labelOf } from './labels.ts';
import { normalizeValue } from './normalize.ts';

function entry(key: string, value: string): ConfigEntry {
  return { key, label: labelOf(key), group: groupOf(key), value, long: isLongValue(value) };
}

function byGroupThenKey<T extends { key: string; group: string }>(items: T[]): void {
  const order = (group: string): number => (CONFIG_GROUPS as readonly string[]).indexOf(group);
  items.sort((x, y) => order(x.group) - order(y.group) || x.key.localeCompare(y.key));
}

/**
 * Compares two OrcaSlicer config maps. Values are normalized before comparing; reported values stay raw.
 * Profile-chain keys land in `profiles`, thumbnail keys are ignored.
 */
export function diffConfigs(a: Record<string, string>, b: Record<string, string>): ConfigDiff {
  const diff: ConfigDiff = { changed: [], profiles: [], onlyA: [], onlyB: [], sameCount: 0 };
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    if (isNoiseKey(key)) continue;
    const inA = Object.hasOwn(a, key);
    const inB = Object.hasOwn(b, key);
    if (inA && !inB) diff.onlyA.push(entry(key, a[key]));
    else if (!inA && inB) diff.onlyB.push(entry(key, b[key]));
    else if (normalizeValue(a[key]) === normalizeValue(b[key])) diff.sameCount += 1;
    else {
      const change: ConfigChange = {
        key,
        label: labelOf(key),
        group: groupOf(key),
        a: a[key],
        b: b[key],
        long: isLongValue(a[key]) || isLongValue(b[key]),
      };
      (isProfileKey(key) ? diff.profiles : diff.changed).push(change);
    }
  }
  byGroupThenKey(diff.changed);
  byGroupThenKey(diff.profiles);
  byGroupThenKey(diff.onlyA);
  byGroupThenKey(diff.onlyB);
  return diff;
}
