/** Game-specific components. Plain classes: the ECS keys components by their class. */

export class Player {
  facing: 1 | -1 = 1;
  /** Seconds left in which a jump still counts after walking off a ledge. */
  coyote = 0;
  /** Seconds left in which an early jump press is remembered until landing. */
  jumpBuffer = 0;
  /** True while rising from a jump that can still be cut short by releasing the button. */
  jumping = false;
  invulnerable = 0;
  flash = 0;
  /** No control: dead or celebrating. */
  frozen = false;
}

export class Blob {
  constructor(
    public dir: 1 | -1 = -1,
    public speed = 28,
  ) {}
}

export class Spark {}

export class JumpPad {}

export class Checkpoint {
  lit = false;
}

export class Hearth {}

/** Moves a kinematic body back and forth between two x positions. */
export class Mover {
  constructor(
    public minX: number,
    public maxX: number,
    public speed: number,
  ) {}
}

/** Collision layers (bitmasks). */
export const Layer = {
  player: 1,
  enemy: 2,
  item: 4,
  solid: 8,
} as const;
