import { describe, expect, it } from 'vitest';
import { World, type System } from '../src/index';

class Position {
  constructor(
    public x = 0,
    public y = 0,
  ) {}
}
class Velocity {
  constructor(
    public x = 0,
    public y = 0,
  ) {}
}
class Health {
  constructor(public hp = 3) {}
}
class Frozen {}

describe('World', () => {
  it('creates entities with components and reads them back', () => {
    const world = new World();
    const e = world.create(new Position(1, 2), new Velocity(3, 4));
    expect(world.isAlive(e)).toBe(true);
    expect(world.get(e, Position)).toMatchObject({ x: 1, y: 2 });
    expect(world.has(e, Health)).toBe(false);
    expect(() => world.require(e, Health)).toThrow(/Health/);
    expect(world.entityCount).toBe(1);
  });

  it('never reuses entity ids', () => {
    const world = new World();
    const a = world.create();
    world.destroy(a);
    const b = world.create();
    expect(b).not.toBe(a);
    expect(world.isAlive(a)).toBe(false);
    expect(world.get(a, Position)).toBeUndefined();
  });

  it('keeps queries up to date as components change', () => {
    const world = new World();
    const moving = world.query(Position, Velocity);
    const a = world.create(new Position(), new Velocity());
    const b = world.create(new Position());
    expect(moving.toArray()).toEqual([a]);

    world.add(b, new Velocity());
    expect(moving.toArray().sort()).toEqual([a, b]);

    world.remove(a, Velocity);
    expect(moving.toArray()).toEqual([b]);

    world.destroy(b);
    expect(moving.size).toBe(0);
  });

  it('builds new queries from existing entities and caches them', () => {
    const world = new World();
    world.create(new Position(), new Health());
    world.create(new Position());
    const q = world.query(Position, Health);
    expect(q.size).toBe(1);
    expect(world.query(Position, Health)).toBe(q);
    // A different order is a different view with the same members.
    expect(world.query(Health, Position).size).toBe(1);
  });

  it('passes components to each() in query order', () => {
    const world = new World();
    world.create(new Position(1, 1), new Velocity(2, 3));
    world.query(Velocity, Position).each((_e, v, p) => {
      expect(v).toBeInstanceOf(Velocity);
      expect(p).toBeInstanceOf(Position);
    });
  });

  it('tolerates destroying entities while iterating', () => {
    const world = new World();
    const ids = [1, 2, 3, 4].map(() => world.create(new Position(), new Health()));
    const visited: number[] = [];
    world.query(Position, Health).each((e) => {
      visited.push(e);
      // Destroy the next entity before it is visited.
      world.destroy(e + 1);
    });
    expect(visited).toEqual([ids[0], ids[2]]);
    expect(world.entityCount).toBe(2);
  });

  it('replaces a component of the same type', () => {
    const world = new World();
    const e = world.create(new Health(3));
    world.add(e, new Health(10));
    expect(world.get(e, Health)!.hp).toBe(10);
    expect(world.query(Health).size).toBe(1);
  });

  it('throws when adding to a dead entity', () => {
    const world = new World();
    const e = world.create();
    world.destroy(e);
    expect(() => world.add(e, new Frozen())).toThrow();
  });

  it('emits lifecycle events while components are still readable', () => {
    const world = new World();
    let hpOnDestroy = -1;
    world.events.on('entityDestroyed', (e) => (hpOnDestroy = world.get(e, Health)?.hp ?? -1));
    const e = world.create(new Health(7));
    world.destroy(e);
    world.destroy(e); // second call is a no-op
    expect(hpOnDestroy).toBe(7);
  });

  it('runs systems by priority, then insertion order', () => {
    const world = new World();
    const order: string[] = [];
    const sys = (name: string, priority?: number): System => ({ priority, update: () => order.push(name) });
    world.addSystem(sys('late', 10));
    world.addSystem(sys('a'));
    world.addSystem(sys('early', -5));
    world.addSystem(sys('b'));
    world.update(1 / 60);
    expect(order).toEqual(['early', 'a', 'b', 'late']);
  });

  it('integrates a simple movement system', () => {
    const world = new World();
    const e = world.create(new Position(0, 0), new Velocity(60, -30));
    world.addSystem({
      update(dt, w) {
        w.query(Position, Velocity).each((_e, p, v) => {
          p.x += v.x * dt;
          p.y += v.y * dt;
        });
      },
    });
    for (let i = 0; i < 60; i++) world.update(1 / 60);
    expect(world.get(e, Position)!.x).toBeCloseTo(60);
    expect(world.get(e, Position)!.y).toBeCloseTo(-30);
  });

  it('removes systems and clears everything', () => {
    const world = new World();
    let disposed = 0;
    const s = world.addSystem({ dispose: () => disposed++ });
    world.removeSystem(s);
    world.addSystem({ dispose: () => disposed++ });
    world.create(new Position());
    world.clear();
    expect(disposed).toBe(2);
    expect(world.entityCount).toBe(0);
  });
});
