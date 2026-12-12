export type BodyType = 'dynamic' | 'kinematic' | 'static';

export interface Contacts {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export interface BodyOptions {
  type?: BodyType;
  vx?: number;
  vy?: number;
  ax?: number;
  ay?: number;
  /** Multiplier for the world's gravity. Default 1 for dynamic bodies. */
  gravityScale?: number;
  /** Exponential velocity damping per second (0 = none). */
  dragX?: number;
  dragY?: number;
  /**
   * Speed caps in pixels per second, applied in both directions. For a platformer's terminal
   * fall speed, clamp `vy` yourself so upward launches are not cut short.
   */
  maxVx?: number;
  maxVy?: number;
  /** 0 = stop dead on impact, 1 = perfectly elastic. */
  bounce?: number;
  /** Relative mass when two dynamic bodies push each other apart. Default 1. */
  mass?: number;
}

/**
 * Arcade-style rigid body. Needs a `Transform`, and a `Collider` to collide with anything.
 *
 * - `dynamic` bodies are moved by velocity, gravity and collisions.
 * - `kinematic` bodies are moved by velocity only and push dynamic bodies (moving platforms).
 * - `static` bodies never move (walls, crates). Tilemaps are cheaper for level geometry.
 */
export class Body {
  type: BodyType;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  gravityScale: number;
  dragX: number;
  dragY: number;
  maxVx: number;
  maxVy: number;
  bounce: number;
  mass: number;
  /** Which sides touched something during the last physics step. */
  readonly touching: Contacts = { up: false, down: false, left: false, right: false };
  /** `touching` from the step before, to detect landings (`touching.down && !wasTouching.down`). */
  readonly wasTouching: Contacts = { up: false, down: false, left: false, right: false };
  /**
   * The entity this body is standing on, if it stood on a collider entity (not a tile) last step.
   * Dynamic bodies standing on a kinematic body are carried along with it (moving platforms).
   */
  ground: number | null = null;

  constructor(opts: BodyOptions = {}) {
    this.type = opts.type ?? 'dynamic';
    this.vx = opts.vx ?? 0;
    this.vy = opts.vy ?? 0;
    this.ax = opts.ax ?? 0;
    this.ay = opts.ay ?? 0;
    this.gravityScale = opts.gravityScale ?? (this.type === 'dynamic' ? 1 : 0);
    this.dragX = opts.dragX ?? 0;
    this.dragY = opts.dragY ?? 0;
    this.maxVx = opts.maxVx ?? Infinity;
    this.maxVy = opts.maxVy ?? Infinity;
    this.bounce = opts.bounce ?? 0;
    this.mass = opts.mass ?? 1;
  }

  /** True on the step the body landed on something. */
  get justLanded(): boolean {
    return this.touching.down && !this.wasTouching.down;
  }

  /** @internal */
  resetContacts(): void {
    const t = this.touching;
    const w = this.wasTouching;
    w.up = t.up;
    w.down = t.down;
    w.left = t.left;
    w.right = t.right;
    t.up = t.down = t.left = t.right = false;
  }
}

export interface ColliderOptions {
  offsetX?: number;
  offsetY?: number;
  /** Bitmask of the layers this collider is on. Default 1. */
  layer?: number;
  /** Bitmask of the layers this collider interacts with. Default all. */
  mask?: number;
  /** Triggers report overlaps but never push anything. */
  trigger?: boolean;
  /** Collide with the physics system's tilemap. Default true. */
  collidesWithTiles?: boolean;
}

/** An axis-aligned box centered on the transform (plus offset), used for collisions and triggers. */
export class Collider {
  offsetX: number;
  offsetY: number;
  layer: number;
  mask: number;
  trigger: boolean;
  collidesWithTiles: boolean;

  constructor(
    public width: number,
    public height: number,
    opts: ColliderOptions = {},
  ) {
    this.offsetX = opts.offsetX ?? 0;
    this.offsetY = opts.offsetY ?? 0;
    this.layer = opts.layer ?? 1;
    this.mask = opts.mask ?? 0xffffffff;
    this.trigger = opts.trigger ?? false;
    this.collidesWithTiles = opts.collidesWithTiles ?? true;
  }

  /** True when two colliders' layers and masks allow them to interact. */
  static canInteract(a: Collider, b: Collider): boolean {
    return (a.layer & b.mask) !== 0 && (b.layer & a.mask) !== 0;
  }
}
