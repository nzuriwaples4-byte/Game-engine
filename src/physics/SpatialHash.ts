import type { AABB } from './Collision';

/**
 * A uniform-grid broadphase. Insert boxes each step, then ask for candidates near a box.
 * Much faster than checking every pair once there are more than a few dozen colliders.
 */
export class SpatialHash<T> {
  private readonly cells = new Map<number, T[]>();
  private readonly pool: T[][] = [];

  constructor(readonly cellSize = 64) {
    if (!(cellSize > 0)) throw new Error('SpatialHash: cellSize must be positive');
  }

  clear(): void {
    for (const bucket of this.cells.values()) {
      bucket.length = 0;
      this.pool.push(bucket);
    }
    this.cells.clear();
  }

  insert(item: T, box: AABB): void {
    const cs = this.cellSize;
    const x0 = Math.floor(box.x / cs);
    const y0 = Math.floor(box.y / cs);
    const x1 = Math.floor((box.x + box.w) / cs);
    const y1 = Math.floor((box.y + box.h) / cs);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const key = SpatialHash.key(cx, cy);
        let bucket = this.cells.get(key);
        if (!bucket) {
          bucket = this.pool.pop() ?? [];
          this.cells.set(key, bucket);
        }
        bucket.push(item);
      }
    }
  }

  /** Items whose cells overlap `box` (each at most once). Do a precise test on the results. */
  query(box: AABB, out: T[] = []): T[] {
    const cs = this.cellSize;
    const x0 = Math.floor(box.x / cs);
    const y0 = Math.floor(box.y / cs);
    const x1 = Math.floor((box.x + box.w) / cs);
    const y1 = Math.floor((box.y + box.h) / cs);
    const seen = new Set<T>();
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const bucket = this.cells.get(SpatialHash.key(cx, cy));
        if (!bucket) continue;
        for (const item of bucket) {
          if (!seen.has(item)) {
            seen.add(item);
            out.push(item);
          }
        }
      }
    }
    return out;
  }

  /** Number of occupied cells (for debugging). */
  get cellCount(): number {
    return this.cells.size;
  }

  // Packs two signed 26-bit cell coordinates into one safe integer key.
  private static key(cx: number, cy: number): number {
    return (cx + 0x2000000) * 0x4000000 + (cy + 0x2000000);
  }
}
