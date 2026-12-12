export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type TextureSource = HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | ImageBitmap;

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
type AnyContext2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Creates a canvas in the DOM if there is one, otherwise an OffscreenCanvas (workers). */
export function createCanvas(width: number, height: number): AnyCanvas {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  throw new Error('createCanvas: no canvas implementation available in this environment');
}

function context2d(canvas: AnyCanvas): AnyContext2D {
  const ctx = canvas.getContext('2d') as AnyContext2D | null;
  if (!ctx) throw new Error('Could not get a 2D context');
  return ctx;
}

export interface GridOptions {
  /** Pixels around the whole sheet. */
  margin?: number;
  /** Pixels between frames. */
  spacing?: number;
  /** Only take the first `count` frames. */
  count?: number;
}

/**
 * An image plus a list of frames (sub-rectangles). A plain image has one frame covering it;
 * a sprite sheet made with `Texture.grid` has one frame per cell.
 */
export class Texture {
  readonly frames: Frame[];
  private silhouettes?: Map<string, Texture>;

  constructor(
    readonly source: TextureSource,
    frames?: Frame[],
  ) {
    this.frames = frames ?? [{ x: 0, y: 0, w: source.width, h: source.height }];
  }

  get width(): number {
    return this.source.width;
  }

  get height(): number {
    return this.source.height;
  }

  /** Frame width of the first frame (sprite sheets usually use uniform frames). */
  get frameWidth(): number {
    return this.frames[0]?.w ?? 0;
  }

  get frameHeight(): number {
    return this.frames[0]?.h ?? 0;
  }

  /** Slices a texture into a grid of equally sized frames, left to right, top to bottom. */
  static grid(texture: Texture | TextureSource, frameW: number, frameH: number, opts: GridOptions = {}): Texture {
    const source = texture instanceof Texture ? texture.source : texture;
    const margin = opts.margin ?? 0;
    const spacing = opts.spacing ?? 0;
    const frames: Frame[] = [];
    for (let y = margin; y + frameH <= source.height - margin; y += frameH + spacing) {
      for (let x = margin; x + frameW <= source.width - margin; x += frameW + spacing) {
        frames.push({ x, y, w: frameW, h: frameH });
        if (opts.count !== undefined && frames.length >= opts.count) return new Texture(source, frames);
      }
    }
    return new Texture(source, frames);
  }

  /** Draws a texture procedurally. */
  static fromCanvas(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): Texture {
    const canvas = createCanvas(width, height);
    draw(context2d(canvas) as CanvasRenderingContext2D);
    return new Texture(canvas);
  }

  /**
   * Builds pixel art from text. Each character is one pixel, looked up in `palette`;
   * `.` and space are transparent. Pass several frames to get a sprite sheet laid out
   * horizontally, either as an array of frames or as one string with frames separated by blank lines:
   *
   * ```ts
   * const coin = Texture.fromPixels(`
   *   .yy.
   *   yooy
   *   .yy.
   * `, { y: '#ffd84a', o: '#f0a020' });
   * ```
   */
  static fromPixels(art: string | string[] | string[][], palette: Record<string, string>, scale = 1): Texture {
    const frames = parsePixelArt(art);
    const fw = Math.max(...frames.flatMap((f) => f.map((row) => row.length)));
    const fh = Math.max(...frames.map((f) => f.length));
    const canvas = createCanvas(fw * frames.length * scale, fh * scale);
    const ctx = context2d(canvas);
    frames.forEach((rows, fi) => {
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const ch = row[x]!;
          if (ch === '.' || ch === ' ') continue;
          const color = palette[ch];
          if (color === undefined) throw new Error(`Texture.fromPixels: no palette entry for "${ch}"`);
          ctx.fillStyle = color;
          ctx.fillRect((fi * fw + x) * scale, y * scale, scale, scale);
        }
      });
    });
    const frameList = frames.map((_, i) => ({ x: i * fw * scale, y: 0, w: fw * scale, h: fh * scale }));
    return new Texture(canvas, frameList);
  }

  /**
   * A same-shaped copy of this texture filled with a flat color (cached per color).
   * Used for hit flashes and outlines.
   */
  silhouette(color: string): Texture {
    this.silhouettes ??= new Map();
    let tex = this.silhouettes.get(color);
    if (!tex) {
      const canvas = createCanvas(this.width, this.height);
      const ctx = context2d(canvas);
      ctx.drawImage(this.source, 0, 0);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, this.width, this.height);
      tex = new Texture(canvas, this.frames);
      this.silhouettes.set(color, tex);
    }
    return tex;
  }
}

/** @internal Exported for tests. Normalizes the accepted pixel-art formats into frames of rows. */
export function parsePixelArt(art: string | string[] | string[][]): string[][] {
  if (typeof art === 'string') {
    const frames: string[][] = [];
    let current: string[] = [];
    for (const raw of art.split('\n')) {
      const line = raw.trim();
      if (line === '') {
        if (current.length) frames.push(current);
        current = [];
      } else {
        current.push(line);
      }
    }
    if (current.length) frames.push(current);
    if (frames.length === 0) throw new Error('Texture.fromPixels: empty art');
    return frames;
  }
  if (art.length === 0) throw new Error('Texture.fromPixels: empty art');
  return typeof art[0] === 'string' ? [art as string[]] : (art as string[][]);
}
