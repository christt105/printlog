/**
 * Identifies the current picture of a slice. A drawn preview changes when the renderer does, while the G-code
 * (and its hash) stays the same; `render` is null for embedded thumbnails.
 */
export function thumbnailVersion(hash: string, render: number | null): string {
  return render === null ? hash : `${hash}-r${render}`;
}
