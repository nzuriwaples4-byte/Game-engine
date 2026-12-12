import { Ease, type EasingFn } from './Easing';

type NumericKeys<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];

export interface TweenOptions {
  ease?: EasingFn;
  /** Seconds to wait before starting. */
  delay?: number;
  /** Extra times to play after the first (-1 = forever). */
  repeat?: number;
  /** Play backwards on every other repeat. */
  yoyo?: boolean;
  onUpdate?: (progress: number) => void;
  onComplete?: () => void;
}

/** One running tween. Await it, or chain `.then()`, to run code when it finishes. */
export class Tween<T extends object = object> implements PromiseLike<void> {
  elapsed = 0;
  done = false;

  private from: Record<string, number> = {};
  private started = false;
  private iteration = 0;
  private resolve!: () => void;
  private readonly promise: Promise<void>;

  constructor(
    readonly target: T,
    private readonly to: Partial<Record<NumericKeys<T>, number>>,
    readonly duration: number,
    private readonly opts: TweenOptions = {},
  ) {
    this.promise = new Promise((r) => (this.resolve = r));
    this.elapsed = -(opts.delay ?? 0);
  }

  /** Advances the tween. Returns true once it has finished. */
  tick(dt: number): boolean {
    if (this.done) return true;
    this.elapsed += dt;
    if (this.elapsed < 0) return false;
    if (!this.started) {
      this.started = true;
      for (const key of Object.keys(this.to)) this.from[key] = (this.target as Record<string, number>)[key]!;
    }

    const duration = Math.max(this.duration, 1e-9);
    const t = Math.min(this.elapsed / duration, 1);
    const backwards = this.opts.yoyo && this.iteration % 2 === 1;
    const eased = (this.opts.ease ?? Ease.linear)(backwards ? 1 - t : t);
    const target = this.target as Record<string, number>;
    for (const key of Object.keys(this.to)) {
      const a = this.from[key]!;
      const b = (this.to as Record<string, number>)[key]!;
      target[key] = a + (b - a) * eased;
    }
    this.opts.onUpdate?.(t);

    if (t >= 1) {
      const repeat = this.opts.repeat ?? 0;
      if (repeat === -1 || this.iteration < repeat) {
        this.iteration++;
        this.elapsed -= duration;
        return false;
      }
      this.finish();
      return true;
    }
    return false;
  }

  /**
   * Stops the tween where it is. With `complete`, jumps to the end values and resolves;
   * without it the tween is abandoned and code awaiting it never resumes (so nothing runs
   * after its scene has gone away).
   */
  stop(complete = false): void {
    if (this.done) return;
    if (complete) {
      const target = this.target as Record<string, number>;
      const backwards = this.opts.yoyo && ((this.opts.repeat ?? 0) % 2 === 1);
      for (const key of Object.keys(this.to)) {
        if (!backwards) target[key] = (this.to as Record<string, number>)[key]!;
        else if (key in this.from) target[key] = this.from[key]!;
      }
      this.finish();
    } else {
      this.done = true;
    }
  }

  then<R1 = void, R2 = never>(
    onfulfilled?: ((value: void) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): PromiseLike<R1 | R2> {
    return this.promise.then(onfulfilled, onrejected);
  }

  private finish(): void {
    this.done = true;
    this.opts.onComplete?.();
    this.resolve();
  }
}

/**
 * Runs tweens on any numeric properties of any object.
 *
 * ```ts
 * await scene.tweens.to(sprite, { alpha: 0 }, 0.3, { ease: Ease.quadOut });
 * scene.tweens.to(transform, { y: transform.y - 4 }, 0.6, { yoyo: true, repeat: -1, ease: Ease.sineInOut });
 * ```
 */
export class TweenManager {
  private tweens: Tween[] = [];

  get count(): number {
    return this.tweens.length;
  }

  to<T extends object>(target: T, props: Partial<Record<NumericKeys<T>, number>>, duration: number, opts?: TweenOptions): Tween<T> {
    const tween = new Tween(target, props, duration, opts);
    this.tweens.push(tween as unknown as Tween);
    return tween;
  }

  update(dt: number): void {
    // Iterate a copy: callbacks may add or stop tweens.
    for (const tween of [...this.tweens]) tween.tick(dt);
    this.tweens = this.tweens.filter((t) => !t.done);
  }

  /** Stops every tween on `target`. */
  killTweensOf(target: object, complete = false): void {
    for (const t of this.tweens) if (t.target === target) t.stop(complete);
    this.tweens = this.tweens.filter((t) => !t.done);
  }

  clear(): void {
    for (const t of this.tweens) t.stop();
    this.tweens = [];
  }
}
