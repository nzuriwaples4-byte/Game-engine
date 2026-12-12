import { damp, clamp } from '../math/MathUtils';
import { Random } from '../math/Random';
import { Rect } from '../math/Rect';

export interface FollowOptions {
  /** Seconds to close half the distance to the target. 0 = locked on. Default 0.1. */
  halfLife?: number;
  /** Width/height of a box around the screen center inside which the target can move freely. */
  deadzone?: { w: number; h: number };
  /** Offset added to the target position (e.g. look ahead of the player). */
  offsetX?: number;
  offsetY?: number;
}

/**
 * A 2D camera. `x`/`y` is the world point at the center of the screen.
 * It can follow a target smoothly with a deadzone, clamp to level bounds, zoom and shake.
 */
export class Camera {
  x = 0;
  y = 0;
  zoom = 1;
  /** World-space rect the view is kept inside, or null for no limit. */
  bounds: Rect | null = null;
  /** Maximum shake offset in pixels at full trauma. */
  maxShake = 6;
  /** Trauma lost per second. */
  shakeDecay = 1.6;

  prevX = 0;
  prevY = 0;

  private target: { x: number; y: number } | null = null;
  private follow_: Required<Omit<FollowOptions, 'deadzone'>> & { deadzone: { w: number; h: number } | null } = {
    halfLife: 0.1,
    deadzone: null,
    offsetX: 0,
    offsetY: 0,
  };
  private trauma = 0;
  private shakeX = 0;
  private shakeY = 0;
  private readonly rng = new Random(0x5eed);

  constructor(
    /** Viewport size in virtual pixels. */
    public width: number,
    public height: number,
  ) {}

  /** Width of the visible world area. */
  get viewWidth(): number {
    return this.width / this.zoom;
  }

  get viewHeight(): number {
    return this.height / this.zoom;
  }

  /** The visible world rectangle (ignoring shake). */
  get view(): Rect {
    return Rect.fromCenter(this.x, this.y, this.viewWidth, this.viewHeight);
  }

  /** Current shake amount in [0, 1]. */
  get shakeAmount(): number {
    return this.trauma;
  }

  /** Follows anything with `x`/`y` (such as a Transform). Pass null to stop. */
  follow(target: { x: number; y: number } | null, options: FollowOptions = {}): void {
    this.target = target;
    this.follow_ = {
      halfLife: options.halfLife ?? 0.1,
      deadzone: options.deadzone ?? null,
      offsetX: options.offsetX ?? 0,
      offsetY: options.offsetY ?? 0,
    };
  }

  /** Centers the camera on a point immediately (no smoothing, no interpolation). */
  lookAt(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.clampToBounds();
    this.prevX = this.x;
    this.prevY = this.y;
  }

  /** Jumps straight to the follow target, e.g. after a level loads or the player respawns. */
  snapToTarget(): void {
    if (this.target) this.lookAt(this.target.x + this.follow_.offsetX, this.target.y + this.follow_.offsetY);
  }

  /** Adds trauma in [0, 1]. Shake strength grows with trauma squared, so small hits stay subtle. */
  shake(amount: number): void {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }

  /** Advances follow, bounds and shake by one fixed step. */
  update(dt: number): void {
    this.prevX = this.x;
    this.prevY = this.y;

    if (this.target) {
      const f = this.follow_;
      const tx = this.target.x + f.offsetX;
      const ty = this.target.y + f.offsetY;
      let goalX = this.x;
      let goalY = this.y;
      if (f.deadzone) {
        const hw = f.deadzone.w / 2;
        const hh = f.deadzone.h / 2;
        if (tx > this.x + hw) goalX = tx - hw;
        else if (tx < this.x - hw) goalX = tx + hw;
        if (ty > this.y + hh) goalY = ty - hh;
        else if (ty < this.y - hh) goalY = ty + hh;
      } else {
        goalX = tx;
        goalY = ty;
      }
      this.x = damp(this.x, goalX, f.halfLife, dt);
      this.y = damp(this.y, goalY, f.halfLife, dt);
    }
    this.clampToBounds();

    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - this.shakeDecay * dt);
      const s = this.trauma * this.trauma * this.maxShake;
      this.shakeX = this.rng.range(-1, 1) * s;
      this.shakeY = this.rng.range(-1, 1) * s;
    } else {
      this.shakeX = this.shakeY = 0;
    }
  }

  /** Interpolated position including shake, used for drawing. */
  renderPosition(alpha: number): { x: number; y: number } {
    return {
      x: this.prevX + (this.x - this.prevX) * alpha + this.shakeX,
      y: this.prevY + (this.y - this.prevY) * alpha + this.shakeY,
    };
  }

  /** Converts a world point to a point in virtual screen pixels. */
  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return {
      x: (wx - this.x) * this.zoom + this.width / 2,
      y: (wy - this.y) * this.zoom + this.height / 2,
    };
  }

  /** Converts a point in virtual screen pixels (e.g. the mouse) to world space. */
  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return {
      x: (sx - this.width / 2) / this.zoom + this.x,
      y: (sy - this.height / 2) / this.zoom + this.y,
    };
  }

  private clampToBounds(): void {
    const b = this.bounds;
    if (!b) return;
    const hw = this.viewWidth / 2;
    const hh = this.viewHeight / 2;
    this.x = b.w <= hw * 2 ? b.centerX : clamp(this.x, b.x + hw, b.right - hw);
    this.y = b.h <= hh * 2 ? b.centerY : clamp(this.y, b.y + hh, b.bottom - hh);
  }
}
