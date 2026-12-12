import type { System } from '../ecs/World';
import { Random } from '../math/Random';
import type { Renderer } from '../render/Renderer';

export type Range = number | readonly [min: number, max: number];

export interface EmitOptions {
  count?: number;
  /** Initial speed in pixels per second. */
  speed?: Range;
  /** Launch direction in radians (0 = right, PI/2 = down). Default: all directions. */
  angle?: Range;
  /** Lifetime in seconds. */
  life?: Range;
  /** Size in pixels at birth and death. */
  size?: Range;
  endSize?: number;
  /** One color, or a list to pick from per particle. */
  color?: string | readonly string[];
  /** Pixels per second squared, applied on y. */
  gravity?: number;
  /** Exponential velocity damping per second. */
  drag?: number;
  shape?: 'square' | 'circle';
  /** Fade out over the particle's life. Default true. */
  fade?: boolean;
  /** Random spread of spawn positions around the emit point. */
  spreadX?: number;
  spreadY?: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  endSize: number;
  color: string;
  gravity: number;
  drag: number;
  circle: boolean;
  fade: boolean;
}

/**
 * Lightweight pooled particles for juice: dust, sparks, explosions, pickups.
 * Particles are not entities, so thousands are cheap.
 *
 * ```ts
 * const particles = world.addSystem(new ParticleSystem());
 * particles.emit(x, y, { count: 12, speed: [40, 120], color: ['#fff', '#ffd84a'], life: [0.3, 0.6] });
 * ```
 */
export class ParticleSystem implements System {
  /** Draws after the RenderSystem (100) by default, so effects sit on top of sprites. */
  priority = 110;
  /** Upper bound on live particles; the oldest effects simply stop spawning past it. */
  maxParticles: number;
  readonly rng: Random;

  private readonly live: Particle[] = [];
  private readonly pool: Particle[] = [];

  constructor(options: { maxParticles?: number; seed?: number } = {}) {
    this.maxParticles = options.maxParticles ?? 2000;
    this.rng = new Random(options.seed);
  }

  get count(): number {
    return this.live.length;
  }

  emit(x: number, y: number, o: EmitOptions = {}): void {
    const rng = this.rng;
    const pick = (r: Range | undefined, fallback: number) =>
      r === undefined ? fallback : typeof r === 'number' ? r : rng.range(r[0], r[1]);
    const count = o.count ?? 10;
    for (let i = 0; i < count && this.live.length < this.maxParticles; i++) {
      const p = this.pool.pop() ?? ({} as Particle);
      const angle = pick(o.angle, rng.range(0, Math.PI * 2));
      const speed = pick(o.speed, 60);
      p.x = x + (o.spreadX ? rng.range(-o.spreadX, o.spreadX) : 0);
      p.y = y + (o.spreadY ? rng.range(-o.spreadY, o.spreadY) : 0);
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.maxLife = p.life = Math.max(0.001, pick(o.life, 0.5));
      p.size = pick(o.size, 2);
      p.endSize = o.endSize ?? p.size;
      const color = o.color ?? '#ffffff';
      p.color = typeof color === 'string' ? color : rng.pick(color);
      p.gravity = o.gravity ?? 0;
      p.drag = o.drag ?? 0;
      p.circle = o.shape === 'circle';
      p.fade = o.fade ?? true;
      this.live.push(p);
    }
  }

  update(dt: number): void {
    const live = this.live;
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i]!;
      p.life -= dt;
      if (p.life <= 0) {
        // Swap-remove keeps this O(1).
        live[i] = live[live.length - 1]!;
        live.pop();
        this.pool.push(p);
        continue;
      }
      p.vy += p.gravity * dt;
      if (p.drag > 0) {
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  render(renderer: Renderer): void {
    for (const p of this.live) {
      const t = 1 - p.life / p.maxLife;
      const size = p.size + (p.endSize - p.size) * t;
      if (size <= 0) continue;
      const alpha = p.fade ? 1 - t : 1;
      if (p.circle) renderer.fillCircle(p.x, p.y, size / 2, p.color, alpha);
      else renderer.fillRect(p.x - size / 2, p.y - size / 2, size, size, p.color, alpha);
    }
  }

  clear(): void {
    this.pool.push(...this.live);
    this.live.length = 0;
  }
}
