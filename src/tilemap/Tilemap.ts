import { Rect } from '../math/Rect';
import type { Renderer } from '../render/Renderer';
import type { Texture } from '../render/Texture';

export interface TilemapOptions {
  /** Size in tiles. */
  width: number;
  height: number;
  tileSize: number;
  /** Row-major tile ids, `width * height` long. 0 means empty. */
  data?: number[];
  /** Tile ids that block movement on all sides. */
  solid?: Iterable<number>;
  /** Tile ids that only block things falling onto them from above (jump-through platforms). */
  oneWay?: Iterable<number>;
  /** Sprite sheet whose frame `id - 1` is drawn for tile `id`. */
  tileset?: Texture;
  /** Flat colors per tile id, used when there is no tileset frame for an id. */
  colors?: Record<number, string>;
  /** World position of the map's top-left corner. */
  x?: number;
  y?: number;
}

/** A position found in a tilemap, in tile and world (tile center) coordinates. */
export interface TileHit {
  tx: number;
  ty: number;
  id: number;
  x: number;
  y: number;
}

export interface TileRaycastHit extends TileHit {
  /** Distance from the ray origin to where it entered the tile. */
  distance: number;
  /** Surface normal of the side that was hit. */
  normalX: number;
  normalY: number;
}

/**
 * A grid of tile ids with collision flags. Used both for drawing levels and by
 * `PhysicsSystem` for fast, tunnelling-free collision against level geometry.
 */
export class Tilemap {
  readonly width: number;
  readonly height: number;
  readonly tileSize: number;
  readonly data: number[];
  readonly solid: Set<number>;
  readonly oneWay: Set<number>;
  tileset: Texture | null;
  colors: Record<number, string>;
  x: number;
  y: number;
  /** When true, everything outside the map counts as solid. Default false. */
  boundsSolid = false;

  constructor(options: TilemapOptions) {
    this.width = options.width;
    this.height = options.height;
    this.tileSize = options.tileSize;
    this.data = options.data ? [...options.data] : new Array(this.width * this.height).fill(0);
    if (this.data.length !== this.width * this.height) {
      throw new Error(`Tilemap: data has ${this.data.length} entries, expected ${this.width * this.height}`);
    }
    this.solid = new Set(options.solid ?? []);
    this.oneWay = new Set(options.oneWay ?? []);
    this.tileset = options.tileset ?? null;
    this.colors = options.colors ?? {};
    this.x = options.x ?? 0;
    this.y = options.y ?? 0;
  }

  /**
   * Builds a map from ASCII rows. `legend` maps characters to tile ids; characters
   * not in the legend (such as spawn markers) become empty tiles and can be found
   * with the returned `markers`.
   *
   * ```ts
   * const { map, markers } = Tilemap.fromStrings([
   *   '#........#',
   *   '#..P...C.#',
   *   '##########',
   * ], { '#': 1 }, { tileSize: 16, solid: [1] });
   * markers.P; // [{ tx: 3, ty: 1, x: 56, y: 24, id: 0 }]
   * ```
   */
  static fromStrings(
    rows: readonly string[],
    legend: Record<string, number>,
    options: Omit<TilemapOptions, 'width' | 'height' | 'data'>,
  ): { map: Tilemap; markers: Record<string, TileHit[]> } {
    const height = rows.length;
    const width = Math.max(0, ...rows.map((r) => r.length));
    const data = new Array<number>(width * height).fill(0);
    const markers: Record<string, TileHit[]> = {};
    const ts = options.tileSize;
    const ox = options.x ?? 0;
    const oy = options.y ?? 0;
    rows.forEach((row, ty) => {
      for (let tx = 0; tx < width; tx++) {
        const ch = row[tx] ?? ' ';
        const id = legend[ch];
        if (id !== undefined) {
          data[ty * width + tx] = id;
        } else if (ch !== '.' && ch !== ' ') {
          (markers[ch] ??= []).push({ tx, ty, id: 0, x: ox + (tx + 0.5) * ts, y: oy + (ty + 0.5) * ts });
        }
      }
    });
    return { map: new Tilemap({ ...options, width, height, data }), markers };
  }

  /** Width of the map in world pixels. */
  get pixelWidth(): number {
    return this.width * this.tileSize;
  }

  get pixelHeight(): number {
    return this.height * this.tileSize;
  }

  get bounds(): Rect {
    return new Rect(this.x, this.y, this.pixelWidth, this.pixelHeight);
  }

  inBounds(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height;
  }

  /** Tile id at a tile coordinate (0 outside the map). */
  get(tx: number, ty: number): number {
    return this.inBounds(tx, ty) ? this.data[ty * this.width + tx]! : 0;
  }

  set(tx: number, ty: number, id: number): void {
    if (this.inBounds(tx, ty)) this.data[ty * this.width + tx] = id;
  }

  /** Converts a world x to a tile column. */
  toTileX(worldX: number): number {
    return Math.floor((worldX - this.x) / this.tileSize);
  }

  toTileY(worldY: number): number {
    return Math.floor((worldY - this.y) / this.tileSize);
  }

  /** World x of a tile column's left edge. */
  toWorldX(tx: number): number {
    return this.x + tx * this.tileSize;
  }

  toWorldY(ty: number): number {
    return this.y + ty * this.tileSize;
  }

  isSolid(tx: number, ty: number): boolean {
    if (!this.inBounds(tx, ty)) return this.boundsSolid;
    return this.solid.has(this.data[ty * this.width + tx]!);
  }

  isOneWay(tx: number, ty: number): boolean {
    return this.inBounds(tx, ty) && this.oneWay.has(this.data[ty * this.width + tx]!);
  }

  /** Tile id at a world position. */
  getAt(worldX: number, worldY: number): number {
    return this.get(this.toTileX(worldX), this.toTileY(worldY));
  }

  isSolidAt(worldX: number, worldY: number): boolean {
    return this.isSolid(this.toTileX(worldX), this.toTileY(worldY));
  }

  /** Calls `fn` for every tile coordinate touched by a world-space rect. */
  forEachIn(rect: Rect, fn: (tx: number, ty: number, id: number) => void): void {
    const x0 = this.toTileX(rect.x);
    const y0 = this.toTileY(rect.y);
    // Subtract a hair so a rect ending exactly on a tile edge does not touch the next tile.
    const x1 = this.toTileX(rect.right - 1e-6);
    const y1 = this.toTileY(rect.bottom - 1e-6);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) fn(tx, ty, this.get(tx, ty));
  }

  /** True when any solid tile overlaps the rect. */
  overlapsSolid(rect: Rect): boolean {
    let hit = false;
    this.forEachIn(rect, (tx, ty) => {
      if (!hit && this.isSolid(tx, ty)) hit = true;
    });
    return hit;
  }

  /** Every tile with the given id. */
  findAll(id: number): TileHit[] {
    const out: TileHit[] = [];
    for (let ty = 0; ty < this.height; ty++) {
      for (let tx = 0; tx < this.width; tx++) {
        if (this.data[ty * this.width + tx] === id) {
          out.push({ tx, ty, id, x: this.toWorldX(tx) + this.tileSize / 2, y: this.toWorldY(ty) + this.tileSize / 2 });
        }
      }
    }
    return out;
  }

  /**
   * Casts a ray against solid tiles (DDA grid traversal). Returns the first solid tile hit
   * within `maxDistance`, or null. Handy for line of sight, lasers and ground checks.
   */
  raycast(x: number, y: number, dirX: number, dirY: number, maxDistance: number): TileRaycastHit | null {
    const len = Math.hypot(dirX, dirY);
    if (len === 0) return null;
    const dx = dirX / len;
    const dy = dirY / len;
    const ts = this.tileSize;
    let tx = this.toTileX(x);
    let ty = this.toTileY(y);
    const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
    const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
    const tDeltaX = stepX !== 0 ? ts / Math.abs(dx) : Infinity;
    const tDeltaY = stepY !== 0 ? ts / Math.abs(dy) : Infinity;
    const nextEdgeX = this.toWorldX(tx + (stepX > 0 ? 1 : 0));
    const nextEdgeY = this.toWorldY(ty + (stepY > 0 ? 1 : 0));
    let tMaxX = stepX !== 0 ? (nextEdgeX - x) / dx : Infinity;
    let tMaxY = stepY !== 0 ? (nextEdgeY - y) / dy : Infinity;
    let distance = 0;
    let normalX = 0;
    let normalY = 0;

    // Starting inside a solid tile counts as an immediate hit.
    while (distance <= maxDistance) {
      if (this.isSolid(tx, ty)) {
        return {
          tx,
          ty,
          id: this.get(tx, ty),
          x: this.toWorldX(tx) + ts / 2,
          y: this.toWorldY(ty) + ts / 2,
          distance,
          normalX,
          normalY,
        };
      }
      if (tMaxX < tMaxY) {
        distance = tMaxX;
        tMaxX += tDeltaX;
        tx += stepX;
        normalX = -stepX;
        normalY = 0;
      } else {
        distance = tMaxY;
        tMaxY += tDeltaY;
        ty += stepY;
        normalX = 0;
        normalY = -stepY;
      }
      // Stop once the ray has left the map for good.
      if (!this.boundsSolid && ((stepX > 0 && tx >= this.width) || (stepX < 0 && tx < 0) || (stepY > 0 && ty >= this.height) || (stepY < 0 && ty < 0))) {
        return null;
      }
    }
    return null;
  }

  /** Draws the tiles visible in `view` (world space; usually `camera.view`). */
  render(renderer: Renderer, view?: Rect): void {
    const ts = this.tileSize;
    const x0 = Math.max(0, view ? this.toTileX(view.left) : 0);
    const y0 = Math.max(0, view ? this.toTileY(view.top) : 0);
    const x1 = Math.min(this.width - 1, view ? this.toTileX(view.right) : this.width - 1);
    const y1 = Math.min(this.height - 1, view ? this.toTileY(view.bottom) : this.height - 1);
    const tileset = this.tileset;
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const id = this.data[ty * this.width + tx]!;
        if (id === 0) continue;
        const wx = this.x + tx * ts;
        const wy = this.y + ty * ts;
        if (tileset && tileset.frames[id - 1]) {
          renderer.drawTexture(tileset, id - 1, wx, wy, { anchorX: 0, anchorY: 0 });
        } else {
          const color = this.colors[id];
          if (color) renderer.fillRect(wx, wy, ts, ts, color);
        }
      }
    }
  }
}
