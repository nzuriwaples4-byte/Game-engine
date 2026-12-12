import { describe, expect, it } from 'vitest';
import {
  Body,
  Collider,
  PhysicsSystem,
  Rect,
  SpatialHash,
  Tilemap,
  Transform,
  World,
  aabbOverlap,
  aabbPenetration,
  circleAabbOverlap,
  circleOverlap,
  rayAabb,
} from '../src/index';

const DT = 1 / 60;

function run(world: World, seconds: number) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) world.update(DT);
}

/** A 10x6 room of 16px tiles: floor on row 5, walls on columns 0 and 9, a one-way ledge at row 3. */
function room() {
  const { map } = Tilemap.fromStrings(
    [
      '#........#', //
      '#........#',
      '#........#',
      '#...===..#',
      '#........#',
      '##########',
    ],
    { '#': 1, '=': 2 },
    { tileSize: 16, solid: [1], oneWay: [2] },
  );
  return map;
}

describe('collision helpers', () => {
  it('detects overlaps and penetration along the shallowest axis', () => {
    const a = { x: 0, y: 0, w: 10, h: 10 };
    expect(aabbOverlap(a, { x: 10, y: 0, w: 5, h: 5 })).toBe(false);
    const pen = aabbPenetration(a, { x: 8, y: 2, w: 10, h: 6 });
    expect(pen).toEqual({ nx: -1, ny: 0, depth: 2 });
    expect(aabbPenetration(a, { x: 2, y: 9, w: 6, h: 10 })).toEqual({ nx: 0, ny: -1, depth: 1 });
    expect(aabbPenetration(a, { x: 20, y: 20, w: 1, h: 1 })).toBeNull();
  });

  it('handles circles and rays', () => {
    expect(circleOverlap({ x: 0, y: 0, r: 5 }, { x: 8, y: 0, r: 4 })).toBe(true);
    expect(circleOverlap({ x: 0, y: 0, r: 5 }, { x: 10, y: 0, r: 4 })).toBe(false);
    expect(circleAabbOverlap({ x: -2, y: 5, r: 3 }, { x: 0, y: 0, w: 10, h: 10 })).toBe(true);
    expect(rayAabb(0, 5, 1, 0, { x: 10, y: 0, w: 10, h: 10 })).toBe(10);
    expect(rayAabb(0, 5, -1, 0, { x: 10, y: 0, w: 10, h: 10 })).toBeNull();
    expect(rayAabb(0, 5, 1, 0, { x: 10, y: 0, w: 10, h: 10 }, 5)).toBeNull();
  });
});

describe('SpatialHash', () => {
  it('returns nearby items once each', () => {
    const hash = new SpatialHash<string>(10);
    hash.insert('big', { x: 0, y: 0, w: 25, h: 25 });
    hash.insert('far', { x: 100, y: 100, w: 5, h: 5 });
    hash.insert('neg', { x: -15, y: -15, w: 5, h: 5 });
    expect(hash.query({ x: 5, y: 5, w: 20, h: 20 })).toEqual(['big']);
    expect(hash.query({ x: -20, y: -20, w: 10, h: 10 })).toEqual(['neg']);
    hash.clear();
    expect(hash.query({ x: 0, y: 0, w: 200, h: 200 })).toEqual([]);
  });
});

describe('PhysicsSystem with a tilemap', () => {
  function setup(x: number, y: number, body: Body = new Body()) {
    const world = new World();
    const physics = world.addSystem(new PhysicsSystem({ gravityY: 900, tilemap: room() }));
    const e = world.create(new Transform(x, y), body, new Collider(10, 14));
    return { world, physics, e, t: world.get(e, Transform)!, b: world.get(e, Body)! };
  }

  it('lands on the floor and reports ground contact', () => {
    const { world, t, b } = setup(40, 20);
    let landed = 0;
    for (let i = 0; i < 120; i++) {
      world.update(DT);
      if (b.justLanded) landed++;
    }
    expect(t.y + 7).toBeCloseTo(80); // collider bottom rests on the floor's top edge (row 5 * 16)
    expect(b.touching.down).toBe(true);
    expect(b.vy).toBe(0);
    expect(landed).toBe(1);
  });

  it('stops against walls', () => {
    const { world, t, b } = setup(40, 72, new Body({ vx: -300 }));
    let hitWall = false;
    for (let i = 0; i < 60; i++) {
      world.update(DT);
      hitWall ||= b.touching.left;
    }
    expect(t.x - 5).toBeCloseTo(16); // left edge at the wall's right side
    expect(b.vx).toBe(0);
    expect(hitWall).toBe(true);
  });

  it('does not tunnel through a wall at very high speed', () => {
    const { world, t } = setup(40, 72, new Body({ vx: 20000, gravityScale: 0 }));
    world.update(DT); // moves ~333px in one step
    expect(t.x + 5).toBeLessThanOrEqual(144 + 1e-9);
  });

  it('lands on one-way platforms from above but jumps through from below', () => {
    // Falling onto the ledge (row 3 => top at y=48).
    const above = setup(72, 20);
    run(above.world, 1);
    expect(above.t.y + 7).toBeCloseTo(48);

    // Jumping up through it from the floor.
    const below = setup(72, 72, new Body({ vy: -400 }));
    let minY = Infinity;
    for (let i = 0; i < 30; i++) {
      below.world.update(DT);
      minY = Math.min(minY, below.t.y);
    }
    expect(minY + 7).toBeLessThan(48); // got above the ledge
    run(below.world, 1);
    expect(below.t.y + 7).toBeCloseTo(48); // and then landed on it
  });

  it('bounces with restitution', () => {
    const { world, b } = setup(40, 60, new Body({ vy: 200, bounce: 0.5, gravityScale: 0 }));
    run(world, 0.2);
    expect(b.vy).toBeCloseTo(-100);
  });

  it('applies drag and clamps speed', () => {
    const world = new World();
    world.addSystem(new PhysicsSystem());
    const e = world.create(new Transform(), new Body({ vx: 100, dragX: 1, ax: 1e6, maxVx: 250 }));
    world.update(DT);
    expect(world.get(e, Body)!.vx).toBe(250);
  });

  it('raycasts against solid tiles', () => {
    const map = room();
    const hit = map.raycast(40, 40, 1, 0, 500)!;
    expect(hit.tx).toBe(9);
    expect(hit.distance).toBeCloseTo(144 - 40);
    expect(hit.normalX).toBe(-1);
    const down = map.raycast(40, 40, 0, 1, 500)!;
    expect(down.ty).toBe(5);
    expect(down.normalY).toBe(-1);
    expect(map.raycast(40, 40, 0, -1, 500)).toBeNull(); // open sky above
    expect(map.raycast(40, 40, 1, 0, 50)).toBeNull(); // too short
  });
});

describe('PhysicsSystem entity collisions', () => {
  class Player {}
  class Coin {}
  class Crate {}

  it('separates a dynamic body from a static one and reports the normal', () => {
    const world = new World();
    const physics = world.addSystem(new PhysicsSystem({ gravityY: 600 }));
    const player = world.create(new Player(), new Transform(0, 0), new Body(), new Collider(10, 10));
    world.create(new Crate(), new Transform(0, 20), new Collider(40, 10)); // no Body = static
    const normals: number[] = [];
    physics.onCollision(Player, Crate, (_a, _b, _nx, ny) => normals.push(ny));
    run(world, 1);
    const t = world.get(player, Transform)!;
    expect(t.y + 5).toBeCloseTo(15, 5); // resting on the crate's top
    expect(world.get(player, Body)!.touching.down).toBe(true);
    expect(normals.length).toBeGreaterThan(0);
    expect(normals.every((ny) => ny === -1)).toBe(true);
  });

  it('reports the normal from the perspective of the first type', () => {
    const world = new World();
    const physics = world.addSystem(new PhysicsSystem({ gravityY: 600 }));
    world.create(new Player(), new Transform(0, 0), new Body(), new Collider(10, 10));
    world.create(new Crate(), new Transform(0, 20), new Collider(40, 10));
    let ny = 0;
    physics.onCollision(Crate, Player, (_crate, _player, _nx, n) => (ny = n));
    run(world, 0.5);
    expect(ny).toBe(1);
  });

  it('pushes two dynamic bodies apart by mass', () => {
    const world = new World();
    world.addSystem(new PhysicsSystem());
    const light = world.create(new Transform(0, 0), new Body({ mass: 1 }), new Collider(10, 10));
    const heavy = world.create(new Transform(8, 0), new Body({ mass: 3 }), new Collider(10, 10));
    world.update(DT);
    const dl = 0 - world.get(light, Transform)!.x;
    const dh = world.get(heavy, Transform)!.x - 8;
    expect(dl + dh).toBeCloseTo(2); // fully separated (the boxes overlapped by 2px)
    expect(dl).toBeCloseTo(dh * 3);
  });

  it('fires trigger enter, stay and exit once per overlap', () => {
    const world = new World();
    const physics = world.addSystem(new PhysicsSystem());
    world.create(new Player(), new Transform(0, 0), new Body({ vx: 120 }), new Collider(8, 8));
    world.create(new Coin(), new Transform(30, 0), new Collider(8, 8, { trigger: true }));
    const log: string[] = [];
    physics.onTriggerEnter(Player, Coin, () => log.push('enter'));
    physics.onTriggerExit(Coin, Player, () => log.push('exit'));
    let stays = 0;
    physics.events.on('triggerStay', () => stays++);
    run(world, 1);
    expect(log).toEqual(['enter', 'exit']);
    expect(stays).toBeGreaterThan(0);
  });

  it('respects collision layers and masks', () => {
    const world = new World();
    const physics = world.addSystem(new PhysicsSystem());
    world.create(new Player(), new Transform(0, 0), new Body(), new Collider(8, 8, { layer: 0b01, mask: 0b01 }));
    world.create(new Coin(), new Transform(0, 0), new Collider(8, 8, { trigger: true, layer: 0b10 }));
    let entered = false;
    physics.onTriggerEnter(Player, Coin, () => (entered = true));
    world.update(DT);
    expect(entered).toBe(false);
  });

  it('keeps bodies inside world bounds', () => {
    const world = new World();
    world.addSystem(new PhysicsSystem({ worldBounds: new Rect(0, 0, 100, 100) }));
    const e = world.create(new Transform(50, 50), new Body({ vx: 1000, vy: -1000 }), new Collider(10, 10));
    run(world, 0.5);
    const t = world.get(e, Transform)!;
    expect(t.x).toBeCloseTo(95);
    expect(t.y).toBeCloseTo(5);
  });

  it('finds entities in a box', () => {
    const world = new World();
    const physics = world.addSystem(new PhysicsSystem());
    const a = world.create(new Transform(10, 10), new Collider(4, 4));
    world.create(new Transform(90, 90), new Collider(4, 4));
    world.create(new Transform(0, 0), new Body(), new Collider(1, 1)); // something to run the step
    world.update(DT);
    expect(physics.overlapBox({ x: 0, y: 0, w: 20, h: 20 })).toContain(a);
    expect(physics.overlapBox({ x: 40, y: 40, w: 10, h: 10 })).toEqual([]);
  });
});

describe('moving platforms', () => {
  it('carries a body standing on a kinematic platform', () => {
    const world = new World();
    world.addSystem(new PhysicsSystem({ gravityY: 800 }));
    const platform = world.create(new Transform(0, 20), new Body({ type: 'kinematic', vx: 60 }), new Collider(40, 8));
    const rider = world.create(new Transform(0, 0), new Body(), new Collider(10, 10));
    run(world, 0.5); // let it land
    const pt = world.get(platform, Transform)!;
    const rt = world.get(rider, Transform)!;
    const [px, rx] = [pt.x, rt.x];
    run(world, 1);
    expect(pt.x - px).toBeCloseTo(60);
    expect(rt.x - rx).toBeCloseTo(60); // moved along with it
    expect(rt.y + 5).toBeCloseTo(pt.y - 4, 5); // still standing on top
    expect(world.get(rider, Body)!.ground).toBe(platform);
  });
});

describe('dynamic triggers', () => {
  it('still land on tiles while passing through other colliders', () => {
    const { map } = Tilemap.fromStrings(['....', '....', '####'], { '#': 1 }, { tileSize: 16, solid: [1] });
    const world = new World();
    world.addSystem(new PhysicsSystem({ gravityY: 900, tilemap: map }));
    const e = world.create(new Transform(24, 8), new Body(), new Collider(8, 8, { trigger: true }));
    run(world, 1);
    expect(world.get(e, Transform)!.y + 4).toBeCloseTo(32);
    expect(world.get(e, Body)!.touching.down).toBe(true);
  });
});
