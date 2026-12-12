import type { Camera } from './Camera';
import type { Texture } from './Texture';

export interface RendererOptions {
  /** Virtual (game) resolution. Everything is drawn in these units. */
  width: number;
  height: number;
  /** Canvas to draw into. Created and appended to `parent` when omitted. */
  canvas?: HTMLCanvasElement;
  /** Element the canvas is fitted into. Defaults to the canvas's parent, or `document.body`. */
  parent?: HTMLElement;
  /** Crisp, unsmoothed scaling for pixel art. Default true. */
  pixelArt?: boolean;
  /** Only scale the canvas by whole numbers (sharpest pixel art). Default false. */
  integerScale?: boolean;
  /** Snap the camera to virtual pixels instead of device pixels. Default false. */
  roundPixels?: boolean;
  /** Clear color, or null to leave the canvas transparent. Default '#000'. */
  background?: string | null;
  /** Upper bound for devicePixelRatio, to cap fill-rate on very dense screens. Default 2. */
  maxPixelRatio?: number;
}

export interface DrawOptions {
  /** 0..1 within the frame; 0.5/0.5 (default) centers it on x/y. */
  anchorX?: number;
  anchorY?: number;
  flipX?: boolean;
  flipY?: boolean;
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  alpha?: number;
}

export interface TextOptions {
  size?: number;
  color?: string;
  font?: string;
  bold?: boolean;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  /** Draws a 1px drop shadow in this color first. */
  shadow?: string;
  alpha?: number;
}

/**
 * A Canvas 2D renderer with a fixed virtual resolution.
 *
 * The canvas is fitted to its parent and its backing store is sized to the real device pixels,
 * so text and shapes stay sharp while all game code works in virtual pixels.
 */
export class Renderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  background: string | null;
  readonly pixelArt: boolean;
  readonly integerScale: boolean;
  readonly roundPixels: boolean;
  /** Backing-store pixels per virtual pixel. */
  pixelRatio = 1;
  /** CSS pixels per virtual pixel. */
  displayScale = 1;
  /** Draw calls issued this frame (sprites, shapes, text). */
  drawCalls = 0;

  private readonly parent: HTMLElement;
  private readonly maxPixelRatio: number;
  private resizeObserver: ResizeObserver | null = null;
  private readonly onWindowResize = () => this.resize();

  constructor(options: RendererOptions) {
    this.width = options.width;
    this.height = options.height;
    this.background = options.background === undefined ? '#000' : options.background;
    this.pixelArt = options.pixelArt ?? true;
    this.integerScale = options.integerScale ?? false;
    this.roundPixels = options.roundPixels ?? false;
    this.maxPixelRatio = options.maxPixelRatio ?? 2;

    this.canvas = options.canvas ?? document.createElement('canvas');
    this.parent = options.parent ?? this.canvas.parentElement ?? document.body;
    if (!this.canvas.parentElement) this.parent.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Renderer: 2D canvas context is not available');
    this.ctx = ctx;

    this.canvas.style.display = 'block';
    this.canvas.style.touchAction = 'none';
    if (this.pixelArt) this.canvas.style.imageRendering = 'pixelated';
    this.canvas.tabIndex = 0;
    this.canvas.style.outline = 'none';

    this.resize();
    if (typeof ResizeObserver !== 'undefined' && this.parent !== document.body) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.parent);
    } else {
      window.addEventListener('resize', this.onWindowResize);
    }
  }

  /** Re-fits the canvas to its parent. Called automatically on resize. */
  resize(): void {
    const isBody = this.parent === document.body;
    const availW = isBody ? window.innerWidth : this.parent.clientWidth;
    const availH = isBody ? window.innerHeight : this.parent.clientHeight;
    let scale = Math.min(availW / this.width, availH / this.height);
    if (!Number.isFinite(scale) || scale <= 0) scale = 1;
    if (this.integerScale && scale >= 1) scale = Math.floor(scale);
    this.displayScale = scale;

    const dpr = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);
    this.pixelRatio = scale * dpr;
    this.canvas.width = Math.max(1, Math.round(this.width * this.pixelRatio));
    this.canvas.height = Math.max(1, Math.round(this.height * this.pixelRatio));
    this.canvas.style.width = `${Math.round(this.width * scale)}px`;
    this.canvas.style.height = `${Math.round(this.height * scale)}px`;
    this.resetTransform();
  }

  /** Converts a client (CSS pixel) coordinate, e.g. from a pointer event, into virtual pixels. */
  clientToVirtual(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / (r.width || 1)) * this.width,
      y: ((clientY - r.top) / (r.height || 1)) * this.height,
    };
  }

  /** Resets the transform to plain virtual-pixel space (no camera). */
  resetTransform(): void {
    const pr = this.pixelRatio;
    this.ctx.setTransform(pr, 0, 0, pr, 0, 0);
    this.ctx.imageSmoothingEnabled = !this.pixelArt;
    this.ctx.globalAlpha = 1;
  }

  /** Starts a frame: resets state and clears to the background color. */
  beginFrame(): void {
    this.drawCalls = 0;
    this.resetTransform();
    if (this.background) {
      this.ctx.fillStyle = this.background;
      this.ctx.fillRect(0, 0, this.width, this.height);
    } else {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }

  /** Applies a camera transform until `popCamera()`. */
  pushCamera(camera: Camera, alpha: number): void {
    const { x, y } = camera.renderPosition(alpha);
    const pr = this.pixelRatio;
    const z = camera.zoom;
    let tx = this.width / 2 - x * z;
    let ty = this.height / 2 - y * z;
    // Snap the translation to whole pixels so tiles never shimmer or show seams.
    if (this.roundPixels) {
      tx = Math.round(tx);
      ty = Math.round(ty);
    } else {
      tx = Math.round(tx * pr) / pr;
      ty = Math.round(ty * pr) / pr;
    }
    this.ctx.save();
    this.ctx.setTransform(pr * z, 0, 0, pr * z, tx * pr, ty * pr);
  }

  popCamera(): void {
    this.ctx.restore();
  }

  /** Runs `draw` with a camera applied. */
  withCamera(camera: Camera, alpha: number, draw: () => void): void {
    this.pushCamera(camera, alpha);
    try {
      draw();
    } finally {
      this.popCamera();
    }
  }

  /** Draws one frame of a texture. With no options it is centered on (x, y). */
  drawTexture(texture: Texture, frameIndex: number, x: number, y: number, opts: DrawOptions = {}): void {
    const frame = texture.frames[frameIndex] ?? texture.frames[0];
    if (!frame) return;
    const ctx = this.ctx;
    const ax = opts.anchorX ?? 0.5;
    const ay = opts.anchorY ?? 0.5;
    const sx = (opts.scaleX ?? 1) * (opts.flipX ? -1 : 1);
    const sy = (opts.scaleY ?? 1) * (opts.flipY ? -1 : 1);
    const rotation = opts.rotation ?? 0;
    const alpha = opts.alpha ?? 1;
    if (alpha <= 0) return;
    this.drawCalls++;

    if (sx === 1 && sy === 1 && rotation === 0) {
      // Fast path: no transform change needed.
      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = prevAlpha * alpha;
      ctx.drawImage(texture.source, frame.x, frame.y, frame.w, frame.h, x - frame.w * ax, y - frame.h * ay, frame.w, frame.h);
      ctx.globalAlpha = prevAlpha;
      return;
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    if (rotation !== 0) ctx.rotate(rotation);
    ctx.scale(sx, sy);
    ctx.drawImage(texture.source, frame.x, frame.y, frame.w, frame.h, -frame.w * ax, -frame.h * ay, frame.w, frame.h);
    ctx.restore();
  }

  fillRect(x: number, y: number, w: number, h: number, color: string, alpha = 1): void {
    this.drawCalls++;
    const ctx = this.ctx;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = prev;
  }

  strokeRect(x: number, y: number, w: number, h: number, color: string, lineWidth = 1): void {
    this.drawCalls++;
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = lineWidth;
    // Inset by half a line so a 1px stroke lands exactly on pixel boundaries.
    const o = lineWidth / 2;
    this.ctx.strokeRect(x + o, y + o, w - lineWidth, h - lineWidth);
  }

  fillCircle(x: number, y: number, radius: number, color: string, alpha = 1): void {
    this.drawCalls++;
    const ctx = this.ctx;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = prev;
  }

  strokeCircle(x: number, y: number, radius: number, color: string, lineWidth = 1): void {
    this.drawCalls++;
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = lineWidth;
    this.ctx.beginPath();
    this.ctx.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
    this.ctx.stroke();
  }

  line(x1: number, y1: number, x2: number, y2: number, color: string, lineWidth = 1): void {
    this.drawCalls++;
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = lineWidth;
    this.ctx.beginPath();
    this.ctx.moveTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.ctx.stroke();
  }

  fillPolygon(points: readonly { x: number; y: number }[], color: string, alpha = 1): void {
    if (points.length < 3) return;
    this.drawCalls++;
    const ctx = this.ctx;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0]!.x, points[0]!.y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i]!.x, points[i]!.y);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = prev;
  }

  text(str: string, x: number, y: number, opts: TextOptions = {}): void {
    this.drawCalls++;
    const ctx = this.ctx;
    ctx.font = this.font(opts);
    ctx.textAlign = opts.align ?? 'left';
    ctx.textBaseline = opts.baseline ?? 'top';
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * (opts.alpha ?? 1);
    if (opts.shadow) {
      ctx.fillStyle = opts.shadow;
      ctx.fillText(str, x + 1, y + 1);
    }
    ctx.fillStyle = opts.color ?? '#fff';
    ctx.fillText(str, x, y);
    ctx.globalAlpha = prev;
  }

  measureText(str: string, opts: TextOptions = {}): number {
    this.ctx.font = this.font(opts);
    return this.ctx.measureText(str).width;
  }

  /** Fills the whole screen (ignores the camera), e.g. for fades and overlays. */
  fillScreen(color: string, alpha = 1): void {
    this.ctx.save();
    this.resetTransform();
    this.fillRect(0, 0, this.width, this.height, color, alpha);
    this.ctx.restore();
  }

  destroy(): void {
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.onWindowResize);
  }

  private font(opts: TextOptions): string {
    return `${opts.bold ? 'bold ' : ''}${opts.size ?? 8}px ${opts.font ?? 'monospace'}`;
  }
}
