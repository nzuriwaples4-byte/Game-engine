/**
 * Position, rotation and scale of an entity. The position is the entity's center:
 * sprites, shapes and colliders are all placed relative to it.
 *
 * The previous step's values are kept so rendering can interpolate between fixed steps,
 * which keeps motion smooth on displays faster than the simulation rate.
 */
export class Transform {
  prevX: number;
  prevY: number;
  prevRotation: number;

  constructor(
    public x = 0,
    public y = 0,
    public rotation = 0,
    public scaleX = 1,
    public scaleY = 1,
  ) {
    this.prevX = x;
    this.prevY = y;
    this.prevRotation = rotation;
  }

  /** Moves without interpolating from the old position (use for spawns and respawns). */
  teleport(x: number, y: number): this {
    this.x = this.prevX = x;
    this.y = this.prevY = y;
    return this;
  }

  /** Stores the current values as the previous ones. The scene does this at the start of every step. */
  snapshot(): void {
    this.prevX = this.x;
    this.prevY = this.y;
    this.prevRotation = this.rotation;
  }

  renderX(alpha: number): number {
    return this.prevX + (this.x - this.prevX) * alpha;
  }

  renderY(alpha: number): number {
    return this.prevY + (this.y - this.prevY) * alpha;
  }

  renderRotation(alpha: number): number {
    return this.prevRotation + (this.rotation - this.prevRotation) * alpha;
  }
}
