/**
 * True when the slicing settings print the part without a top: spiral vase mode, or no top layers and no infill
 * under them. Slicers render the embedded thumbnail from the mesh, which looks closed in both cases.
 */
export function isOpenPart(config: Record<string, string>): boolean {
  const spiral = config['spiral_mode'] ?? config['spiral_vase'];
  if (spiral === '1') return true;
  const topLayers = config['top_shell_layers'] ?? config['top_solid_layers'];
  const infill = config['sparse_infill_density'] ?? config['fill_density'];
  return topLayers === '0' && infill !== undefined && Number.parseFloat(infill) === 0;
}
