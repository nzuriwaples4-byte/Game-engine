import { EventEmitter } from '../core/EventEmitter';
import type { Renderer } from '../render/Renderer';

/** Entities are plain numeric ids. Ids are never reused, so a stale id simply stops matching. */
export type Entity = number;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ComponentType<T = unknown> = abstract new (...args: any[]) => T;

/** Maps a tuple of component classes to a tuple of their instance types. */
export type ComponentInstances<T extends readonly ComponentType[]> = {
  [K in keyof T]: T[K] extends ComponentType<infer I> ? I : never;
};

/**
 * A system holds game logic that runs over the world every fixed step and/or every frame.
 * Lower `priority` runs first.
 */
export interface System {
  priority?: number;
  /** Called when the system is added to a world. */
  init?(world: World): void;
  /** Called every fixed step. */
  update?(dt: number, world: World): void;
  /** Called every frame, inside the camera transform. */
  render?(renderer: Renderer, alpha: number, world: World): void;
  /** Called when the system is removed or the world is cleared. */
  dispose?(world: World): void;
}

export interface WorldEvents {
  entityCreated: Entity;
  entityDestroyed: Entity;
}

/**
 * A live, cached view of every entity that has all of the given component types.
 * Queries update automatically as components are added and removed.
 */
export class Query<T extends readonly ComponentType[] = readonly ComponentType[]> implements Iterable<Entity> {
  readonly entities = new Set<Entity>();

  constructor(
    private readonly world: World,
    readonly types: T,
  ) {}

  get size(): number {
    return this.entities.size;
  }

  [Symbol.iterator](): Iterator<Entity> {
    return this.entities[Symbol.iterator]();
  }

  /** Calls `fn` for every matching entity with its components, in the query's type order. */
  each(fn: (entity: Entity, ...components: ComponentInstances<T>) => void): void {
    const stores = this.types.map((t) => this.world.storeOf(t));
    const comps = new Array(stores.length);
    for (const e of this.entities) {
      // An earlier callback may have destroyed this entity (or stripped a component): skip it.
      let complete = true;
      for (let i = 0; i < stores.length; i++) {
        const c = stores[i]!.get(e);
        if (c === undefined) {
          complete = false;
          break;
        }
        comps[i] = c;
      }
      if (complete) (fn as (e: Entity, ...c: unknown[]) => void)(e, ...comps);
    }
  }

  /** The first matching entity, if any. */
  first(): Entity | undefined {
    for (const e of this.entities) return e;
    return undefined;
  }

  toArray(): Entity[] {
    return [...this.entities];
  }

  /** @internal */
  matches(entity: Entity): boolean {
    for (const t of this.types) if (!this.world.storeOf(t).has(entity)) return false;
    return true;
  }
}

/**
 * The ECS world: owns entities, their components, cached queries and systems.
 *
 * ```ts
 * class Position { constructor(public x = 0, public y = 0) {} }
 * class Velocity { constructor(public x = 0, public y = 0) {} }
 *
 * const world = new World();
 * world.create(new Position(0, 0), new Velocity(10, 0));
 * world.addSystem({
 *   update(dt, w) {
 *     w.query(Position, Velocity).each((e, p, v) => { p.x += v.x * dt; p.y += v.y * dt; });
 *   },
 * });
 * world.update(1 / 60);
 * ```
 */
export class World {
  readonly events = new EventEmitter<WorldEvents>();

  private nextId = 1;
  private readonly alive = new Set<Entity>();
  private readonly stores = new Map<ComponentType, Map<Entity, unknown>>();
  private readonly queries = new Map<string, Query>();
  private readonly queriesByType = new Map<ComponentType, Query[]>();
  private readonly typeIds = new Map<ComponentType, number>();
  private systems: System[] = [];
  private systemsDirty = false;
  private readonly systemOrder = new Map<System, number>();
  private systemCounter = 0;

  /** Number of live entities. */
  get entityCount(): number {
    return this.alive.size;
  }

  /** Creates an entity with the given component instances. */
  create(...components: object[]): Entity {
    const id = this.nextId++;
    this.alive.add(id);
    for (const c of components) this.add(id, c);
    this.events.emit('entityCreated', id);
    return id;
  }

  /** Removes an entity and all of its components. Safe to call during iteration or more than once. */
  destroy(entity: Entity): void {
    if (!this.alive.has(entity)) return;
    this.events.emit('entityDestroyed', entity);
    for (const [type, store] of this.stores) {
      if (store.delete(entity)) this.unindex(entity, type);
    }
    this.alive.delete(entity);
  }

  isAlive(entity: Entity): boolean {
    return this.alive.has(entity);
  }

  /** Adds (or replaces) a component. The component's class is its key. */
  add<T extends object>(entity: Entity, component: T): T {
    if (!this.alive.has(entity)) throw new Error(`World.add: entity ${entity} is not alive`);
    const type = component.constructor as ComponentType<T>;
    const store = this.storeOf(type);
    const isNew = !store.has(entity);
    store.set(entity, component);
    if (isNew) this.index(entity, type);
    return component;
  }

  remove(entity: Entity, type: ComponentType): boolean {
    const store = this.stores.get(type);
    if (!store || !store.delete(entity)) return false;
    this.unindex(entity, type);
    return true;
  }

  get<T>(entity: Entity, type: ComponentType<T>): T | undefined {
    return this.stores.get(type)?.get(entity) as T | undefined;
  }

  /** Like `get`, but throws when the component is missing. */
  require<T>(entity: Entity, type: ComponentType<T>): T {
    const c = this.get(entity, type);
    if (c === undefined) throw new Error(`Entity ${entity} has no ${type.name}`);
    return c;
  }

  has(entity: Entity, type: ComponentType): boolean {
    return this.stores.get(type)?.has(entity) ?? false;
  }

  /** Returns a cached live query for entities that have all of `types`. */
  query<T extends readonly ComponentType[]>(...types: T): Query<T> {
    if (types.length === 0) throw new Error('World.query needs at least one component type');
    const key = types.map((t) => this.typeId(t)).join(',');
    let q = this.queries.get(key) as Query<T> | undefined;
    if (q) return q;
    q = new Query(this, types);
    let smallest = types[0]!;
    for (const t of types) if (this.storeOf(t).size < this.storeOf(smallest).size) smallest = t;
    for (const e of this.storeOf(smallest).keys()) if (q.matches(e)) q.entities.add(e);
    this.register(q, key);
    return q;
  }

  /** All entities that have a component of `type`, with that component. */
  all<T>(type: ComponentType<T>): IterableIterator<[Entity, T]> {
    return (this.storeOf(type) as Map<Entity, T>).entries();
  }

  /** The first entity that has `type`, handy for singletons like the player. */
  first<T>(type: ComponentType<T>): Entity | undefined {
    for (const e of this.storeOf(type).keys()) return e;
    return undefined;
  }

  addSystem<S extends System>(system: S): S {
    this.systems.push(system);
    this.systemOrder.set(system, this.systemCounter++);
    this.systemsDirty = true;
    system.init?.(this);
    return system;
  }

  removeSystem(system: System): void {
    const i = this.systems.indexOf(system);
    if (i < 0) return;
    this.systems.splice(i, 1);
    this.systemOrder.delete(system);
    system.dispose?.(this);
  }

  getSystem<S extends System>(type: abstract new (...args: never[]) => S): S | undefined {
    return this.systems.find((s) => s instanceof type) as S | undefined;
  }

  /** Runs every system's `update`, in priority order. */
  update(dt: number): void {
    for (const s of this.sortedSystems()) s.update?.(dt, this);
  }

  /** Runs every system's `render`, in priority order. */
  render(renderer: Renderer, alpha: number): void {
    for (const s of this.sortedSystems()) s.render?.(renderer, alpha, this);
  }

  /** Destroys every entity and disposes every system. */
  clear(): void {
    for (const e of [...this.alive]) this.destroy(e);
    for (const s of this.systems) s.dispose?.(this);
    this.systems = [];
    this.systemOrder.clear();
  }

  /** @internal */
  storeOf(type: ComponentType): Map<Entity, unknown> {
    let store = this.stores.get(type);
    if (!store) {
      store = new Map();
      this.stores.set(type, store);
    }
    return store;
  }

  private sortedSystems(): System[] {
    if (this.systemsDirty) {
      this.systems.sort(
        (a, b) => (a.priority ?? 0) - (b.priority ?? 0) || this.systemOrder.get(a)! - this.systemOrder.get(b)!,
      );
      this.systemsDirty = false;
    }
    return this.systems;
  }

  private typeId(type: ComponentType): number {
    let id = this.typeIds.get(type);
    if (id === undefined) {
      id = this.typeIds.size;
      this.typeIds.set(type, id);
    }
    return id;
  }

  private register(q: Query, key: string): void {
    this.queries.set(key, q);
    for (const t of q.types) {
      let list = this.queriesByType.get(t);
      if (!list) {
        list = [];
        this.queriesByType.set(t, list);
      }
      list.push(q);
    }
  }

  private index(entity: Entity, type: ComponentType): void {
    const list = this.queriesByType.get(type);
    if (!list) return;
    for (const q of list) if (q.matches(entity)) q.entities.add(entity);
  }

  private unindex(entity: Entity, type: ComponentType): void {
    const list = this.queriesByType.get(type);
    if (!list) return;
    for (const q of list) q.entities.delete(entity);
  }
}
