/**
 * Port Meridian: a deterministic city layout made only of axis-aligned boxes, so the same data
 * drives collision, line anchors, rendering and the map. No three.js in here: it runs in tests.
 */
import { Random } from '../../../src/math/Random';

export interface V3 { x: number; y: number; z: number }
export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const dist3 = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const dist2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export interface Box {
  x0: number; y0: number; z0: number; x1: number; y1: number; z1: number;
  /** Facade style: 0 slate tower, 1 painted terrace, 2 warehouse, 3 brick, 4 stone, 5 plain (no windows), 9 invisible. */
  style: number;
  color: number;
  /** Can lines be anchored to it? */
  anchor: boolean;
}

export const PITCH = 84;
export const ROAD = 20;
export const COLS = 14;
export const ROWS = 12;
export const CANAL_COL = 9;
export const BRIDGE_ROADS = [2, 5, 9];
export const WATER_Y = -3.4;
export const WIDTH = COLS * PITCH;
export const DEPTH = ROWS * PITCH;
export const SEA_Y = 35;
export const TRAMS: { axis: 'x' | 'z'; at: number; from: number; to: number }[] = [
  { axis: 'z', at: 3 * PITCH, from: 0, to: 12 * PITCH }, { axis: 'z', at: 7 * PITCH, from: 0, to: 12 * PITCH }, { axis: 'z', at: 12 * PITCH, from: 0, to: 12 * PITCH }, { axis: 'x', at: 5 * PITCH, from: 0, to: 14 * PITCH },
];
export const TRAM_Y = 27;
export const WALL = { z0: DEPTH + 14, z1: DEPTH + 50, y: 46 };

/** One character per block, north to south. Lower-case letters are landmarks. */
export const PLAN = [
  'TTTHHHHHH~SSSS',
  'TaTHHHHHH~SuSS',
  'TTTHeHHHp~SSSS',
  'TTTHHlHHH~SShS',
  'TTTHHHHHK~SSSS',
  'TTTPPPKKK~SSSS',
  'TTTPPPKmK~GGGG',
  'TTTKKKKKK~GgGG',
  'OOwOOKKKf~GGGG',
  'OOOOOOOOc~GGGG',
  'OOOyOOOOO~GGbG',
  'OOOOOOOOO~GGGG',
] as const;

export const DISTRICTS: Record<string, string> = {
  T: 'The Terraces', H: 'Highgarth', K: 'Kite Market', O: 'Old Harbour', S: "Scholars' Reach", G: 'Greywater', P: 'Lantern Park', '~': 'The Long Canal',
};
const HOME: Record<string, string> = { a: 'T', e: 'H', p: 'H', l: 'H', u: 'S', h: 'S', m: 'K', f: 'K', w: 'O', c: 'O', y: 'O', g: 'G', b: 'G' };

export const cellAt = (x: number, z: number): string => {
  const i = Math.floor(x / PITCH);
  const j = Math.floor(z / PITCH);
  return PLAN[j]?.[i] ?? '.';
};
export function districtAt(x: number, z: number): string {
  if (z > DEPTH + 8 && x > -20 && x < WIDTH + 20) return 'The Barrage';
  const c = cellAt(x, z);
  if (c === '.') return 'Open Water';
  return DISTRICTS[HOME[c] ?? c] ?? 'Port Meridian';
}

export type Prop = { kind: 'tree' | 'lamp' | 'tank' | 'vent' | 'mast' | 'awning' | 'bench' | 'crate' | 'chimney' | 'planter' | 'sign' | 'bollard'; x: number; y: number; z: number; r: number; s: number; c: number };
export interface Room { id: string; name: string; x: number; z: number; y: number; w: number; d: number; h: number; door: V3; spawn: V3 }
export interface Door { room: string; at: V3; label: string }

const PAINT = [0xe9b9a0, 0xf0d9a8, 0xd9e0cf, 0xa9c7c4, 0xe3cbd0, 0xc98f6e, 0xf2e9d8, 0x8fb0b8];
const SLATE = [0x5c6f78, 0x7b8a8c, 0x46606a, 0x94a3a0, 0x3d525c, 0xa89f8d];
const SHED = [0x8d4b36, 0x55666b, 0xa37a4c, 0x6e7f78, 0x9a5a42];
const BRICK = [0x8a5a47, 0x74594e, 0x9b7359, 0x66655e, 0x7f6a55];
const STONE = [0xcfc4ae, 0xb9b3a2, 0xd8cdb6, 0xa8a799];

export class City {
  readonly boxes: Box[] = [];
  readonly props: Prop[] = [];
  readonly rooms: Record<string, Room> = {};
  readonly doors: Door[] = [];
  readonly places: Record<string, V3> = {};
  readonly vents: V3[] = [];
  private readonly grid = new Map<number, Box[]>();
  private readonly cell = 42;

  constructor(seed = 1871) {
    const rnd = new Random(seed);
    const west = CANAL_COL * PITCH + ROAD / 2;
    const east = (CANAL_COL + 1) * PITCH - ROAD / 2;
    // Land masses, then bridges.
    this.add(-10, -14, -10, west, 0, DEPTH + 10, 5, 0x8c8a80, false);
    this.add(east, -14, -10, WIDTH + 10, 0, DEPTH + 10, 5, 0x8c8a80, false);
    for (const j of BRIDGE_ROADS) this.add(west, -1.2, j * PITCH - 8, east, 0, j * PITCH + 8, 5, 0x9a8f7c, false);
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) this.block(PLAN[j]![i]!, i, j, rnd);
    this.barrage();
    this.trams();
    this.streetFurniture(rnd);
    this.interiors();
    this.landmarks(rnd);
  }

  add(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, style = 5, color = 0x888888, anchor = true): Box {
    const b: Box = { x0, y0, z0, x1, y1, z1, style, color, anchor };
    this.boxes.push(b);
    const c = this.cell;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++)
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const k = key(i, j);
        const list = this.grid.get(k);
        if (list) list.push(b);
        else this.grid.set(k, [b]);
      }
    return b;
  }

  /** Visits every box whose footprint may touch the square around (x, z). Large boxes may be visited twice. */
  near(x: number, z: number, r: number, fn: (b: Box) => void): void {
    const c = this.cell;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++)
      for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) {
        const list = this.grid.get(key(i, j));
        if (list) for (const b of list) fn(b);
      }
  }

  /** Height of the highest surface at (x, z) that is at or below `y`. */
  groundAt(x: number, z: number, y = 1e4, r = 0): number {
    let best = x > 2000 ? -100 : WATER_Y;
    this.near(x, z, r + 0.01, (b) => {
      if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && b.y1 <= y + 0.35 && b.y1 > best) best = b.y1;
    });
    return best;
  }

  /** Slab-test raycast. Returns distance, normal and box of the nearest hit. */
  raycast(o: V3, d: V3, max: number): { t: number; n: V3; box: Box } | null {
    let best = null as { t: number; n: V3; box: Box } | null;
    const seen = new Set<Box>();
    const steps = Math.ceil(max / 30) || 1;
    for (let s = 0; s <= steps; s++) {
      const m = (max * s) / steps;
      if (best && best.t < m - 60) break;
      this.near(o.x + d.x * m, o.z + d.z * m, 16, (b) => {
        if (seen.has(b)) return;
        seen.add(b);
        const hit = rayBox(o, d, b);
        if (hit && hit.t <= max && (!best || hit.t < best.t)) best = { ...hit, box: b };
      });
    }
    return best;
  }

  /** True when nothing solid blocks the straight line between two points. */
  clear(a: V3, b: V3): boolean {
    const l = dist3(a, b);
    if (l < 0.01) return true;
    const h = this.raycast(a, { x: (b.x - a.x) / l, y: (b.y - a.y) / l, z: (b.z - a.z) / l }, l - 0.3);
    return !h;
  }

  // ------------------------------------------------------------------ generation

  private block(type: string, i: number, j: number, rnd: Random): void {
    const x = i * PITCH + ROAD / 2;
    const z = j * PITCH + ROAD / 2;
    const W = PITCH - ROAD;
    const lots = (nx: number, nz: number, gap: number, build: (x0: number, z0: number, x1: number, z1: number) => void) => {
      const w = W / nx;
      const d = W / nz;
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
        const gx = a > 0 ? gap : 0;
        const gz = b > 0 ? gap : 0;
        build(x + a * w + gx, z + b * d + gz, x + (a + 1) * w, z + (b + 1) * d);
      }
    };
    if (type === 'H') {
      const n = rnd.chance(0.35) ? 1 : 2;
      lots(n, 2, 7, (x0, z0, x1, z1) => {
        const center = 1 - Math.min(1, Math.hypot(i - 5.5, j - 2.5) / 5);
        const h = rnd.range(48, 80) + center * rnd.range(20, 95);
        const color = rnd.pick(rnd.chance(0.7) ? SLATE : STONE);
        const style = rnd.chance(0.72) ? 0 : 4;
        const podium = rnd.range(14, 24);
        this.add(x0, 0, z0, x1, podium, z1, 4, rnd.pick(STONE));
        let inset = rnd.range(1.5, 5);
        let y = podium;
        const tiers = rnd.int(1, 3);
        for (let t = 0; t < tiers; t++) {
          const top = t === tiers - 1 ? h : y + (h - podium) / tiers + rnd.range(-6, 6);
          this.add(x0 + inset, y, z0 + inset, x1 - inset, top, z1 - inset, style, color);
          y = top;
          inset += rnd.range(2, 4.5);
        }
        this.roof(x0 + inset, z0 + inset, x1 - inset, z1 - inset, y, rnd, 0);
      });
    } else if (type === 'T') {
      lots(3, 2, rnd.chance(0.5) ? 3 : 0, (x0, z0, x1, z1) => {
        const h = Math.round(rnd.range(5, 11)) * 3.4;
        this.add(x0, 0, z0, x1, h, z1, 1, rnd.pick(PAINT));
        this.roof(x0, z0, x1, z1, h, rnd, 1);
      });
    } else if (type === 'K') {
      lots(rnd.int(2, 3), 2, 5, (x0, z0, x1, z1) => {
        const h = rnd.range(24, 58);
        const st = rnd.pick([1, 3, 4]);
        const col = rnd.pick(st === 1 ? PAINT : st === 3 ? BRICK : STONE);
        if (h > 40) {
          this.add(x0, 0, z0, x1, h * 0.6, z1, st, col);
          this.add(x0 + 3, h * 0.6, z0 + 3, x1 - 3, h, z1 - 3, st, col);
          this.roof(x0 + 3, z0 + 3, x1 - 3, z1 - 3, h, rnd, 1);
        } else {
          this.add(x0, 0, z0, x1, h, z1, st, col);
          this.roof(x0, z0, x1, z1, h, rnd, 1);
        }
        const cx = (x0 + x1) / 2;
        this.props.push({ kind: 'awning', x: cx, y: 3.4, z: z0 === z ? z0 : z1, r: z0 === z ? Math.PI : 0, s: Math.min(10, x1 - x0 - 4), c: rnd.int(0, 4) });
        if (rnd.chance(0.6)) this.props.push({ kind: 'sign', x: cx, y: rnd.range(7, 14), z: z0 === z ? z0 - 0.3 : z1 + 0.3, r: z0 === z ? Math.PI : 0, s: rnd.range(1.6, 2.6), c: rnd.int(0, 7) });
      });
    } else if (type === 'O') {
      lots(rnd.int(1, 2), 2, 8, (x0, z0, x1, z1) => {
        const h = rnd.range(14, 34);
        this.add(x0, 0, z0, x1, h, z1, 2, rnd.pick(SHED));
        this.roof(x0, z0, x1, z1, h, rnd, 2);
      });
      if (rnd.chance(0.4)) this.crane(x + W / 2, z + W / 2 - 1, rnd);
    } else if (type === 'S') {
      lots(2, 2, 9, (x0, z0, x1, z1) => {
        const h = rnd.range(26, 62);
        this.add(x0, 0, z0, x1, h * 0.75, z1, 4, rnd.pick(STONE));
        this.add(x0 + 5, h * 0.75, z0 + 5, x1 - 5, h, z1 - 5, 3, rnd.pick(BRICK));
        this.roof(x0 + 5, z0 + 5, x1 - 5, z1 - 5, h, rnd, 1);
      });
    } else if (type === 'G') {
      lots(rnd.int(2, 3), 2, 6, (x0, z0, x1, z1) => {
        const h = rnd.range(26, 60);
        this.add(x0, 0, z0, x1, h, z1, 3, rnd.pick(BRICK));
        this.roof(x0, z0, x1, z1, h, rnd, 2);
      });
    } else if (type === 'P') {
      for (let k = 0; k < 26; k++) {
        const px = x + rnd.range(2, W - 2);
        const pz = z + rnd.range(2, W - 2);
        if (Math.abs(px - x - W / 2) < 5 || Math.abs(pz - z - W / 2) < 5) continue;
        this.props.push({ kind: 'tree', x: px, y: 0, z: pz, r: rnd.range(0, 6), s: rnd.range(1.1, 2), c: rnd.int(0, 3) });
      }
      for (let k = 0; k < 4; k++) this.props.push({ kind: 'bench', x: x + 14 + k * 12, y: 0, z: z + W / 2 + 4, r: 0, s: 1, c: 0 });
    } else if (type === 'l') {
      // The Meridian Light: the tallest thing in the city.
      this.add(x + 6, 0, z + 6, x + W - 6, 22, z + W - 6, 4, 0xd8cdb6);
      this.add(x + 16, 22, z + 16, x + W - 16, 120, z + W - 16, 0, 0x3f6d78);
      this.add(x + 21, 120, z + 21, x + W - 21, 205, z + W - 21, 0, 0x4d8088);
      this.add(x + 25, 205, z + 25, x + W - 25, 236, z + W - 25, 4, 0xe9ddc2);
      this.places.light = v3(x + W / 2, 236, z + W / 2);
    } else if (type === 'c') {
      this.add(x + 4, 0, z + 4, x + W - 4, 12, z + W - 4, 2, 0x55666b);
      this.add(x + 24, 12, z + 24, x + W - 24, 74, z + W - 24, 4, 0xe0d8c6);
      this.add(x + 19, 74, z + 19, x + W - 19, 84, z + W - 19, 0, 0x2f6470);
      this.places.control = v3(x + W / 2, 84, z + W / 2);
      this.places.controlYard = v3(x + 12, 12, z + 12);
    } else if (type === 'a' || type === 'h' || type === 'u' || type === 'p' || type === 'w') {
      const c = { a: 0xd9593f, h: 0xf0ece0, u: 0xc9a97a, p: 0x3d5f78, w: 0xa37a4c }[type];
      const h = { a: 18, h: 46, u: 34, p: 26, w: 22 }[type];
      this.add(x + 2, 0, z + 2, x + W - 2, h, z + W * 0.55, type === 'w' ? 2 : 4, c);
      this.roof(x + 2, z + 2, x + W - 2, z + W * 0.55, h, rnd, 1);
      this.places[{ a: 'station', h: 'hospital', u: 'school', p: 'watch', w: 'tramworks' }[type]] = v3(x + W / 2, 0, z + W * 0.78);
    } else if (type === 'm' || type === 'y' || type === 'f' || type === 'e' || type === 'g' || type === 'b') {
      this.places[{ m: 'market', y: 'yard', f: 'ferry', e: 'opera', g: 'boardwalk', b: 'basin' }[type]] = v3(x + W / 2, 0, z + W / 2);
      if (type === 'y') { this.crane(x + 8, z + 10, rnd); this.crane(x + W - 8, z + W - 12, rnd); }
      if (type === 'm' || type === 'f' || type === 'e') for (let k = 0; k < 8; k++)
        this.props.push({ kind: k % 2 ? 'planter' : 'bench', x: x + 8 + k * 7, y: 0, z: z + (k % 4 < 2 ? 6 : W - 6), r: 0, s: 1, c: k });
      if (type !== 'e' && type !== 'f') for (let k = 0; k < 7; k++) {
        const px = x + rnd.range(4, W - 4);
        const pz = z + (rnd.chance() ? rnd.range(3, 12) : W - rnd.range(3, 12));
        this.add(px - 1.3, 0, pz - 1.3, px + 1.3, 2.4, pz + 1.3, 5, rnd.pick(SHED), false);
      }
      if (type === 'e') {
        this.add(x + 12, 0, z + 1, x + W - 12, 30, z + 18, 4, 0xe3d3ad);
        this.places.opera!.z += 8;
      }
    }
  }

  private roof(x0: number, z0: number, x1: number, z1: number, y: number, rnd: Random, kind: number): void {
    const w = x1 - x0;
    const d = z1 - z0;
    if (w < 5 || d < 5) return;
    const at = (kindP: Prop['kind'], s: number) => this.props.push({ kind: kindP, x: x0 + rnd.range(2, w - 2), y, z: z0 + rnd.range(2, d - 2), r: rnd.int(0, 3) * 1.57, s, c: rnd.int(0, 7) });
    if (kind === 0) { at('vent', 1.4); at('mast', rnd.range(6, 16)); }
    if (kind === 1) { if (rnd.chance(0.45)) at('tank', 1); at('chimney', 1); if (rnd.chance(0.5)) at('planter', 1); if (rnd.chance(0.3)) at('chimney', 1); }
    if (kind === 2) { at('vent', 1.2); if (rnd.chance(0.5)) at('tank', 1.2); }
  }

  /** A harbour crane: a mast and a jib, both good anchors. */
  private crane(x: number, z: number, rnd: Random): void {
    const h = rnd.range(48, 66);
    this.add(x - 1.6, 0, z - 1.6, x + 1.6, h, z + 1.6, 5, 0xe0982a);
    if (rnd.chance()) this.add(x - 12, h - 3, z - 1, x + 30, h - 1, z + 1, 5, 0xe0982a);
    else this.add(x - 1, h - 3, z - 12, x + 1, h - 1, z + 30, 5, 0xe0982a);
  }

  private barrage(): void {
    this.add(-60, -14, WALL.z0, WIDTH + 60, WALL.y, WALL.z1, 5, 0xa9a698);
    for (let k = 0; k <= 8; k++) {
      const x = 40 + (k * (WIDTH - 80)) / 8;
      this.add(x - 9, WALL.y, WALL.z0 + 20, x + 9, WALL.y + 26, WALL.z1 - 2, 4, 0xd8cdb6);
      this.vents.push(v3(x, 0, WALL.z0 - 12));
    }
    // The open sea on the far side stands more than thirty metres above the streets.
    this.add(-60, -14, WALL.z1, WIDTH + 60, SEA_Y, WALL.z1 + 260, 9, 0, false);
    this.places.barrage = v3(WIDTH * 0.44, WALL.y, WALL.z0 + 9);
    this.places.barrageEast = v3(WIDTH * 0.82, WALL.y, WALL.z0 + 9);
  }

  /** Portal frames that carry the aerial tramway; handy anchors over wide streets. */
  private trams(): void {
    for (const t of TRAMS) for (let s = t.from + PITCH; s < t.to; s += PITCH * 2) {
      const q = s - 34;
      for (const e of [-7.6, 7.6]) {
        if (t.axis === 'z') this.add(t.at + e - 0.35, 0, q - 0.35, t.at + e + 0.35, TRAM_Y + 2, q + 0.35, 5, 0x2f6470);
        else if (cellAt(q, t.at) !== '~') this.add(q - 0.35, 0, t.at + e - 0.35, q + 0.35, TRAM_Y + 2, t.at + e + 0.35, 5, 0x2f6470);
      }
      if (t.axis === 'z') this.add(t.at - 8, TRAM_Y + 1.2, q - 0.4, t.at + 8, TRAM_Y + 2, q + 0.4, 5, 0x2f6470);
      else this.add(q - 0.4, TRAM_Y + 1.2, t.at - 8, q + 0.4, TRAM_Y + 2, t.at + 8, 5, 0x2f6470);
    }
  }

  private streetFurniture(rnd: Random): void {
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
      const x = i * PITCH;
      const z = j * PITCH;
      for (const [dx, dz] of [[8, 30], [-8, 58], [30, 8], [58, -8]] as const) {
        const px = x + dx;
        const pz = z + dz;
        if (px < 0 || pz < 0 || px > WIDTH || pz > DEPTH) continue;
        if (px > CANAL_COL * PITCH + 9 && px < (CANAL_COL + 1) * PITCH - 9) continue;
        this.props.push({ kind: 'lamp', x: px, y: 0, z: pz, r: Math.atan2(-dx, -dz), s: 1, c: 0 });
        const c = cellAt(x + 20, z + 20);
        if ('TSKeuh'.includes(c) && rnd.chance(0.6)) this.props.push({ kind: 'tree', x: px + (Math.abs(dx) === 8 ? 0 : 9), y: 0, z: pz + (Math.abs(dz) === 8 ? 0 : 9), r: rnd.range(0, 6), s: rnd.range(0.7, 1.05), c: rnd.int(0, 3) });
      }
      if (rnd.chance(0.3) && i < COLS && j < ROWS && i !== CANAL_COL) this.vents.push(v3(x + rnd.range(20, 60), 0, z));
    }
  }

  private room(id: string, name: string, w: number, d: number, h: number, wall: number, floor: number, near: V3 | null, label: string): Room {
    const n = Object.keys(this.rooms).length;
    const x = 3000 + n * 120;
    const z = 0;
    const y = 0;
    this.add(x - w / 2 - 1, y - 1, z - d / 2 - 1, x + w / 2 + 1, y, z + d / 2 + 1, 5, floor, false);
    this.add(x - w / 2 - 1, y + h, z - d / 2 - 1, x + w / 2 + 1, y + h + 1, z + d / 2 + 1, 5, wall, false);
    this.add(x - w / 2 - 1, y, z - d / 2, x - w / 2, y + h, z + d / 2, 5, wall, false);
    this.add(x + w / 2, y, z - d / 2, x + w / 2 + 1, y + h, z + d / 2, 5, wall, false);
    this.add(x - w / 2 - 1, y, z - d / 2 - 1, x + w / 2 + 1, y + h, z - d / 2, 5, wall, false);
    this.add(x - w / 2 - 1, y, z + d / 2, x + w / 2 + 1, y + h, z + d / 2 + 1, 5, wall, false);
    const r: Room = { id, name, x, z, y, w, d, h, door: v3(x, y, z + d / 2 - 0.8), spawn: v3(x, y, z + d / 2 - 2.4) };
    this.rooms[id] = r;
    if (near) this.doors.push({ room: id, at: near, label });
    return r;
  }

  private interiors(): void {
    const street = (i: number, j: number, dx = 40, dz = 7) => v3(i * PITCH + dx, 0, j * PITCH + dz);
    this.places.loftDoor = street(2, 7);
    this.places.mapDoor = street(8, 8, 40, 8);
    this.places.noodleDoor = street(6, 7);
    this.places.shopDoor = street(7, 5);
    this.places.pumpDoor = street(11, 9, 40, 7);
    this.places.archiveDoor = street(12, 2, 40, 7);
    this.places.drayDoor = street(6, 2, 40, 7);
    this.places.cinemaDoor = street(5, 8, 40, 7);
    this.room('loft', "Idris's loft", 12, 9, 3.6, 0xd8b48a, 0x7a5236, this.places.loftDoor, 'Go home');
    this.room('maproom', "Sol's map room", 13, 10, 4.2, 0x2f6a6c, 0x8a6a48, this.places.mapDoor, 'Enter the map room');
    this.room('noodles', 'Low Tide Noodles', 11, 9, 3.4, 0xc4553b, 0x4e3a34, this.places.noodleDoor, 'Enter Low Tide Noodles');
    this.room('shop', 'Tansy & Daughters, Outfitters', 11, 9, 3.6, 0xe0c27a, 0x5d4636, this.places.shopDoor, 'Enter the outfitters');
    this.room('pumps', 'Pump Station Nine', 34, 26, 9, 0x4d5c5c, 0x3b4444, this.places.pumpDoor, 'Climb down to the pumps');
    this.room('archive', 'The Drowned Archive', 24, 18, 6, 0x5b4a3a, 0x463a30, this.places.archiveDoor, 'Open the old hatch');
    this.room('dray', 'Dray Cableworks, top floor', 18, 12, 4.6, 0x8d8570, 0x4a3f3a, this.places.drayDoor, 'Enter Dray Cableworks');
    this.room('cinema', 'The Lyra picture house', 14, 14, 6, 0x5a2230, 0x3a2a2c, this.places.cinemaDoor, 'Enter the Lyra');
    this.room('station', 'Underline station', 26, 12, 5, 0xe8e0cc, 0x51606a, null, '');
    // Solid furniture; the view dresses these rooms further.
    const box = (id: string, x: number, z: number, w: number, h: number, d: number, c: number, y = 0) => {
      const r = this.rooms[id]!;
      this.add(r.x + x - w / 2, y, r.z + z - d / 2, r.x + x + w / 2, y + h, r.z + z + d / 2, 5, c, false);
    };
    box('loft', -4.4, -2.8, 2.2, 0.55, 3, 0xe8d9bd); box('loft', 4.6, -3.4, 2.4, 0.95, 1.2, 0x3f6d6e); box('loft', 1, -0.6, 1.8, 0.75, 1, 0x9a6a42); box('loft', -5.4, 2.4, 0.8, 2.2, 2, 0x6a4630);
    box('maproom', 0, -0.6, 5, 0.9, 2.2, 0x9a7146); box('maproom', -5.8, -1, 0.9, 3, 6, 0x6a4a30); box('maproom', 5.8, -1, 0.9, 2.2, 5, 0x6a4a30);
    box('noodles', 0, -2.6, 8, 1.05, 0.8, 0x7a4a30); box('noodles', -3.4, 1, 1.2, 0.75, 1.2, 0xd8b48a); box('noodles', 3.4, 1, 1.2, 0.75, 1.2, 0xd8b48a);
    box('shop', 0, -2.4, 3.6, 1, 1, 0x7a4a30); box('shop', -4.6, 0, 0.8, 2, 5, 0x8a6240); box('shop', 4.6, 0, 0.8, 2, 5, 0x8a6240);
    for (const [px, pz] of [[-10, -6], [10, -6], [-10, 5], [10, 5]] as const) box('pumps', px, pz, 4, 5, 4, 0x2f8078);
    for (let k = -2; k <= 2; k++) box('archive', k * 4.2, -2, 1.2, 3, 9, 0x6a4a30);
    box('dray', 0, -3, 4.4, 0.85, 1.6, 0x5a3626);
    for (let k = 0; k < 4; k++) box('cinema', 0, k * 1.9 - 1.6, 9, 0.8, 0.8, 0x9b2f3e);
    this.places.pumps = v3(this.rooms.pumps!.x, 0, 0);
    this.places.archive = v3(this.rooms.archive!.x, 0, 5);
  }

  private landmarks(rnd: Random): void {
    const roofAt = (i: number, j: number) => {
      let best = v3(i * PITCH + 42, 0, j * PITCH + 42);
      this.near(best.x, best.z, 30, (b) => {
        if (b.style < 5 && b.y1 > best.y && b.x1 - b.x0 > 8 && b.z1 - b.z0 > 8 && b.x0 > i * PITCH && b.x1 < (i + 1) * PITCH && b.z0 > j * PITCH && b.z1 < (j + 1) * PITCH) best = v3((b.x0 + b.x1) / 2, b.y1, (b.z0 + b.z1) / 2);
      });
      return best;
    };
    Object.assign(this.places, {
      loftRoof: roofAt(2, 6), highRoof: roofAt(6, 1), bankRoof: roofAt(3, 3), marketRoof: roofAt(8, 7), harbourRoof: roofAt(5, 10), scholarRoof: roofAt(12, 4), greyRoof: roofAt(11, 8), nestRoof: roofAt(7, 0), drayRoof: roofAt(6, 2), eastRoof: roofAt(13, 9),
      park: v3(4 * PITCH + 42, 0, 6 * PITCH), parkGate: v3(3 * PITCH + 4, 0, 6 * PITCH + 6), bridge: v3(CANAL_COL * PITCH + 42, 0, 5 * PITCH + 5), quay: v3(8 * PITCH + 6, 0, 10 * PITCH + 6),
      terraceStreet: v3(PITCH + 7, 0, 4 * PITCH + 7), highStreet: v3(5 * PITCH + 7, 0, 2 * PITCH + 7), greyStreet: v3(12 * PITCH + 7, 0, 8 * PITCH + 7), scholarStreet: v3(12 * PITCH + 7, 0, 3 * PITCH + 7),
    });
    void rnd;
  }

  /** Every flat roof wide enough to stand on, used to place collectibles. */
  roofs(minY = 12): V3[] {
    return this.boxes.filter((b) => b.style < 5 && b.y1 > minY && b.x0 < 2000 && b.x1 - b.x0 > 7 && b.z1 - b.z0 > 7 && !this.boxes.some((o) => o !== b && o.style < 5 && o.y0 === b.y1 && o.x0 >= b.x0 && o.x1 <= b.x1 && o.z0 >= b.z0 && o.z1 <= b.z1)).map((b) => v3(b.x0 + 2.2, b.y1, b.z0 + 2.2));
  }
}

const key = (i: number, j: number) => (i + 500) * 4096 + (j + 500);

export function rayBox(o: V3, d: V3, b: Box): { t: number; n: V3 } | null {
  let t0 = -Infinity;
  let t1 = Infinity;
  let axis = 0;
  const lo = [b.x0, b.y0, b.z0];
  const hi = [b.x1, b.y1, b.z1];
  const oo = [o.x, o.y, o.z];
  const dd = [d.x, d.y, d.z];
  for (let a = 0; a < 3; a++) {
    if (Math.abs(dd[a]!) < 1e-9) {
      if (oo[a]! < lo[a]! || oo[a]! > hi[a]!) return null;
      continue;
    }
    let n = (lo[a]! - oo[a]!) / dd[a]!;
    let f = (hi[a]! - oo[a]!) / dd[a]!;
    if (n > f) [n, f] = [f, n];
    if (n > t0) { t0 = n; axis = a; }
    if (f < t1) t1 = f;
    if (t0 > t1) return null;
  }
  if (t0 < 0) return null;
  const n = v3();
  if (axis === 0) n.x = -Math.sign(d.x);
  else if (axis === 1) n.y = -Math.sign(d.y);
  else n.z = -Math.sign(d.z);
  return { t: t0, n };
}
