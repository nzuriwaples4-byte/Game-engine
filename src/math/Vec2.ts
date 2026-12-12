/** A mutable 2D vector. Methods that return `this` mutate in place; `clone()` first if you need a copy. */
export class Vec2 {
  constructor(
    public x = 0,
    public y = 0,
  ) {}

  static from(v: { x: number; y: number }): Vec2 {
    return new Vec2(v.x, v.y);
  }

  static fromAngle(radians: number, length = 1): Vec2 {
    return new Vec2(Math.cos(radians) * length, Math.sin(radians) * length);
  }

  static distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
    return Math.hypot(b.x - a.x, b.y - a.y);
  }

  clone(): Vec2 {
    return new Vec2(this.x, this.y);
  }

  set(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }

  copy(v: { x: number; y: number }): this {
    this.x = v.x;
    this.y = v.y;
    return this;
  }

  add(v: { x: number; y: number }): this {
    this.x += v.x;
    this.y += v.y;
    return this;
  }

  sub(v: { x: number; y: number }): this {
    this.x -= v.x;
    this.y -= v.y;
    return this;
  }

  scale(s: number): this {
    this.x *= s;
    this.y *= s;
    return this;
  }

  /** Adds `v * s` (a fused multiply-add, handy for integration). */
  addScaled(v: { x: number; y: number }, s: number): this {
    this.x += v.x * s;
    this.y += v.y * s;
    return this;
  }

  dot(v: { x: number; y: number }): number {
    return this.x * v.x + this.y * v.y;
  }

  /** The z component of the 3D cross product. */
  cross(v: { x: number; y: number }): number {
    return this.x * v.y - this.y * v.x;
  }

  get length(): number {
    return Math.hypot(this.x, this.y);
  }

  get lengthSq(): number {
    return this.x * this.x + this.y * this.y;
  }

  get angle(): number {
    return Math.atan2(this.y, this.x);
  }

  normalize(): this {
    const len = this.length;
    if (len > 0) {
      this.x /= len;
      this.y /= len;
    }
    return this;
  }

  /** Clamps the vector's length to at most `max`. */
  limit(max: number): this {
    const lenSq = this.lengthSq;
    if (lenSq > max * max) {
      const s = max / Math.sqrt(lenSq);
      this.x *= s;
      this.y *= s;
    }
    return this;
  }

  rotate(radians: number): this {
    const c = Math.cos(radians);
    const s = Math.sin(radians);
    const x = this.x * c - this.y * s;
    this.y = this.x * s + this.y * c;
    this.x = x;
    return this;
  }

  lerp(v: { x: number; y: number }, t: number): this {
    this.x += (v.x - this.x) * t;
    this.y += (v.y - this.y) * t;
    return this;
  }

  equals(v: { x: number; y: number }, epsilon = 1e-9): boolean {
    return Math.abs(this.x - v.x) <= epsilon && Math.abs(this.y - v.y) <= epsilon;
  }

  toString(): string {
    return `Vec2(${this.x}, ${this.y})`;
  }
}
