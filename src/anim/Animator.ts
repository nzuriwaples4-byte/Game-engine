import type { System, World } from '../ecs/World';
import { Sprite } from '../render/components';

export interface AnimationClip {
  /** Frame indices into the sprite's texture. */
  frames: number[];
  /** Frames per second. Default 10. */
  fps?: number;
  /** Default true. */
  loop?: boolean;
}

/**
 * Plays named frame animations on the entity's `Sprite`.
 *
 * ```ts
 * new Animator({ idle: { frames: [0] }, run: { frames: [1, 2, 3, 2], fps: 12 } }, 'idle');
 * animator.play('run'); // no-op if already playing, so it is safe to call every update
 * ```
 */
export class Animator {
  current: string;
  frameIndex = 0;
  time = 0;
  playing = true;
  /** Playback speed multiplier. */
  speed = 1;
  /** Called when a non-looping clip reaches its last frame. */
  onComplete: ((clip: string) => void) | null = null;

  constructor(
    public clips: Record<string, AnimationClip>,
    initial?: string,
  ) {
    const first = initial ?? Object.keys(clips)[0];
    if (!first || !clips[first]) throw new Error('Animator: needs at least one clip');
    this.current = first;
  }

  get clip(): AnimationClip {
    return this.clips[this.current]!;
  }

  /** The texture frame to show right now. */
  get frame(): number {
    const frames = this.clip.frames;
    return frames[Math.min(this.frameIndex, frames.length - 1)] ?? 0;
  }

  /** True when a non-looping clip has played to the end. */
  get finished(): boolean {
    const clip = this.clip;
    return clip.loop === false && this.frameIndex >= clip.frames.length - 1 && !this.playing;
  }

  /** Switches clips. Does nothing if `name` is already playing, unless `restart` is set. */
  play(name: string, restart = false): void {
    if (!this.clips[name]) throw new Error(`Animator: unknown clip "${name}"`);
    if (name === this.current && !restart && (this.playing || this.clip.loop === false)) return;
    this.current = name;
    this.frameIndex = 0;
    this.time = 0;
    this.playing = true;
  }

  update(dt: number): void {
    if (!this.playing) return;
    const clip = this.clip;
    const fps = clip.fps ?? 10;
    if (fps <= 0 || clip.frames.length <= 1) return;
    this.time += dt * this.speed;
    const frameTime = 1 / fps;
    while (this.time >= frameTime) {
      this.time -= frameTime;
      if (this.frameIndex < clip.frames.length - 1) {
        this.frameIndex++;
      } else if (clip.loop === false) {
        this.playing = false;
        this.time = 0;
        this.onComplete?.(this.current);
        return;
      } else {
        this.frameIndex = 0;
      }
    }
  }
}

/** Advances every `Animator` and copies its frame onto the entity's `Sprite`. */
export class AnimationSystem implements System {
  priority = 50;

  update(dt: number, world: World): void {
    world.query(Animator, Sprite).each((_e, animator, sprite) => {
      animator.update(dt);
      sprite.frame = animator.frame;
    });
  }
}
