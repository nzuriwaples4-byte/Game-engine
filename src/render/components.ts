import type { Texture } from './Texture';

export interface SpriteOptions {
  frame?: number;
  anchorX?: number;
  anchorY?: number;
  flipX?: boolean;
  flipY?: boolean;
  alpha?: number;
  /** Draw order: higher layers are drawn on top. */
  layer?: number;
  visible?: boolean;
  /** Pixel offset from the transform position. */
  offsetX?: number;
  offsetY?: number;
}

/** Draws a frame of a texture at the entity's transform. */
export class Sprite {
  frame: number;
  anchorX: number;
  anchorY: number;
  flipX: boolean;
  flipY: boolean;
  alpha: number;
  layer: number;
  visible: boolean;
  offsetX: number;
  offsetY: number;
  /** When set, the sprite is drawn as a flat silhouette of this color (hit flashes). */
  flashColor: string | null = null;

  constructor(
    public texture: Texture,
    opts: SpriteOptions = {},
  ) {
    this.frame = opts.frame ?? 0;
    this.anchorX = opts.anchorX ?? 0.5;
    this.anchorY = opts.anchorY ?? 0.5;
    this.flipX = opts.flipX ?? false;
    this.flipY = opts.flipY ?? false;
    this.alpha = opts.alpha ?? 1;
    this.layer = opts.layer ?? 0;
    this.visible = opts.visible ?? true;
    this.offsetX = opts.offsetX ?? 0;
    this.offsetY = opts.offsetY ?? 0;
  }
}

export interface ShapeOptions {
  layer?: number;
  alpha?: number;
  visible?: boolean;
  /** Outline color; when set without `fill: true` only the outline is drawn. */
  stroke?: string;
  lineWidth?: number;
}

/** A flat-colored rectangle or circle centered on the entity. Great for prototyping. */
export class Shape {
  layer: number;
  alpha: number;
  visible: boolean;
  stroke: string | null;
  lineWidth: number;

  constructor(
    public kind: 'rect' | 'circle',
    /** Rect width, or circle diameter. */
    public width: number,
    /** Rect height, or circle diameter. */
    public height: number,
    public color: string | null,
    opts: ShapeOptions = {},
  ) {
    this.layer = opts.layer ?? 0;
    this.alpha = opts.alpha ?? 1;
    this.visible = opts.visible ?? true;
    this.stroke = opts.stroke ?? null;
    this.lineWidth = opts.lineWidth ?? 1;
  }

  static rect(width: number, height: number, color: string | null, opts?: ShapeOptions): Shape {
    return new Shape('rect', width, height, color, opts);
  }

  static circle(radius: number, color: string | null, opts?: ShapeOptions): Shape {
    return new Shape('circle', radius * 2, radius * 2, color, opts);
  }
}
