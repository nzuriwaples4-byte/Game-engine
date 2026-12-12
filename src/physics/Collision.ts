/** Geometry helpers for overlap tests. All boxes are axis-aligned. */

export interface AABB {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Circle {
  x: number;
  y: number;
  r: number;
}

/** Minimum translation to push `a` out of `b`. */
export interface Penetration {
  /** Normal pointing from b towards a. */
  nx: number;
  ny: number;
  depth: number;
}

export function aabbOverlap(a: AABB, b: AABB): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * How to separate two overlapping boxes along the axis of least penetration,
 * or null if they do not overlap.
 */
export function aabbPenetration(a: AABB, b: AABB): Penetration | null {
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (overlapX <= 0 || overlapY <= 0) return null;
  if (overlapX < overlapY) {
    const nx = a.x + a.w / 2 < b.x + b.w / 2 ? -1 : 1;
    return { nx, ny: 0, depth: overlapX };
  }
  const ny = a.y + a.h / 2 < b.y + b.h / 2 ? -1 : 1;
  return { nx: 0, ny, depth: overlapY };
}

export function circleOverlap(a: Circle, b: Circle): boolean {
  const r = a.r + b.r;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy < r * r;
}

export function circleAabbOverlap(c: Circle, b: AABB): boolean {
  const cx = Math.max(b.x, Math.min(c.x, b.x + b.w));
  const cy = Math.max(b.y, Math.min(c.y, b.y + b.h));
  const dx = c.x - cx;
  const dy = c.y - cy;
  return dx * dx + dy * dy < c.r * c.r;
}

export function pointInAabb(px: number, py: number, b: AABB): boolean {
  return px >= b.x && px < b.x + b.w && py >= b.y && py < b.y + b.h;
}

/**
 * Intersects a ray with a box (slab method). Returns the distance along the
 * (normalized) direction to the entry point, or null when it misses within `maxDistance`.
 */
export function rayAabb(
  ox: number,
  oy: number,
  dirX: number,
  dirY: number,
  b: AABB,
  maxDistance = Infinity,
): number | null {
  const len = Math.hypot(dirX, dirY);
  if (len === 0) return null;
  const dx = dirX / len;
  const dy = dirY / len;
  let tmin = -Infinity;
  let tmax = Infinity;
  if (dx !== 0) {
    const t1 = (b.x - ox) / dx;
    const t2 = (b.x + b.w - ox) / dx;
    tmin = Math.max(tmin, Math.min(t1, t2));
    tmax = Math.min(tmax, Math.max(t1, t2));
  } else if (ox < b.x || ox > b.x + b.w) {
    return null;
  }
  if (dy !== 0) {
    const t1 = (b.y - oy) / dy;
    const t2 = (b.y + b.h - oy) / dy;
    tmin = Math.max(tmin, Math.min(t1, t2));
    tmax = Math.min(tmax, Math.max(t1, t2));
  } else if (oy < b.y || oy > b.y + b.h) {
    return null;
  }
  if (tmax < 0 || tmin > tmax) return null;
  const t = Math.max(0, tmin);
  return t <= maxDistance ? t : null;
}
