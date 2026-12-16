import type { GcodeThumbnail } from '../gcode/GcodeThumbnail.ts';
import { parseToolpaths } from './parseToolpaths.ts';
import { renderToolpaths } from './renderToolpaths.ts';

/** Bump when the drawing changes, so previews drawn by an older version are drawn again. */
export const PREVIEW_VERSION = 1;

function colorList(value: string | undefined): (string | null)[] {
  return (value ?? '').split(';').map((c) => c.trim().replace(/^"|"$/g, '') || null);
}

/**
 * Draws the preview of a G-code file without an embedded thumbnail from its toolpaths, in the filament colour of
 * each extruder when the slicer settings name one. Null when the file has no extruding moves.
 */
export function renderGcodePreview(text: string, config: Record<string, string>, nozzleDiameter: number | null): GcodeThumbnail | null {
  const filament = colorList(config['filament_colour']);
  const extruder = colorList(config['extruder_colour']);
  const colors = Array.from({ length: Math.max(filament.length, extruder.length) }, (_, i) => filament[i] ?? extruder[i] ?? null);
  return renderToolpaths(parseToolpaths(text), { colors, lineWidth: nozzleDiameter ?? undefined });
}
