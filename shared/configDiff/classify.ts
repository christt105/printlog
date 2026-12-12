/** Keys that describe the profile chain, shown separately from real setting changes. */
export function isProfileKey(key: string): boolean {
  return (
    key === 'inherits' ||
    key === 'inherits_group' ||
    key === 'different_settings_to_system' ||
    key.endsWith('_settings_id') ||
    key.includes('compatible_printers') ||
    key === 'upward_compatible_machine'
  );
}

/** Keys that never carry a comparable setting (embedded image metadata). */
export function isNoiseKey(key: string): boolean {
  return key.includes('thumbnail');
}

/** True for values worth collapsing in the UI: multi-line or escaped-newline gcode, or very long text. */
export function isLongValue(value: string): boolean {
  return value.includes('\n') || value.includes('\\n') || value.length > 120;
}
