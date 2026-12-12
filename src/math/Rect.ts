/** An axis-aligned rectangle described by its top-left corner and size. */
export class Rect {
  constructor(
    public x = 0,
    public y = 0,
    public w = 0,
    public h = 0,
  ) {}

  /** Builds a rect from its center point and full size. */
  static fromCenter(cx: number, cy: number, w: number, h: number): Rect {
    return new Rect(cx - w / 2, cy - h / 2, w, h);
  }

  get left(): number {
    return this.x;
  }
  get right(): number {
    return this.x + this.w;
  }
  get top(): number {
    return this.y;
  }
  get bottom(): number {
    return this.y + this.h;
  }
  get centerX(): number {
    return this.x + this.w / 2;
  }
  get centerY(): number {
    return this.y + this.h / 2;
  }

  set(x: number, y: number, w: number, h: number): this {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    return this;
  }

  clone(): Rect {
    return new Rect(this.x, this.y, this.w, this.h);
  }

  contains(px: number, py: number): boolean {
    return px >= this.x && px < this.x + this.w && py >= this.y && py < this.y + this.h;
  }

  /** True when the two rects overlap by a non-zero area (touching edges do not count). */
  intersects(o: Rect): boolean {
    return this.x < o.x + o.w && this.x + this.w > o.x && this.y < o.y + o.h && this.y + this.h > o.y;
  }

  /** Grows the rect by `dx`/`dy` on every side (negative values shrink it). */
  inflate(dx: number, dy = dx): this {
    this.x -= dx;
    this.y -= dy;
    this.w += dx * 2;
    this.h += dy * 2;
    return this;
  }

  /** The overlapping region of two rects, or null when they do not intersect. */
  intersection(o: Rect): Rect | null {
    const x = Math.max(this.x, o.x);
    const y = Math.max(this.y, o.y);
    const r = Math.min(this.right, o.right);
    const b = Math.min(this.bottom, o.bottom);
    if (r <= x || b <= y) return null;
    return new Rect(x, y, r - x, b - y);
  }

  /** The smallest rect containing both rects. */
  union(o: Rect): Rect {
    const x = Math.min(this.x, o.x);
    const y = Math.min(this.y, o.y);
    return new Rect(x, y, Math.max(this.right, o.right) - x, Math.max(this.bottom, o.bottom) - y);
  }
}
