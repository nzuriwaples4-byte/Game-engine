import { EventEmitter } from '../core/EventEmitter';
import { Transform } from '../ecs/Transform';
import type { ComponentType, Entity, System, World } from '../ecs/World';
import type { Rect } from '../math/Rect';
import type { Tilemap, TileRaycastHit } from '../tilemap/Tilemap';
import { aabbOverlap, aabbPenetration, type AABB } from './Collision';
import { Body, Collider } from './components';
import { SpatialHash } from './SpatialHash';

export interface CollisionEvent {
  a: Entity;
  b: Entity;
  /** Contact normal pointing from b towards a: the direction `a` was pushed. */
  nx: number;
  ny: number;
}

export interface TriggerEvent {
  a: Entity;
  b: Entity;
}

export interface PhysicsEvents {
  /** Two solid colliders touched and were separated (every step they stay in contact). */
  collision: CollisionEvent;
  /** A trigger started overlapping another collider. */
  triggerEnter: TriggerEvent;
  /** A trigger is still overlapping another collider. */
  triggerStay: TriggerEvent;
  /** A trigger stopped overlapping another collider (or one of them was destroyed). */
  triggerExit: TriggerEvent;
}

export interface PhysicsOptions {
  gravityX?: number;
  /** Pixels per second squared. Default 0 (top-down); platformers usually want ~800-1200. */
  gravityY?: number;
  /** Level geometry to collide against. */
  tilemap?: Tilemap | null;
  /** Keeps dynamic bodies inside this rect. */
  worldBounds?: Rect | null;
  /** Broadphase cell size in pixels. Default 64. */
  cellSize?: number;
}

const EPSILON = 1e-6;

/**
 * Arcade physics: integrates velocities, resolves bodies against a tilemap (axis by axis,
 * sub-stepped so fast bodies cannot tunnel), separates overlapping colliders and reports
 * collisions and trigger overlaps.
 *
 * ```ts
 * const physics = world.addSystem(new PhysicsSystem({ gravityY: 900, tilemap }));
 * physics.onTriggerEnter(Player, Coin, (player, coin) => world.destroy(coin));
 * ```
 */
export class PhysicsSystem implements System {
  priority = 0;
  gravityX: number;
  gravityY: number;
  tilemap: Tilemap | null;
  worldBounds: Rect | null;
  readonly events = new EventEmitter<PhysicsEvents>();
  readonly hash: SpatialHash<Entity>;

  private world: World | null = null;
  private readonly boxes = new Map<Entity, AABB>();
  private pairs = new Map<string, TriggerEvent>();
  private readonly candidates: Entity[] = [];

  constructor(options: PhysicsOptions = {}) {
    this.gravityX = options.gravityX ?? 0;
    this.gravityY = options.gravityY ?? 0;
    this.tilemap = options.tilemap ?? null;
    this.worldBounds = options.worldBounds ?? null;
    this.hash = new SpatialHash(options.cellSize ?? 64);
  }

  init(world: World): void {
    this.world = world;
  }

  /** World-space box of a collider on an entity at its current position. */
  static boxOf(t: Transform, c: Collider): AABB {
    return { x: t.x + c.offsetX - c.width / 2, y: t.y + c.offsetY - c.height / 2, w: c.width, h: c.height };
  }

  update(dt: number, world: World): void {
    this.world = world;

    // 1. Integrate and collide with the tilemap.
    world.query(Transform, Body).each((e, t, body) => {
      body.resetContacts();
      if (body.type === 'static') return;
      body.vx += (body.ax + this.gravityX * body.gravityScale) * dt;
      body.vy += (body.ay + this.gravityY * body.gravityScale) * dt;
      if (body.dragX > 0) body.vx *= Math.exp(-body.dragX * dt);
      if (body.dragY > 0) body.vy *= Math.exp(-body.dragY * dt);
      if (Math.abs(body.vx) > body.maxVx) body.vx = Math.sign(body.vx) * body.maxVx;
      if (Math.abs(body.vy) > body.maxVy) body.vy = Math.sign(body.vy) * body.maxVy;

      // Ride along with a moving platform we stood on last step.
      let carryX = 0;
      let carryY = 0;
      if (body.ground !== null && body.type === 'dynamic') {
        const carrier = world.get(body.ground, Body);
        if (carrier && carrier.type === 'kinematic') {
          carryX = carrier.vx * dt;
          carryY = carrier.vy * dt;
        }
      }
      body.ground = null;

      const collider = world.get(e, Collider);
      // Triggers on dynamic bodies still walk on level geometry; they just never push other entities.
      const useTiles = body.type === 'dynamic' && !!collider && collider.collidesWithTiles && !!this.tilemap;
      this.moveAxis(t, body, collider, body.vx * dt + carryX, 'x', useTiles);
      this.moveAxis(t, body, collider, body.vy * dt + carryY, 'y', useTiles);
      if (this.worldBounds && collider && body.type === 'dynamic') this.keepInBounds(t, body, collider, this.worldBounds);
    });

    // 2. Broadphase.
    this.hash.clear();
    this.boxes.clear();
    world.query(Transform, Collider).each((e, t, c) => {
      const box = PhysicsSystem.boxOf(t, c);
      this.boxes.set(e, box);
      this.hash.insert(e, box);
    });

    // 3. Narrowphase: every moving collider against its neighbours.
    const current = new Map<string, TriggerEvent>();
    world.query(Transform, Collider, Body).each((a, ta, ca, ba) => {
      if (ba.type === 'static') return;
      this.candidates.length = 0;
      for (const b of this.hash.query(this.boxes.get(a)!, this.candidates)) {
        if (b === a) continue;
        const bb = world.get(b, Body);
        // Visit each pair of movers only once.
        if (bb && bb.type !== 'static' && b < a) continue;
        const cb = world.get(b, Collider);
        const tb = world.get(b, Transform);
        if (!cb || !tb || !Collider.canInteract(ca, cb)) continue;

        const boxA = PhysicsSystem.boxOf(ta, ca);
        const boxB = PhysicsSystem.boxOf(tb, cb);
        if (ca.trigger || cb.trigger) {
          if (aabbOverlap(boxA, boxB)) {
            const [x, y] = a < b ? [a, b] : [b, a];
            current.set(`${x},${y}`, { a: x, b: y });
          }
          continue;
        }
        this.separate(a, ta, ba, boxA, b, tb, bb ?? null, boxB);
      }
    });

    // 4. Trigger enter / stay / exit.
    for (const [key, pair] of current) {
      this.events.emit(this.pairs.has(key) ? 'triggerStay' : 'triggerEnter', pair);
    }
    for (const [key, pair] of this.pairs) {
      if (!current.has(key)) this.events.emit('triggerExit', pair);
    }
    this.pairs = current;
  }

  /**
   * Calls `fn(a, b)` when an entity with component `typeA` starts overlapping one with `typeB`
   * (at least one of the two colliders must be a trigger). Returns an unsubscribe function.
   */
  onTriggerEnter(typeA: ComponentType, typeB: ComponentType, fn: (a: Entity, b: Entity) => void): () => void {
    return this.events.on('triggerEnter', (ev) => this.dispatchTyped(typeA, typeB, ev, fn));
  }

  /** Like `onTriggerEnter`, but called every step while the two keep overlapping. */
  onTriggerStay(typeA: ComponentType, typeB: ComponentType, fn: (a: Entity, b: Entity) => void): () => void {
    return this.events.on('triggerStay', (ev) => this.dispatchTyped(typeA, typeB, ev, fn));
  }

  onTriggerExit(typeA: ComponentType, typeB: ComponentType, fn: (a: Entity, b: Entity) => void): () => void {
    return this.events.on('triggerExit', (ev) => this.dispatchTyped(typeA, typeB, ev, fn));
  }

  /**
   * Calls `fn(a, b, nx, ny)` when a solid entity with `typeA` touches one with `typeB`.
   * The normal points from b towards a (e.g. `ny === -1` means a landed on top of b).
   */
  onCollision(
    typeA: ComponentType,
    typeB: ComponentType,
    fn: (a: Entity, b: Entity, nx: number, ny: number) => void,
  ): () => void {
    return this.events.on('collision', (ev) => {
      const w = this.world;
      if (!w) return;
      if (w.has(ev.a, typeA) && w.has(ev.b, typeB)) fn(ev.a, ev.b, ev.nx, ev.ny);
      else if (w.has(ev.b, typeA) && w.has(ev.a, typeB)) fn(ev.b, ev.a, -ev.nx, -ev.ny);
    });
  }

  /** Entities whose colliders overlap a world-space box (as of the last step's broadphase). */
  overlapBox(box: AABB, mask = 0xffffffff): Entity[] {
    const w = this.world;
    if (!w) return [];
    return this.hash.query(box).filter((e) => {
      const c = w.get(e, Collider);
      const t = w.get(e, Transform);
      return !!c && !!t && (c.layer & mask) !== 0 && aabbOverlap(PhysicsSystem.boxOf(t, c), box);
    });
  }

  /** Raycast against the tilemap. */
  raycast(x: number, y: number, dirX: number, dirY: number, maxDistance: number): TileRaycastHit | null {
    return this.tilemap?.raycast(x, y, dirX, dirY, maxDistance) ?? null;
  }

  private dispatchTyped(
    typeA: ComponentType,
    typeB: ComponentType,
    ev: TriggerEvent,
    fn: (a: Entity, b: Entity) => void,
  ): void {
    const w = this.world;
    if (!w) return;
    if (w.has(ev.a, typeA) && w.has(ev.b, typeB)) fn(ev.a, ev.b);
    else if (w.has(ev.b, typeA) && w.has(ev.a, typeB)) fn(ev.b, ev.a);
  }

  /** Moves along one axis in steps no longer than half a tile, stopping at solid tiles. */
  private moveAxis(t: Transform, body: Body, c: Collider | undefined, delta: number, axis: 'x' | 'y', useTiles: boolean): void {
    if (delta === 0) return;
    if (!useTiles || !c) {
      t[axis] += delta;
      return;
    }
    const map = this.tilemap!;
    const maxStep = Math.max(1, Math.min(map.tileSize, axis === 'x' ? c.width : c.height) / 2);
    const steps = Math.ceil(Math.abs(delta) / maxStep);
    const step = delta / steps;
    for (let i = 0; i < steps; i++) {
      t[axis] += step;
      if (this.resolveTiles(t, body, c, axis, step, map)) break;
    }
  }

  /** Pushes the collider out of solid tiles it moved into. Returns true if it hit something. */
  private resolveTiles(t: Transform, body: Body, c: Collider, axis: 'x' | 'y', step: number, map: Tilemap): boolean {
    const box = PhysicsSystem.boxOf(t, c);
    const ts = map.tileSize;
    const x0 = map.toTileX(box.x);
    const x1 = map.toTileX(box.x + box.w - EPSILON);
    const y0 = map.toTileY(box.y);
    const y1 = map.toTileY(box.y + box.h - EPSILON);

    if (axis === 'x') {
      const tx = step > 0 ? x1 : x0;
      for (let ty = y0; ty <= y1; ty++) {
        if (!map.isSolid(tx, ty)) continue;
        if (step > 0) {
          t.x -= box.x + box.w - map.toWorldX(tx);
          body.touching.right = true;
        } else {
          t.x += map.toWorldX(tx) + ts - box.x;
          body.touching.left = true;
        }
        body.vx = rebound(body.vx, body.bounce);
        return true;
      }
      return false;
    }

    const ty = step > 0 ? y1 : y0;
    for (let tx = x0; tx <= x1; tx++) {
      let blocks = map.isSolid(tx, ty);
      if (!blocks && step > 0 && map.isOneWay(tx, ty)) {
        // Jump-through platforms only catch bodies whose feet were above them before this sub-step.
        blocks = box.y + box.h - step <= map.toWorldY(ty) + EPSILON;
      }
      if (!blocks) continue;
      if (step > 0) {
        t.y -= box.y + box.h - map.toWorldY(ty);
        body.touching.down = true;
      } else {
        t.y += map.toWorldY(ty) + ts - box.y;
        body.touching.up = true;
      }
      body.vy = rebound(body.vy, body.bounce);
      return true;
    }
    return false;
  }

  private keepInBounds(t: Transform, body: Body, c: Collider, bounds: Rect): void {
    const box = PhysicsSystem.boxOf(t, c);
    if (box.x < bounds.x) {
      t.x += bounds.x - box.x;
      body.touching.left = true;
      if (body.vx < 0) body.vx = rebound(body.vx, body.bounce);
    } else if (box.x + box.w > bounds.right) {
      t.x -= box.x + box.w - bounds.right;
      body.touching.right = true;
      if (body.vx > 0) body.vx = rebound(body.vx, body.bounce);
    }
    if (box.y < bounds.y) {
      t.y += bounds.y - box.y;
      body.touching.up = true;
      if (body.vy < 0) body.vy = rebound(body.vy, body.bounce);
    } else if (box.y + box.h > bounds.bottom) {
      t.y -= box.y + box.h - bounds.bottom;
      body.touching.down = true;
      if (body.vy > 0) body.vy = rebound(body.vy, body.bounce);
    }
  }

  /** Pushes two solid colliders apart along the axis of least penetration. */
  private separate(
    a: Entity,
    ta: Transform,
    ba: Body,
    boxA: AABB,
    b: Entity,
    tb: Transform,
    bb: Body | null,
    boxB: AABB,
  ): void {
    const pen = aabbPenetration(boxA, boxB);
    if (!pen) return;
    const invA = ba.type === 'dynamic' ? 1 / ba.mass : 0;
    const invB = bb && bb.type === 'dynamic' ? 1 / bb.mass : 0;
    const total = invA + invB;
    if (total === 0) return; // kinematic vs static/kinematic: nothing to push.

    const { nx, ny, depth } = pen;
    const shareA = invA / total;
    const shareB = invB / total;
    ta.x += nx * depth * shareA;
    ta.y += ny * depth * shareA;
    tb.x -= nx * depth * shareB;
    tb.y -= ny * depth * shareB;

    if (invA > 0) {
      applyContact(ba, nx, ny, bb);
      if (ny < 0) ba.ground = b;
    }
    if (bb && invB > 0) {
      applyContact(bb, -nx, -ny, ba);
      if (ny > 0) bb.ground = a;
    } else if (bb) {
      markTouching(bb, -nx, -ny);
    }
    this.events.emit('collision', { a, b, nx, ny });
  }
}

/** Reflected velocity after an impact (avoids producing -0 when there is no bounce). */
function rebound(v: number, bounce: number): number {
  return bounce > 0 ? -v * bounce : 0;
}

/** Marks the side of `body` that touched something, given the normal pointing away from the contact. */
function markTouching(body: Body, nx: number, ny: number): void {
  if (ny < 0) body.touching.down = true;
  else if (ny > 0) body.touching.up = true;
  if (nx < 0) body.touching.right = true;
  else if (nx > 0) body.touching.left = true;
}

/** Updates contacts and removes the part of the velocity heading into the other body. */
function applyContact(body: Body, nx: number, ny: number, other: Body | null): void {
  markTouching(body, nx, ny);
  const ovx = other ? other.vx : 0;
  const ovy = other ? other.vy : 0;
  if (nx !== 0 && (body.vx - ovx) * nx < 0) body.vx = ovx - (body.vx - ovx) * body.bounce;
  if (ny !== 0 && (body.vy - ovy) * ny < 0) body.vy = ovy - (body.vy - ovy) * body.bounce;
}
