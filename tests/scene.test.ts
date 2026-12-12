import { describe, expect, it } from 'vitest';
import { Body, PhysicsSystem, Scene, SceneManager, Transform, type Engine } from '../src/index';

/** Just enough of an Engine for the scene manager (no DOM needed). */
function fakeEngine() {
  const engine = {
    loop: { running: false },
    renderer: { width: 320, height: 180 },
    assets: { progress: 1 },
  } as unknown as Engine;
  const scenes = new SceneManager(engine);
  (engine as { scenes: SceneManager }).scenes = scenes;
  return { engine, scenes };
}

class Recorder extends Scene {
  log: string[] = [];
  steps = 0;
  constructor(readonly label: string) {
    super();
  }
  override create(data?: unknown) {
    this.log.push(`create:${String(data)}`);
  }
  override update() {
    this.steps++;
  }
  override onPause() {
    this.log.push('pause');
  }
  override onResume(data?: unknown) {
    this.log.push(`resume:${String(data)}`);
  }
  override destroy() {
    this.log.push('destroy');
  }
}

describe('SceneManager', () => {
  it('starts, pushes, pops and switches with the right lifecycle calls', () => {
    const { scenes } = fakeEngine();
    const a = new Recorder('a');
    const b = new Recorder('b');
    const c = new Recorder('c');

    scenes.start(a, 1);
    expect(scenes.current).toBe(a); // applied immediately before the loop runs

    scenes.push(b, 2);
    scenes.update(1 / 60);
    expect(scenes.all).toEqual([a, b]);
    expect(a.steps).toBe(0); // paused underneath
    expect(b.steps).toBe(1);

    scenes.pop('back');
    scenes.update(1 / 60);
    expect(scenes.current).toBe(a);

    scenes.switch(c, 3);
    scenes.update(1 / 60);
    expect(scenes.all).toEqual([c]);

    expect(a.log).toEqual(['create:1', 'pause', 'resume:back', 'destroy']);
    expect(b.log).toEqual(['create:2', 'destroy']);
    expect(c.log).toEqual(['create:3']);
  });

  it('keeps updating scenes below an overlay that asks for it', () => {
    const { scenes } = fakeEngine();
    const game = new Recorder('game');
    const hud = new Recorder('hud');
    hud.updateBelow = true;
    scenes.start(game);
    scenes.push(hud);
    scenes.update(1 / 60);
    scenes.update(1 / 60);
    expect(game.steps).toBe(2);
    expect(hud.steps).toBe(2);
  });

  it('swaps scenes halfway through a fade transition', () => {
    const { scenes } = fakeEngine();
    const a = new Recorder('a');
    const b = new Recorder('b');
    scenes.start(a);
    scenes.switch(b, undefined, { fade: 0.5 });
    for (let i = 0; i < 14; i++) scenes.update(1 / 60);
    expect(scenes.current).toBe(a);
    expect(scenes.transitioning).toBe(true);
    for (let i = 0; i < 2; i++) scenes.update(1 / 60);
    expect(scenes.current).toBe(b);
    for (let i = 0; i < 20; i++) scenes.update(1 / 60);
    expect(scenes.transitioning).toBe(false);
  });

  it('waits for an async preload before creating and updating', async () => {
    const { scenes } = fakeEngine();
    let release!: () => void;
    class Slow extends Recorder {
      override preload() {
        return new Promise<void>((r) => (release = r));
      }
    }
    const s = new Slow('slow');
    scenes.start(s);
    scenes.update(1 / 60);
    expect(s.steps).toBe(0);
    expect(s.log).toEqual([]);
    release();
    await Promise.resolve();
    scenes.update(1 / 60);
    expect(s.log).toEqual(['create:undefined']);
    expect(s.steps).toBe(1);
  });

  it('steps the world, interpolation snapshots and tweens each update', () => {
    const { scenes } = fakeEngine();
    class Falling extends Scene {
      e = 0;
      override create() {
        this.world.addSystem(new PhysicsSystem({ gravityY: 600 }));
        this.e = this.world.create(new Transform(0, 0), new Body());
      }
    }
    const scene = new Falling();
    scenes.start(scene);
    scenes.update(1 / 60);
    scenes.update(1 / 60);
    const t = scene.world.get(scene.e, Transform)!;
    expect(t.y).toBeGreaterThan(t.prevY);
    expect(t.renderY(0.5)).toBeCloseTo((t.y + t.prevY) / 2);
    expect(scene.time).toBeCloseTo(2 / 60);
  });

  it('clears the world when a scene exits', () => {
    const { scenes } = fakeEngine();
    const a = new Recorder('a');
    scenes.start(a);
    a.world.create(new Transform());
    scenes.switch(new Recorder('b'));
    scenes.update(1 / 60);
    expect(a.world.entityCount).toBe(0);
  });
});
