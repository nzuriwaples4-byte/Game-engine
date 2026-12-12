export interface TimerHandle {
  cancel(): void;
  readonly active: boolean;
}

interface Timer {
  remaining: number;
  interval: number;
  repeats: number; // -1 = forever
  fn: () => void;
  active: boolean;
}

/**
 * Game-time timers that pause with the scene and respect time scale.
 *
 * ```ts
 * scene.timers.after(1.5, () => spawnBoss());
 * const h = scene.timers.every(0.25, () => fire(), 3); // three shots
 * await scene.timers.wait(0.5);
 * ```
 */
export class Timers {
  private timers: Timer[] = [];
  /** Total time this timer group has been updated for. */
  time = 0;

  get count(): number {
    return this.timers.length;
  }

  /** Runs `fn` once after `seconds`. */
  after(seconds: number, fn: () => void): TimerHandle {
    return this.add(seconds, seconds, 0, fn);
  }

  /** Runs `fn` every `seconds`. `times` limits how often (default forever). */
  every(seconds: number, fn: () => void, times = -1): TimerHandle {
    if (!(seconds > 0)) throw new Error('Timers.every: interval must be positive');
    return this.add(seconds, seconds, times === -1 ? -1 : times - 1, fn);
  }

  /** A promise that resolves after `seconds` of game time. */
  wait(seconds: number): Promise<void> {
    return new Promise((resolve) => this.after(seconds, resolve));
  }

  update(dt: number): void {
    this.time += dt;
    for (const timer of [...this.timers]) {
      if (!timer.active) continue;
      timer.remaining -= dt;
      // A long frame can cover several intervals of a repeating timer.
      while (timer.active && timer.remaining <= 1e-9) {
        timer.fn();
        if (timer.repeats === 0) {
          timer.active = false;
        } else {
          if (timer.repeats > 0) timer.repeats--;
          timer.remaining += timer.interval;
        }
      }
    }
    this.timers = this.timers.filter((t) => t.active);
  }

  clear(): void {
    for (const t of this.timers) t.active = false;
    this.timers = [];
  }

  private add(delay: number, interval: number, repeats: number, fn: () => void): TimerHandle {
    const timer: Timer = { remaining: delay, interval, repeats, fn, active: true };
    this.timers.push(timer);
    return {
      cancel: () => {
        timer.active = false;
      },
      get active() {
        return timer.active;
      },
    };
  }
}
