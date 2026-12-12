/** Running bounding box of extruding moves. */
export class GcodeExtent {
  minX = Infinity;
  maxX = -Infinity;
  minY = Infinity;
  maxY = -Infinity;
  maxZ = 0;
  found = false;

  add(x: number, y: number, z: number): void {
    this.found = true;
    this.minX = Math.min(this.minX, x);
    this.maxX = Math.max(this.maxX, x);
    this.minY = Math.min(this.minY, y);
    this.maxY = Math.max(this.maxY, y);
    this.maxZ = Math.max(this.maxZ, z);
  }

  diagonal(): number {
    return Math.hypot(this.maxX - this.minX, this.maxY - this.minY, this.maxZ);
  }
}
