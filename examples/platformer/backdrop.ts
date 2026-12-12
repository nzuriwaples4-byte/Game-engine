import { Random, wrap, type Renderer, type Texture } from '../../src/index';
import { C, ridgeTexture, skyTexture } from './art';

interface Mote {
  x: number;
  y: number;
  speed: number;
  phase: number;
  size: number;
  color: string;
}

/** The cave backdrop shared by every scene: gradient sky, two parallax rock bands and drifting embers. */
export class Backdrop {
  private readonly sky: Texture;
  private readonly far: Texture;
  private readonly mid: Texture;
  private readonly motes: Mote[] = [];
  private time = 0;

  constructor(
    private readonly width: number,
    private readonly height: number,
  ) {
    this.sky = skyTexture(width, height);
    // Layers are taller than the screen so vertical parallax never uncovers an edge.
    this.far = ridgeTexture(width, height + 80, C.farRock, 3, 150, 14);
    this.mid = ridgeTexture(width, height + 80, C.midRock, 11, 178, 9);
    const rng = new Random(77);
    for (let i = 0; i < 36; i++) {
      this.motes.push({
        x: rng.range(0, width),
        y: rng.range(0, height),
        speed: rng.range(6, 22),
        phase: rng.range(0, Math.PI * 2),
        size: rng.chance(0.2) ? 2 : 1,
        color: rng.pick([C.ember, C.gold, '#ff9a3a']),
      });
    }
  }

  update(dt: number): void {
    this.time += dt;
    for (const m of this.motes) {
      m.y -= m.speed * dt;
      m.x += Math.sin(this.time * 1.3 + m.phase) * 4 * dt;
      if (m.y < -4) m.y += this.height + 8;
    }
  }

  /** `scrollX`/`scrollY` is the camera position (or any value that grows as the view moves). */
  render(r: Renderer, scrollX: number, scrollY: number): void {
    r.drawTexture(this.sky, 0, 0, 0, { anchorX: 0, anchorY: 0 });
    this.layer(r, this.far, scrollX * 0.15, -32 - scrollY * 0.05);
    this.layer(r, this.mid, scrollX * 0.35, -20 - scrollY * 0.12);
    for (const m of this.motes) {
      const x = wrap(m.x - scrollX * 0.6, 0, this.width);
      const flicker = 0.45 + 0.55 * Math.abs(Math.sin(this.time * 3 + m.phase));
      r.fillRect(Math.round(x), Math.round(m.y), m.size, m.size, m.color, flicker);
    }
  }

  private layer(r: Renderer, tex: Texture, scroll: number, y: number): void {
    const w = tex.width;
    for (let x = -wrap(scroll, 0, w); x < this.width; x += w) {
      r.drawTexture(tex, 0, Math.round(x), Math.round(y), { anchorX: 0, anchorY: 0 });
    }
  }
}
