export interface GameLoopOptions {
  /** Fixed simulation step in seconds. Default 1/60. */
  step?: number;
  /** Largest frame time (seconds) fed into the accumulator, to avoid a "spiral of death" after a stall. Default 0.25. */
  maxFrameTime?: number;
  /** Called once per fixed step with the step length in seconds (already scaled by `timeScale`). */
  update: (dt: number) => void;
  /** Called once per frame. `alpha` in [0, 1) is how far we are between the last two fixed steps. */
  render: (alpha: number) => void;
}

/**
 * A fixed-timestep game loop with render interpolation
 * (see "Fix Your Timestep!" by Glenn Fiedler).
 *
 * The loop itself is clock-agnostic: `advance(seconds)` drives it, which makes it trivial to
 * test and to run headless. `start()` hooks it up to `requestAnimationFrame` in the browser.
 */
export class GameLoop {
  readonly step: number;
  readonly maxFrameTime: number;
  /** Multiplies simulated time. 0.5 = slow motion, 0 = frozen (render keeps running). */
  timeScale = 1;
  /** Total simulated time in seconds. */
  elapsed = 0;
  /** Number of fixed steps simulated so far. */
  steps = 0;
  /** Number of frames rendered so far. */
  frames = 0;
  /** Smoothed frames per second, measured from real frame times. */
  fps = 0;

  private accumulator = 0;
  private rafId: number | null = null;
  private lastTime: number | null = null;
  private readonly update: (dt: number) => void;
  private readonly render: (alpha: number) => void;

  constructor(options: GameLoopOptions) {
    this.step = options.step ?? 1 / 60;
    this.maxFrameTime = options.maxFrameTime ?? 0.25;
    this.update = options.update;
    this.render = options.render;
    if (!(this.step > 0)) throw new Error('GameLoop: step must be positive');
  }

  get running(): boolean {
    return this.rafId !== null;
  }

  /**
   * Advances the loop by `frameSeconds` of real time: runs as many fixed updates as fit,
   * then renders once. Returns the number of fixed updates that ran.
   */
  advance(frameSeconds: number): number {
    const frameTime = Math.min(Math.max(frameSeconds, 0), this.maxFrameTime);
    if (frameTime > 0) {
      const instant = 1 / frameTime;
      this.fps = this.fps === 0 ? instant : this.fps + (instant - this.fps) * 0.05;
    }

    this.accumulator += frameTime * this.timeScale;
    let ran = 0;
    // A small epsilon keeps float error from dropping a step (e.g. 3 * (1/60) summed in pieces).
    while (this.accumulator + 1e-9 >= this.step) {
      this.update(this.step);
      this.accumulator -= this.step;
      this.elapsed += this.step;
      this.steps++;
      ran++;
    }
    if (this.accumulator < 0) this.accumulator = 0;

    this.render(this.accumulator / this.step);
    this.frames++;
    return ran;
  }

  /** Starts driving the loop from `requestAnimationFrame`. */
  start(): void {
    if (this.running) return;
    const tick = (now: number) => {
      const seconds = this.lastTime === null ? 0 : (now - this.lastTime) / 1000;
      this.lastTime = now;
      this.advance(seconds);
      if (this.rafId !== null) this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.lastTime = null;
  }
}
