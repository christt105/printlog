const formatters = new Map<number, Intl.NumberFormat>();

/** Spanish number with at most `decimals` fraction digits: 0,2 / 12,5 / 210. */
export function formatNumber(value: number, decimals = 1): string {
  let format = formatters.get(decimals);
  if (!format) {
    format = new Intl.NumberFormat('es-ES', { maximumFractionDigits: decimals, useGrouping: true });
    formatters.set(decimals, format);
  }
  return format.format(value);
}

/** Grams: "3,9 g", "124 g". */
export function formatGrams(grams: number): string {
  return `${formatNumber(grams, grams < 100 ? 1 : 0)} g`;
}

/** Filament length from millimetres: "1,32 m". */
export function formatLength(mm: number): string {
  return `${formatNumber(mm / 1000, 2)} m`;
}

/** Money in euros: "0,45 €". */
export function formatCost(value: number): string {
  return `${formatNumber(value, 2)} €`;
}

/** Temperature: "210 °C". */
export function formatTemp(celsius: number): string {
  return `${formatNumber(celsius, 0)} °C`;
}

/** Millimetres: "0,2 mm". */
export function formatMm(mm: number): string {
  return `${formatNumber(mm, 2)} mm`;
}

/** File size: "812 KB", "3,4 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${formatNumber(bytes / 1024, 0)} KB`;
  return `${formatNumber(bytes / (1024 * 1024), 1)} MB`;
}
