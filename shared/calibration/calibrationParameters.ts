/** Parameters a calibration print usually tests, in Spanish, with their usual unit. */
export const CALIBRATION_PARAMETERS: readonly { name: string; unit: string | null }[] = [
  { name: 'Temperatura', unit: '°C' },
  { name: 'Retracción', unit: 'mm' },
  { name: 'Flujo', unit: '%' },
  { name: 'Pressure advance', unit: null },
  { name: 'Velocidad', unit: 'mm/s' },
];

/** Usual unit of a known parameter (case-insensitive), or `null`. */
export function unitForParameter(parameter: string): string | null {
  const needle = parameter.trim().toLowerCase();
  return CALIBRATION_PARAMETERS.find((p) => p.name.toLowerCase() === needle)?.unit ?? null;
}
