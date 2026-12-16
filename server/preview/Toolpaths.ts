/** The extruding moves of a G-code file, as straight segments in millimetres. */
export interface Toolpaths {
  /** `x0, y0, z0, x1, y1, z1` per segment. */
  segments: Float32Array;
  /** Tool (extruder) index per segment. */
  tools: Uint8Array;
  count: number;
}
