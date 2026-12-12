import { Assets } from '../assets/Assets';
import { AudioManager } from '../audio/AudioManager';
import { DebugOverlay } from '../debug/DebugOverlay';
import { Input } from '../input/Input';
import { Random } from '../math/Random';
import { Renderer, type RendererOptions } from '../render/Renderer';
import type { Scene } from '../scene/Scene';
import { SceneManager } from '../scene/SceneManager';
import { GameLoop } from './GameLoop';

export interface EngineOptions extends RendererOptions {
  /** Simulation rate in steps per second. Default 60. */
  stepsPerSecond?: number;
  /** Largest real frame time fed into the simulation. Default 0.25 s. */
  maxFrameTime?: number;
  /** Show the debug overlay from the start. Default false. */
  debug?: boolean;
  /** Seed for `engine.random`. */
  seed?: number;
}

/**
 * The engine: owns the renderer, input, audio, assets, scene stack and the game loop.
 *
 * ```ts
 * const engine = new Engine({ width: 320, height: 180, parent: document.getElementById('game')! });
 * engine.start(new TitleScene());
 * ```
 */
export class Engine {
  readonly renderer: Renderer;
  readonly input: Input;
  readonly audio: AudioManager;
  readonly assets: Assets;
  readonly scenes: SceneManager;
  readonly loop: GameLoop;
  readonly debug: DebugOverlay;
  readonly random: Random;

  constructor(options: EngineOptions) {
    this.renderer = new Renderer(options);
    this.input = new Input({
      target: this.renderer.canvas,
      toVirtual: (x, y) => this.renderer.clientToVirtual(x, y),
    });
    this.audio = new AudioManager();
    this.listenForAudioUnlock();
    this.assets = new Assets(this.audio);
    this.scenes = new SceneManager(this);
    this.debug = new DebugOverlay(this, options.debug ?? false);
    this.random = new Random(options.seed);
    this.loop = new GameLoop({
      step: 1 / (options.stepsPerSecond ?? 60),
      maxFrameTime: options.maxFrameTime,
      update: (dt) => this.fixedUpdate(dt),
      render: (alpha) => this.render(alpha),
    });
  }

  /** Starts the loop, optionally with a first scene. */
  start(scene?: Scene, data?: unknown): this {
    if (scene) this.scenes.start(scene, data);
    this.loop.start();
    this.renderer.canvas.focus({ preventScroll: true });
    return this;
  }

  /** Stops the loop. Call `start()` to continue. */
  stop(): void {
    this.loop.stop();
  }

  /** Slow motion / fast forward. 1 = normal speed. */
  get timeScale(): number {
    return this.loop.timeScale;
  }

  set timeScale(v: number) {
    this.loop.timeScale = Math.max(0, v);
  }

  /** Releases DOM listeners and audio. */
  destroy(): void {
    this.stop();
    this.input.detach();
    this.audio.stopMusic();
    void this.audio.ctx?.close();
    this.renderer.destroy();
  }

  /**
   * Browsers only start audio inside a user gesture, and which events count differs
   * (touch devices only accept pointerup/touchend). Try on each until audio is running.
   */
  private listenForAudioUnlock(): void {
    const events = ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const;
    const unlock = () => {
      this.audio.unlock();
      if (this.audio.unlocked) for (const type of events) window.removeEventListener(type, unlock, true);
    };
    for (const type of events) window.addEventListener(type, unlock, true);
  }

  private fixedUpdate(dt: number): void {
    this.input.beginStep();
    this.debug.update();
    this.scenes.update(dt);
    this.input.endStep();
  }

  private render(alpha: number): void {
    this.renderer.beginFrame();
    this.scenes.render(this.renderer, alpha);
    this.debug.render(this.renderer, alpha);
  }
}
