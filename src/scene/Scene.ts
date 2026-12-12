import { Timers } from '../anim/Timers';
import { TweenManager } from '../anim/Tween';
import type { Engine } from '../core/Engine';
import { Transform } from '../ecs/Transform';
import { World } from '../ecs/World';
import { Camera } from '../render/Camera';
import type { Renderer } from '../render/Renderer';

/**
 * A screen of the game (title, level, pause menu...). Each scene owns its own ECS world,
 * camera, tweens and timers, which are cleaned up when the scene exits.
 *
 * Override the lifecycle hooks you need:
 *
 * ```ts
 * class Level extends Scene {
 *   create() { this.world.create(new Transform(10, 10), Shape.rect(8, 8, '#f00')); }
 *   update(dt: number) { if (this.input.isPressed('Escape')) this.scenes.push(new Pause()); }
 *   renderUI(r: Renderer) { r.text('Hello', 4, 4); }
 * }
 * ```
 */
export abstract class Scene {
  readonly world = new World();
  readonly tweens = new TweenManager();
  readonly timers = new Timers();
  camera: Camera = new Camera(0, 0);
  /** Draw the scenes underneath this one (overlays, pause menus). */
  transparent = false;
  /** Keep updating the scenes underneath while this one is on top. */
  updateBelow = false;
  /** Clear color for this scene; falls back to the renderer's background. */
  background: string | null = null;
  /** Seconds since this scene was created (scaled game time). */
  time = 0;

  private engine_: Engine | null = null;

  /** The engine this scene runs in. Available from `preload`/`create` onwards. */
  get engine(): Engine {
    if (!this.engine_) throw new Error(`${this.constructor.name} is not attached to an engine yet`);
    return this.engine_;
  }

  get input() {
    return this.engine.input;
  }

  get audio() {
    return this.engine.audio;
  }

  get assets() {
    return this.engine.assets;
  }

  get scenes() {
    return this.engine.scenes;
  }

  get renderer() {
    return this.engine.renderer;
  }

  /** Virtual screen width. */
  get width(): number {
    return this.engine.renderer.width;
  }

  get height(): number {
    return this.engine.renderer.height;
  }

  // ------------------------------------------------------------------ hooks

  /** Queue and await assets here. The scene shows a loading bar until it resolves. */
  preload(): Promise<void> | void {}

  /** Build the scene. `data` is whatever was passed to `start`/`push`/`switch`. */
  create(_data?: unknown): void {}

  /** Game logic, once per fixed step, before the world's systems run. */
  update(_dt: number): void {}

  /** Drawn in screen space before the camera is applied (skies, parallax). */
  renderBackground(_r: Renderer, _alpha: number): void {}

  /** Drawn in world space before the world's systems (tilemaps, level art). */
  renderWorld(_r: Renderer, _alpha: number): void {}

  /** Drawn in screen space after everything else (HUD, menus). */
  renderUI(_r: Renderer, _alpha: number): void {}

  /** Another scene was pushed on top of this one. */
  onPause(): void {}

  /** The scene on top was popped. `data` is what was passed to `pop`. */
  onResume(_data?: unknown): void {}

  /** The scene is being removed. The world, tweens and timers are cleared right after. */
  destroy(): void {}

  // ------------------------------------------------------------------ internals

  /** @internal */
  attach(engine: Engine): void {
    this.engine_ = engine;
    this.camera = new Camera(engine.renderer.width, engine.renderer.height);
  }

  /** @internal One fixed step. */
  step(dt: number): void {
    for (const [, t] of this.world.all(Transform)) t.snapshot();
    this.time += dt;
    this.update(dt);
    this.world.update(dt);
    this.tweens.update(dt);
    this.timers.update(dt);
    this.camera.update(dt);
  }

  /** @internal */
  draw(r: Renderer, alpha: number): void {
    this.renderBackground(r, alpha);
    r.withCamera(this.camera, alpha, () => {
      this.renderWorld(r, alpha);
      this.world.render(r, alpha);
    });
    this.renderUI(r, alpha);
  }

  /** @internal */
  teardown(): void {
    this.destroy();
    this.world.clear();
    this.tweens.clear();
    this.timers.clear();
  }
}
