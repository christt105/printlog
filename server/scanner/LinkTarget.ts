/** What the auto linker knows about a slice. */
export interface LinkTarget {
  /** Library-relative path of the G-code. */
  path: string;
  objects: string[];
}
