import type { AudioManager } from '../audio/AudioManager';
import { Texture } from '../render/Texture';

type Job = () => Promise<void>;

/**
 * Loads and caches images, JSON, text and audio by key.
 *
 * ```ts
 * assets.image('hero', 'hero.png').json('level1', 'level1.json').sound('jump', 'jump.ogg');
 * await assets.load((progress) => console.log(progress)); // 0..1
 * const hero = assets.texture('hero');
 * ```
 */
export class Assets {
  private readonly textures = new Map<string, Texture>();
  private readonly data = new Map<string, unknown>();
  private queue: Job[] = [];
  /** Progress of the most recent `load()` call, 0..1. */
  progress = 1;

  constructor(private readonly audio: AudioManager | null = null) {}

  /** Number of assets waiting for `load()`. */
  get pending(): number {
    return this.queue.length;
  }

  image(key: string, url: string): this {
    this.queue.push(async () => {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode().catch(() => {
        throw new Error(`Failed to load image "${key}" from ${url}`);
      });
      this.textures.set(key, new Texture(img));
    });
    return this;
  }

  json(key: string, url: string): this {
    this.queue.push(async () => {
      this.data.set(key, await (await this.fetchOk(key, url)).json());
    });
    return this;
  }

  text(key: string, url: string): this {
    this.queue.push(async () => {
      this.data.set(key, await (await this.fetchOk(key, url)).text());
    });
    return this;
  }

  sound(key: string, url: string): this {
    this.queue.push(async () => {
      if (!this.audio) throw new Error('Assets: no AudioManager to decode sounds with');
      const bytes = await (await this.fetchOk(key, url)).arrayBuffer();
      this.audio.add(key, await this.audio.decode(bytes));
    });
    return this;
  }

  /** Registers an already-built texture (e.g. from `Texture.fromPixels`). */
  addTexture(key: string, texture: Texture): this {
    this.textures.set(key, texture);
    return this;
  }

  /** Loads everything queued so far, reporting progress in [0, 1]. */
  async load(onProgress?: (progress: number) => void): Promise<void> {
    const jobs = this.queue;
    this.queue = [];
    let done = 0;
    this.progress = jobs.length === 0 ? 1 : 0;
    onProgress?.(this.progress);
    await Promise.all(
      jobs.map(async (job) => {
        await job();
        done++;
        this.progress = done / jobs.length;
        onProgress?.(this.progress);
      }),
    );
  }

  texture(key: string): Texture {
    const t = this.textures.get(key);
    if (!t) throw new Error(`Assets: no texture "${key}"`);
    return t;
  }

  get<T = unknown>(key: string): T {
    if (!this.data.has(key)) throw new Error(`Assets: no data "${key}"`);
    return this.data.get(key) as T;
  }

  has(key: string): boolean {
    return this.textures.has(key) || this.data.has(key);
  }

  private async fetchOk(key: string, url: string): Promise<Response> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to load "${key}" from ${url}: ${res.status}`);
    return res;
  }
}
