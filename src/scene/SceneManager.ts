import type { Engine } from '../core/Engine';
import type { Renderer } from '../render/Renderer';
import type { Scene } from './Scene';

export interface TransitionOptions {
  /** Total fade time in seconds (half out, half in). 0 = cut. */
  fade?: number;
  color?: string;
}

type Op =
  | { kind: 'start'; scene: Scene; data?: unknown }
  | { kind: 'push'; scene: Scene; data?: unknown }
  | { kind: 'pop'; data?: unknown }
  | { kind: 'switch'; scene: Scene; data?: unknown };

interface Entry {
  scene: Scene;
  /** False while `preload()` is still running. */
  ready: boolean;
  error: unknown;
}

/**
 * A stack of scenes. The top scene gets updates; `transparent` scenes let the ones below
 * draw too (pause menus), and `updateBelow` keeps them simulating.
 *
 * Changes requested during an update are applied before the next step, so a scene can
 * safely switch away from itself in the middle of its own update.
 */
export class SceneManager {
  private readonly stack: Entry[] = [];
  private readonly ops: Op[] = [];
  private transition: { op: Op; duration: number; t: number; color: string; swapped: boolean } | null = null;

  constructor(private readonly engine: Engine) {}

  /** The scene on top of the stack. */
  get current(): Scene | undefined {
    return this.stack[this.stack.length - 1]?.scene;
  }

  /** All scenes, bottom first. */
  get all(): Scene[] {
    return this.stack.map((e) => e.scene);
  }

  get transitioning(): boolean {
    return this.transition !== null;
  }

  /** Replaces the whole stack with `scene`. */
  start(scene: Scene, data?: unknown, opts?: TransitionOptions): void {
    this.request({ kind: 'start', scene, data }, opts);
  }

  /** Puts `scene` on top; the current scene is paused. */
  push(scene: Scene, data?: unknown, opts?: TransitionOptions): void {
    this.request({ kind: 'push', scene, data }, opts);
  }

  /** Removes the top scene and resumes the one below, passing it `data`. */
  pop(data?: unknown, opts?: TransitionOptions): void {
    this.request({ kind: 'pop', data }, opts);
  }

  /** Replaces the top scene with `scene`. */
  switch(scene: Scene, data?: unknown, opts?: TransitionOptions): void {
    this.request({ kind: 'switch', scene, data }, opts);
  }

  /** @internal One fixed step. */
  update(dt: number): void {
    this.applyOps();

    if (this.transition) {
      const tr = this.transition;
      tr.t += dt;
      if (!tr.swapped && tr.t >= tr.duration / 2) {
        tr.swapped = true;
        this.apply(tr.op);
      }
      if (tr.t >= tr.duration) this.transition = null;
    }

    // Find the lowest scene that should update: walk down while scenes allow updates below.
    let lowest = this.stack.length - 1;
    while (lowest > 0 && this.stack[lowest]!.scene.updateBelow) lowest--;
    for (let i = Math.max(0, lowest); i < this.stack.length; i++) {
      const entry = this.stack[i]!;
      if (entry.ready) entry.scene.step(dt);
    }
  }

  /** @internal */
  render(r: Renderer, alpha: number): void {
    let lowest = this.stack.length - 1;
    while (lowest > 0 && this.stack[lowest]!.scene.transparent) lowest--;
    const bottom = this.stack[lowest];
    if (bottom?.scene.background) r.fillScreen(bottom.scene.background);

    for (let i = Math.max(0, lowest); i < this.stack.length; i++) {
      const entry = this.stack[i]!;
      if (entry.ready) entry.scene.draw(r, alpha);
      else this.renderLoading(r, entry);
    }

    if (this.transition) {
      const tr = this.transition;
      const half = tr.duration / 2;
      const a = tr.t < half ? tr.t / half : 1 - (tr.t - half) / half;
      r.fillScreen(tr.color, Math.min(1, Math.max(0, a)));
    }
  }

  private request(op: Op, opts?: TransitionOptions): void {
    const fade = opts?.fade ?? 0;
    if (fade > 0 && !this.transition) {
      this.transition = { op, duration: fade, t: 0, color: opts?.color ?? '#000', swapped: false };
      return;
    }
    this.ops.push(op);
    // Nothing is running yet: apply right away so the first scene exists immediately.
    if (!this.engine.loop.running && this.stack.length === 0) this.applyOps();
  }

  private applyOps(): void {
    while (this.ops.length) this.apply(this.ops.shift()!);
  }

  private apply(op: Op): void {
    switch (op.kind) {
      case 'start':
        while (this.stack.length) this.stack.pop()!.scene.teardown();
        this.enter(op.scene, op.data);
        break;
      case 'push':
        this.current?.onPause();
        this.enter(op.scene, op.data);
        break;
      case 'pop': {
        const top = this.stack.pop();
        top?.scene.teardown();
        this.current?.onResume(op.data);
        break;
      }
      case 'switch': {
        const top = this.stack.pop();
        top?.scene.teardown();
        this.enter(op.scene, op.data);
        break;
      }
    }
  }

  private enter(scene: Scene, data: unknown): void {
    scene.attach(this.engine);
    const entry: Entry = { scene, ready: false, error: null };
    this.stack.push(entry);
    const finish = () => {
      scene.create(data);
      entry.ready = true;
    };
    let result: Promise<void> | void;
    try {
      result = scene.preload();
    } catch (err) {
      entry.error = err;
      console.error(err);
      return;
    }
    if (result instanceof Promise) {
      result.then(finish, (err: unknown) => {
        entry.error = err;
        console.error(err);
      });
    } else {
      finish();
    }
  }

  private renderLoading(r: Renderer, entry: Entry): void {
    const w = r.width;
    const h = r.height;
    if (entry.error) {
      r.text('Failed to load', w / 2, h / 2 - 6, { align: 'center', color: '#ff6b6b' });
      r.text(String((entry.error as Error).message ?? entry.error), w / 2, h / 2 + 6, { align: 'center', size: 6 });
      return;
    }
    const barW = Math.min(160, w * 0.6);
    r.strokeRect(w / 2 - barW / 2, h / 2 - 4, barW, 8, '#ffffff');
    r.fillRect(w / 2 - barW / 2 + 2, h / 2 - 2, (barW - 4) * this.engine.assets.progress, 4, '#ffffff');
  }
}
