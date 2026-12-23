// Everything the city is painted with. Streets, buildings and parks never move, so each block is painted once
// onto its own canvas and reused; people, cars and trees are drawn fresh every frame.
import { Random } from '../../src/math/Random';
import { HAIR, SHIRT, SKIN, mix } from './art';
import type { Region } from './countries';
import { BLOCK_H, BLOCK_W, COLS, PLACES, ROAD, ROWS, WALK, blockAt, type Box, type Building, type PlaceId, type Plan } from './town';
import type { Look } from './types';

type Ctx2D = CanvasRenderingContext2D;
export const FACE = 34;
export const TILE_W = BLOCK_W + ROAD;
export const TILE_H = BLOCK_H + ROAD;

export interface Palette { road: string; walk: string; grass: string; leaf: string; walls: string[]; roofs: string[]; palm: boolean; roof: 'tile' | 'shingle' | 'flat'; paint: string }
export const PALETTES: Record<Region, Palette> = {
  temperate: { road: '#4d5862', walk: '#c9c6bd', grass: '#7fb069', leaf: '#3f7d4e', walls: ['#b5563c', '#d9c8a5', '#8f6b57', '#cfd3d1', '#a8443a', '#e4d6b8'], roofs: ['#6b4a43', '#59666f', '#7a5648', '#4c5a66', '#6f4038', '#66707a'], palm: false, roof: 'shingle', paint: '#f0efe8' },
  northern: { road: '#4a5663', walk: '#ccd2d5', grass: '#86ab86', leaf: '#2f6655', walls: ['#c94f3d', '#e8c15a', '#4d86a3', '#ece7dc', '#d98a4e', '#7ba08a'], roofs: ['#39434e', '#4a5560', '#2f3a45', '#55616c', '#434e59', '#3b4752'], palm: false, roof: 'shingle', paint: '#f0efe8' },
  mediterranean: { road: '#6a655f', walk: '#e2d6be', grass: '#a3b06a', leaf: '#5d7a45', walls: ['#f2e6cf', '#eec894', '#e5a67c', '#f7efdf', '#e8b9a0', '#f0d8a8'], roofs: ['#c8623f', '#b9553a', '#d0754c', '#bf5d3e', '#c96b48', '#ad4f36'], palm: true, roof: 'tile', paint: '#f0efe8' },
  desert: { road: '#77705f', walk: '#e6d6b2', grass: '#b9b56f', leaf: '#6d8a4a', walls: ['#e9cf9f', '#dcb885', '#f1dfb9', '#cfa977', '#e6c592', '#f4e6c8'], roofs: ['#d9bd8c', '#c9a873', '#e2caa0', '#bf9c68', '#d3b581', '#e8d4ae'], palm: true, roof: 'flat', paint: '#f7efdd' },
  tropical: { road: '#55605f', walk: '#d9ceb4', grass: '#6fb56b', leaf: '#2f8557', walls: ['#f0a35e', '#4fa9a6', '#f4d27a', '#e2788a', '#f3ead6', '#7fb8d6'], roofs: ['#8d6a55', '#a85f45', '#76808a', '#93694d', '#6d7f7a', '#b0704f'], palm: true, roof: 'flat', paint: '#f5dc7a' },
  eastasia: { road: '#48515c', walk: '#cfcfcb', grass: '#86b27c', leaf: '#3c7a56', walls: ['#e8e6df', '#b9c2c7', '#d6c4a8', '#9aa7b0', '#efe9dc', '#c98f77'], roofs: ['#4b5866', '#6b7681', '#3e4a57', '#58646f', '#7b8690', '#525f6b'], palm: false, roof: 'flat', paint: '#f0efe8' },
};

/** Sign colour, wall (if special) and a 12x12 icon for each landmark. */
const FRONT: Record<PlaceId, { sign: string; wall?: string; icon: string }> = {
  home: { sign: '#d63a20', icon: 'M6 1L11.5 6H10V11H7.300V7.500H4.700V11H2V6H.5Z' },
  work: { sign: '#2f4f73', wall: '#8fa9b8', icon: 'M1 4H4V2.500H8V4H11V10.500H1ZM5.2 3.600V4H6.800V3.600Z' },
  school: { sign: '#8a3324', wall: '#b8543c', icon: 'M6 1.500L12 4.500L6 7.500L0 4.500ZM2.5 7L6 8.800L9.5 7V9.500L6 11.200L2.5 9.500Z' },
  gym: { sign: '#1c2a33', wall: '#d8dcdc', icon: 'M0 4.500H1.500V3H3.500V5.200H8.500V3H10.500V4.500H12V7.500H10.500V9H8.500V6.800H3.500V9H1.500V7.500H0Z' },
  library: { sign: '#5b4a8a', wall: '#d9c9a8', icon: 'M.5 2.500Q3.5 1.5 5.6 3V10.500Q3.5 9 .5 10ZM11.5 2.500Q8.5 1.5 6.4 3V10.500Q8.5 9 11.5 10Z' },
  hospital: { sign: '#2a8a5c', wall: '#f1f4f3', icon: 'M2 1H4.600V4.700H7.400V1H10V11H7.400V7.200H4.600V11H2Z' },
  bank: { sign: '#7a5a1e', wall: '#e6dfcd', icon: 'M6 .8L11.5 4V5H.5V4ZM1.5 5.800H3.200V9.200H1.500ZM5.1 5.800H6.900V9.200H5.100ZM8.8 5.800H10.500V9.200H8.800ZM.5 9.800H11.500V11.200H.5Z' },
  museum: { sign: '#6b2f4a', wall: '#e2d8c6', icon: 'M1.5 1H10.500V11H1.500ZM3 2.500V9.500H9V2.500ZM3.6 9L5.6 5.500L6.8 7.300L7.5 6.300L8.6 9Z' },
  casino: { sign: '#9c1f3a', wall: '#7c2740', icon: 'M6 .8Q11.5 5 10.3 7.700Q8.8 9.6 6.8 8L7.8 11.200H4.200L5.2 8Q3.2 9.6 1.7 7.700Q.5 5 6 .8Z' },
  club: { sign: '#3a1f6b', wall: '#2c2540', icon: 'M4 1.500L11 .5V8.200A2 1.7 0 1 1 9.6 6.700V3.200L5.4 3.900V9.700A2 1.7 0 1 1 4 8.200Z' },
  cafe: { sign: '#6b4226', icon: 'M1 4H9V5H10.500Q12 7.5 9 8Q8.5 10.5 5 10.500Q1 10.5 1 6.500ZM3 .8H4V3H3ZM6 .8H7V3H6Z' },
  shop: { sign: '#c2477a', icon: 'M1.5 4H3.500Q3.5 1 6 1T8.5 4H10.500L11 11H1ZM4.6 4H7.400Q7.4 2.2 6 2.200T4.6 4Z' },
  police: { sign: '#1d3f78', wall: '#c8d3df', icon: 'M6 .8L11 2.500Q11 9 6 11.500Q1 9 1 2.500ZM6 3L5.2 5H3.200L4.8 6.300L4.2 8.300L6 7.100L7.8 8.300L7.2 6.300L8.8 5H6.800Z' },
  airport: { sign: '#1f7a8c', wall: '#dfe8ec', icon: 'M5.3 1.500Q6 0 6.7 1.500V4.500L11.5 7.500V8.800L6.7 7.300V9.700L8.2 11V11.800L6 11.200L3.8 11.800V11L5.3 9.700V7.300L.5 8.800V7.500L5.3 4.500Z' },
  dealer: { sign: '#2b6f4d', wall: '#e4e8e6', icon: 'M1 6L2.5 2.500H9.500L11 6V10H9.500V9H2.500V10H1ZM3.3 3.700L2.6 5.700H9.400L8.7 3.700Z' },
  docks: { sign: '#3b3b3b', wall: '#8a5a48', icon: 'M2 5H3.500V3.500Q3.5 1 6 1T8.5 3.500V5H10V11H2ZM5 5H7V3.500Q7 2.5 6 2.500T5 3.500Z' },
  shelter: { sign: '#b0632a', wall: '#a8c9a0', icon: 'M6 5.500Q9.5 7.5 9 9.800Q8 11.2 6 10.200Q4 11.2 3 9.800Q2.5 7.5 6 5.500ZM2.5 4A1.2 1.5 0 1 1 2.5 6.900A1.2 1.5 0 1 1 2.5 4ZM9.5 4A1.2 1.5 0 1 1 9.5 6.900A1.2 1.5 0 1 1 9.5 4ZM4.5 1.500A1.2 1.5 0 1 1 4.5 4.400A1.2 1.5 0 1 1 4.5 1.500ZM7.5 1.500A1.2 1.5 0 1 1 7.5 4.400A1.2 1.5 0 1 1 7.5 1.500Z' },
  court: { sign: '#b5532f', icon: '' },
};
export const signColour = (p: PlaceId) => FRONT[p].sign;

const tools = (g: Ctx2D) => ({
  box(x: number, y: number, w: number, h: number, c: string, q = 0) {
    g.fillStyle = c;
    if (q) {
      g.beginPath();
      g.roundRect(x, y, w, h, q);
      g.fill();
    } else g.fillRect(x, y, w, h);
  },
  dot(x: number, y: number, q: number, c: string, squash = 1) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, q, q * squash, 0, 0, Math.PI * 2);
    g.fill();
  },
  line(c: string, w: number, ...pts: number[]) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    for (let n = 0; n < pts.length; n += 2) g[n ? 'lineTo' : 'moveTo'](pts[n], pts[n + 1]);
    g.stroke();
  },
  ring(x: number, y: number, q: number, c: string, w: number, from = 0, to = Math.PI * 2) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.arc(x, y, q, from, to);
    g.stroke();
  },
});

export interface Weather { rain: boolean; snow: boolean; lit: boolean }

/** Paints one block with the road above and to the left of it, in town coordinates. */
export function paintBlock(g: Ctx2D, plan: Plan, i: number, j: number, p: Palette, w: Weather, seed: number): void {
  const { box, dot, line } = tools(g);
  const r = new Random(seed + i * 131 + j * 7919);
  const b = blockAt(i, j);
  const x0 = b.x - ROAD;
  const y0 = b.y - ROAD;
  g.lineCap = 'round';

  // ---- road
  box(x0 - 1, y0 - 1, TILE_W + 2, TILE_H + 2, p.road);
  const onRoad = () => (r.chance() ? [x0 + r.range(0, TILE_W), y0 + r.range(3, ROAD - 3)] : [x0 + r.range(3, ROAD - 3), y0 + r.range(0, TILE_H)]);
  for (let n = 0; n < 260; n++) {
    const [x, y] = onRoad();
    box(x, y, r.range(0.5, 1.4), 0.7, r.chance() ? '#ffffff14' : '#00000018');
  }
  for (let n = 0; n < 4; n++) {
    const [x, y] = onRoad();
    box(x, y, r.range(12, 26), r.range(7, 13), '#0000000f', 1.5);
    line('#00000022', 0.7, x, y, x + r.range(4, 9), y + r.range(-4, 5), x + r.range(12, 20), y + r.range(-6, 6));
  }
  for (const at of [b.x + r.range(50, 160), 0]) {
    const [x, y] = at ? [at, y0 + 17] : [x0 + 44, b.y + r.range(50, 130)];
    dot(x, y, 4.2, '#0000003a');
    dot(x, y, 3.5, mix(p.road, '#a0a4a6', 0.3));
    for (const d of [-1.6, 0, 1.6]) line('#00000040', 0.6, x - 2, y + d, x + 2, y + d);
  }
  if (w.rain) for (let n = 0; n < 5; n++) {
    const [x, y] = onRoad();
    dot(x, y, r.range(6, 13), '#a9c6d433', 0.45);
    dot(x - 2, y - 0.8, r.range(3, 5), '#ffffff2a', 0.35);
  }
  const paint = `${p.paint}b0`;
  const mid = ROAD / 2;
  for (let x = b.x + 24; x < b.x + b.w - 24; x += 18) box(x, y0 + mid - 0.8, 9, 1.6, paint);
  for (let y = b.y + 24; y < b.y + b.h - 24; y += 18) box(x0 + mid - 0.8, y, 1.6, 9, paint);
  // Zebra crossings on every arm of the junction, with a stop line behind each.
  for (let k = 0; k < 7; k++) {
    for (const x of [b.x + 3, b.x + b.w - 13]) box(x, y0 + 4.5 + k * 7.6, 10, 4.4, paint);
    for (const y of [b.y + 3, b.y + b.h - 13]) box(x0 + 4.5 + k * 7.6, y, 4.4, 10, paint);
  }
  box(b.x + 16, y0 + 3, 1.8, mid - 5, paint);
  box(b.x + b.w - 18, y0 + mid + 2, 1.8, mid - 5, paint);
  box(x0 + mid + 2, b.y + 16, mid - 5, 1.8, paint);
  box(x0 + 3, b.y + b.h - 18, mid - 5, 1.8, paint);
  // Parking bays along both kerbs.
  for (let x = b.x + 26; x <= b.x + b.w - 26; x += 40) {
    line(`${p.paint}66`, 0.8, x, b.y - 1, x, b.y - 18);
    line(`${p.paint}66`, 0.8, x, y0 + 1, x, y0 + 18);
  }
  if (i >= COLS || j >= ROWS) return;

  // ---- pavement
  box(b.x - 1, b.y - 1, b.w + 2, b.h + 2.5, mix(p.walk, '#000000', 0.36), 7);
  box(b.x, b.y, b.w, b.h, mix(p.walk, '#ffffff', 0.35), 6);
  box(b.x + 2, b.y + 2, b.w - 4, b.h - 4, p.walk, 5);
  for (let n = 0; n < 60; n++) box(b.x + 2 + r.int(0, 25) * 8, b.y + 2 + r.int(0, 20) * 8, 8, 8, r.chance() ? '#ffffff12' : '#0000000c');
  g.beginPath();
  for (let x = b.x + 10; x < b.x + b.w - 2; x += 8) g.moveTo(x, b.y + 2), g.lineTo(x, b.y + b.h - 2);
  for (let y = b.y + 10; y < b.y + b.h - 2; y += 8) g.moveTo(b.x + 2, y), g.lineTo(b.x + b.w - 2, y);
  g.strokeStyle = '#0000001c';
  g.lineWidth = 0.5;
  g.stroke();
  for (const x of [b.x + 34, b.x + b.w - 40]) for (let k = 0; k < 4; k++) box(x + k * 2, b.y + b.h + 0.4, 1.2, 2.4, '#1c232a');

  const park = plan.parks.findIndex((q) => q.x === b.x + WALK && q.y === b.y + WALK);
  if (park >= 0) {
    paintPark(g, plan.parks[park], park, p, w, r);
    return;
  }

  // ---- alley
  const inner = { x: b.x + WALK, y: b.y + WALK, w: b.w - WALK * 2, h: b.h - WALK * 2 };
  box(inner.x, inner.y, inner.w, inner.h, mix(p.walk, '#3a4048', 0.42));
  const ay = inner.y + 60;
  for (let n = 0; n < 40; n++) box(inner.x + r.range(0, inner.w - 3), ay + r.range(0, 17), r.range(1, 4), 0.7, '#0000001c');
  line('#00000030', 0.8, inner.x + 2, ay + 9, inner.x + inner.w - 2, ay + 9);
  for (const own of plan.buildings) if (own.x >= inner.x - 1 && own.x < inner.x + inner.w && own.y >= inner.y - 1 && own.y < inner.y + inner.h) paintBuilding(g, own, p, w, r);
  for (let n = 0; n < 4; n++) {
    const x = inner.x + 10 + n * 45 + r.range(0, 22);
    const kind = r.int(0, 3);
    if (kind === 0) {
      box(x, ay + 2, 9, 8, '#2f6d50', 1);
      box(x - 0.5, ay + 1, 10, 3, '#3f8a66', 1);
    } else if (kind === 1) for (const d of [0, 5]) {
      box(x + d, ay + 4 + d / 3, 6, 6, '#a9793f');
      line('#7a5226', 0.7, x + d, ay + 4 + d / 3, x + d + 6, ay + 10 + d / 3);
    } else if (kind === 2) {
      dot(x, ay + 7, 3, '#2b3138');
      dot(x + 4, ay + 8, 2.6, '#3a424b');
    } else for (const [k, c] of ['#e9e6dd', '#d9628a', '#5b8fb0', '#f2b632'].entries()) {
      if (!k) line('#ffffff90', 0.6, x - 3, ay + 1, x + 24, ay + 1);
      box(x + k * 6, ay + 1, 4, 5.5, c);
    }
  }

  // ---- things on the pavement, tucked against the walls and out of the way of doors
  const doors = plan.buildings.filter((q) => q.y + q.h > b.y + b.h - WALK - 2 && q.x >= b.x && q.x < b.x + b.w).map((q) => q.x + q.w / 2);
  const south = b.y + b.h - WALK;
  const busy = plan.buildings.filter((q) => (q.place === 'cafe' || q.place === 'docks') && q.x >= b.x && q.x < b.x + b.w && q.y >= b.y && q.y < b.y + b.h);
  for (let x = b.x + 24; x < b.x + b.w - 26; x += 22) {
    if (busy.some((q) => x + 12 > q.x && x < q.x + q.w)) continue;
    if (doors.some((d) => Math.abs(d - x - 5) < 21) || r.chance(0.3)) continue;
    const kind = r.int(0, 5);
    if (kind === 0) bench(g, x, south + 2);
    if (kind === 1 || kind === 5) {
      box(x, south + 1.5, 11, 5, '#8a6748', 1);
      for (let k = 0; k < 5; k++) dot(x + 1.6 + k * 2, south + 1 + (k % 2), 1.7, k % 2 ? p.leaf : r.pick(['#e8596a', '#f2b632', '#ffffff', '#d9628a']));
    }
    if (kind === 2) {
      box(x, south, 5, 7, '#35424c', 1);
      box(x + 0.8, south + 1, 3.4, 1.6, '#11181d');
    }
    if (kind === 3) for (const d of [0, 6]) {
      for (const e of [0, 5]) g.lineWidth = 0.8, tools(g).ring(x + d + e, south + 5, 1.8, '#1f272d', 0.8);
      line(r.pick(['#d64a33', '#2f6f91', '#5b8f6b']), 0.9, x + d, south + 5, x + d + 2, south + 2.5, x + d + 5, south + 5);
    }
    if (kind === 4) {
      box(x, south - 1, 6, 8, '#c92f24', 1.4);
      box(x + 1, south + 1, 4, 1, '#3a0f0c');
    }
  }
  for (const [x, y] of [[b.x + 11, b.y + 40], [b.x + b.w - 13, b.y + 92]]) {
    box(x - 1.6, y - 4, 3.2, 6, '#d64a33', 1);
    dot(x, y - 4.5, 1.7, '#e8674e');
    box(x - 2.6, y - 2.4, 5.2, 1.5, '#b13422');
  }
}

function bench(g: Ctx2D, x: number, y: number): void {
  const { box } = tools(g);
  box(x, y + 4, 13, 1.4, '#10202c30');
  box(x, y, 13, 1.5, '#a4703f');
  box(x, y + 2, 13, 2.2, '#bd8550');
  box(x + 1, y + 4, 1, 2, '#2b3138');
  box(x + 11, y + 4, 1, 2, '#2b3138');
}

function paintBuilding(g: Ctx2D, b: Building, p: Palette, w: Weather, r: Random): void {
  const { box, dot, line } = tools(g);
  const front = b.place && FRONT[b.place];
  const wall = (b.place && front?.wall) || p.walls[b.tone];
  const roof = p.roofs[b.tone];
  const dark = (t: number, c = wall) => mix(c, '#1a1420', t);
  const light = (t: number, c = wall) => mix(c, '#ffffff', t);
  const top = b.h - FACE;
  const wy = b.y + top;

  g.fillStyle = '#10202c40';
  g.beginPath();
  g.moveTo(b.x + b.w, b.y + 8);
  g.lineTo(b.x + b.w + 9, b.y + 18);
  g.lineTo(b.x + b.w + 9, b.y + b.h + 2);
  g.lineTo(b.x + 3, b.y + b.h + 2);
  g.lineTo(b.x, b.y + b.h);
  g.lineTo(b.x + b.w, b.y + b.h);
  g.fill();

  // ---- roof
  g.save();
  g.beginPath();
  g.rect(b.x, b.y, b.w, top + 1);
  g.clip();
  box(b.x, b.y, b.w, top + 1, roof);
  const snow = w.snow ? 0.72 : 0;
  if (p.roof === 'flat') {
    box(b.x + 3, b.y + 3, b.w - 6, top - 6, mix(light(0.12, roof), '#ffffff', snow));
    box(b.x + 3, b.y + 3, b.w - 6, 2, '#00000026');
    box(b.x + 3, b.y + 3, 2, top - 6, '#00000018');
    for (let n = 0; n < 12; n++) box(b.x + r.range(6, b.w - 12), b.y + r.range(7, top - 5), r.range(2, 7), 0.6, '#00000016');
  } else {
    const ridge = b.y + top * 0.42;
    box(b.x, b.y, b.w, ridge - b.y, dark(0.2, roof));
    if (snow) box(b.x, ridge - 1, b.w, top * 0.4, '#eef4f7e0');
    const step = p.roof === 'tile' ? 3.6 : 4.2;
    for (let y = b.y + 1, row = 0; y < b.y + top; y += step, row++) {
      if (y > ridge && snow && y < ridge + top * 0.4) continue;
      line('#0000002e', 0.6, b.x, y, b.x + b.w, y);
      for (let x = b.x + (row % 2) * 2.5; x < b.x + b.w; x += 5) {
        if (p.roof === 'tile') tools(g).ring(x + 2.5, y - 0.4, 2.4, '#ffffff24', 0.7, 0.2, Math.PI - 0.2);
        else line('#0000001f', 0.5, x, y, x, y + step);
        if (r.chance(0.07)) box(x, y, 5, step, r.chance() ? '#ffffff18' : '#00000018');
      }
    }
    box(b.x, ridge - 1.2, b.w, 2.4, light(0.3, roof));
    box(b.x, ridge + 1.2, b.w, 0.8, '#00000038');
  }
  // Rooftop clutter.
  const spots = r.shuffle(Array.from({ length: Math.max(1, Math.floor(b.w / 24)) }, (_, k) => b.x + 7 + k * 24));
  spots.slice(0, 3).forEach((x, n) => {
    const y = b.y + 5;
    const kind = p.roof === 'flat' ? (n + b.tone) % 4 : 4 + ((n + b.tone) % 3);
    if (kind === 0) {
      box(x + 1.5, y + 3, 12, 9, '#00000030');
      box(x, y, 12, 9, '#c4cacd', 1);
      dot(x + 6, y + 4.5, 3.4, '#6f7a81');
      line('#c4cacd', 0.8, x + 3.5, y + 4.5, x + 8.5, y + 4.5);
      line('#c4cacd', 0.8, x + 6, y + 2, x + 6, y + 7);
    } else if (kind === 1) {
      dot(x + 8, y + 7, 5.6, '#00000030');
      box(x + 1, y + 1, 11, 8, '#2a3d4a', 2);
      dot(x + 6.5, y + 2, 5.5, '#40596a', 0.5);
    } else if (kind === 2) for (const d of [0, 7.5]) {
      box(x + d, y, 6.8, 10, '#1f3f6b');
      line('#7fa6d0', 0.5, x + d + 3.4, y, x + d + 3.4, y + 10);
      for (const e of [3.3, 6.6]) line('#7fa6d0', 0.5, x + d, y + e, x + d + 6.8, y + e);
    } else if (kind === 3) {
      line('#4b555c', 1, x + 6, y + 10, x + 6, y + 4);
      dot(x + 6, y + 4, 4, '#e9edef', 0.8);
      dot(x + 7, y + 3.5, 2.6, '#b9c2c7', 0.8);
    } else if (kind === 4) {
      box(x + 3, y + 3, 8, 11, '#00000030');
      box(x, y, 8, 11, dark(0.1, '#a5583f'));
      box(x - 0.8, y - 0.8, 9.6, 3, '#c98a6d');
      dot(x + 2.6, y + 0.6, 1.4, '#2a1a1a');
      dot(x + 5.6, y + 0.6, 1.4, '#2a1a1a');
    } else if (kind === 5) {
      box(x, y + 9, 11, 8, '#dfe6e8');
      box(x + 1, y + 10, 9, 6, w.lit ? '#ffd884' : '#4f7f9a');
      line('#dfe6e8', 0.8, x + 5.5, y + 10, x + 5.5, y + 16);
    }
  });
  if (b.place === 'hospital') {
    dot(b.x + b.w / 2, b.y + 14, 12, '#3b7f5f');
    tools(g).ring(b.x + b.w / 2, b.y + 14, 10, '#ffffff', 1.2);
    for (const d of [-4, 2]) box(b.x + b.w / 2 + d, b.y + 9, 2, 10, '#fff');
    box(b.x + b.w / 2 - 3, b.y + 13, 6, 2, '#fff');
  }
  g.restore();

  // ---- front wall
  box(b.x, wy, b.w, FACE, wall);
  const brick = !front?.wall ? b.tone % 3 === 0 : b.place === 'school' || b.place === 'docks';
  if (brick) for (let y = wy + 4, row = 0; y < b.y + b.h; y += 2.6, row++) for (let x = b.x + (row % 2) * 2.5; x < b.x + b.w - 3; x += 5) if (r.chance(0.55)) box(x, y, 4, 1.5, r.chance() ? '#0000001a' : '#ffffff1c');
  box(b.x, wy, b.w, 2.6, light(0.35));
  box(b.x, wy + 2.6, b.w, 1.4, '#00000030');
  if (w.snow) box(b.x, wy - 1, b.w, 2.4, '#f4f8fa');
  box(b.x, wy + 15.4, b.w, 1.2, dark(0.18));
  box(b.x, b.y + b.h - 2.4, b.w, 2.4, dark(0.32));
  box(b.x + b.w - 1.5, wy, 1.5, FACE, '#0000001e');

  const pane = () => (w.lit && r.chance(0.75) ? r.pick(['#ffd884', '#ffc766', '#ffe7ab']) : r.pick(['#35566b', '#2f4d61', '#3d6379']));
  const window = (x: number, y: number, ww: number, h: number, trim: string) => {
    box(x - 0.9, y - 0.9, ww + 1.8, h + 1.8, trim);
    box(x, y, ww, h, pane());
    g.fillStyle = '#ffffff38';
    g.beginPath();
    g.moveTo(x, y + h * 0.7);
    g.lineTo(x + ww * 0.7, y);
    g.lineTo(x + ww * 0.3, y);
    g.lineTo(x, y + h * 0.35);
    g.fill();
    line(trim, 0.6, x + ww / 2, y, x + ww / 2, y + h);
    box(x - 1.5, y + h + 0.6, ww + 3, 1.2, light(0.3));
    box(x - 1.5, y + h + 1.8, ww + 3, 0.6, '#0000002a');
  };
  const trim = b.tone % 2 || dark(0) === '#ffffff' ? '#f4f1ea' : light(0.6);
  const cx = b.x + b.w / 2;
  const n = Math.max(1, Math.floor((b.w - 6) / 13));
  const gap = b.w / n;

  if (b.place === 'work') {
    for (let x = b.x + 3; x < b.x + b.w - 6; x += 7) for (const y of [wy + 5, wy + 11, wy + 18, wy + 24.5]) box(x, y, 6, 5, w.lit && r.chance(0.6) ? '#ffe1a0' : r.pick(['#5b8ba6', '#6d9cb5', '#4b7a96', '#86b3c8']));
  } else if (b.place === 'bank' || b.place === 'museum') {
    for (let x = b.x + 6; x < b.x + b.w - 4; x += 13.6) if (Math.abs(x + 2 - cx) > 12) {
      box(x + 5, wy + 8, 5.5, 20, dark(0.5));
      box(x, wy + 5, 4.5, 25, '#fbf7ec');
      box(x + 3, wy + 5, 1.5, 25, '#cfc6b2');
      box(x - 1, wy + 4, 6.5, 1.8, '#fbf7ec');
      box(x - 1, wy + 29, 6.5, 2, '#e4dcc9');
    }
    if (b.place === 'museum') for (const x of [b.x + 25, b.x + b.w - 32]) {
      box(x, wy + 5, 6, 19, '#b0304a');
      dot(x + 3, wy + 12, 1.9, '#f4d27a');
    }
  } else {
    for (let k = 0; k < n; k++) {
      const x = b.x + gap * (k + 0.5) - 3.2;
      if (front && Math.abs(x + 3.2 - cx) < 28) continue;
      window(x, wy + 5.6, 6.4, 6.6, trim);
      const extra = (k * 3 + b.tone) % 5;
      if (p.roof === 'tile' && b.tone !== 2) for (const sx of [x - 3.6, x + 7.4]) box(sx, wy + 5, 2.6, 8, '#4d7a63');
      else if (extra === 0 && !front) {
        box(x - 1, wy + 13, 8.4, 2, '#7a4b32');
        for (let e = 0; e < 4; e++) dot(x + e * 2.2, wy + 12.8, 1.2, e % 2 ? '#e8596a' : p.leaf);
      } else if (extra === 1 && p.roof === 'flat' && !front) {
        box(x - 0.5, wy + 12.6, 7, 4, '#dfe3e4', 0.6);
        dot(x + 2.5, wy + 14.6, 1.4, '#7c878d');
      }
    }
    // The ground floor: a shopfront or somebody's home.
    const shop = b.place === 'shop' || b.place === 'cafe' || b.place === 'dealer' || b.place === 'gym' || (!b.place && b.tone % 2 === 1);
    const cloth = b.place === 'cafe' ? '#3f7d5a' : b.place === 'shop' ? '#c2477a' : r.pick(['#c94f3d', '#2f6f91', '#3f7d5a', '#d99a2b', '#6b4f8f']);
    for (const [from, to] of [[b.x + 4, cx - 10], [cx + 10, b.x + b.w - 4]]) {
      const ww = to - from;
      if (shop) {
        box(from - 1, wy + 18, ww + 2, 13, dark(0.45));
        box(from, wy + 19, ww, 11, w.lit ? '#ffe0a0' : '#7fa9bb');
        for (let x = from + 2; x < to - 4; x += 5.5) {
          if (b.place === 'dealer') continue;
          const c = r.pick(['#d64a33', '#f2b632', '#f6f1e4', '#5b8f6b', '#d9628a', '#2f6f91']);
          if (r.chance()) box(x, wy + 25, 3.4, 5, c);
          else dot(x + 1.7, wy + 28, 1.9, c);
        }
        if (b.place === 'dealer') {
          box(from + 5, wy + 25, ww - 10, 4, cloth, 1.5);
          box(from + 10, wy + 22.5, ww - 20, 4, cloth, 1.5);
          for (const x of [from + 10, to - 10]) dot(x, wy + 29.2, 1.6, '#1a2026');
        }
        g.fillStyle = '#ffffff30';
        g.beginPath();
        g.moveTo(from + ww * 0.2, wy + 30);
        g.lineTo(from + ww * 0.5, wy + 19);
        g.lineTo(from + ww * 0.7, wy + 19);
        g.lineTo(from + ww * 0.4, wy + 30);
        g.fill();
        if (b.place !== 'gym' && b.place !== 'dealer') {
          box(from - 2, wy + 22, ww + 4, 1.6, '#00000030');
          for (let x = from - 2, k = 0; x < to + 1.9; x += 4, k++) {
            const c = k % 2 ? '#f8f4ea' : cloth;
            const cw = Math.min(4, to + 2 - x);
            box(x, wy + 16, cw, 6, c);
            dot(x + cw / 2, wy + 22, cw / 2, c);
          }
        }
      } else if (b.place === 'docks') {
        box(from + 2, wy + 18, ww - 4, 14, '#5c656b');
        for (let y = wy + 20; y < wy + 32; y += 2) line('#3f474c', 0.7, from + 2, y, to - 2, y);
      } else if (b.place === 'club') {
        line('#ff5fc4', 1.2, from + 3, wy + 28, from + ww / 2, wy + 19, to - 3, wy + 28);
        line('#58d8ff', 1.2, from + 6, wy + 30, from + ww / 2, wy + 22, to - 6, wy + 30);
      } else if (b.place === 'casino') {
        for (const [x, c] of [[from + 4, '#f4d27a'], [from + ww / 2 - 3, '#f6f1e4'], [to - 10, '#f4d27a']] as const) {
          box(x, wy + 19, 7, 9.5, c, 1);
          dot(x + 3.5, wy + 23.7, 1.8, '#b0203c');
        }
      } else for (let x = from + 4; x < to - 7; x += 13) window(x, wy + 19, 7, 7.5, trim);
    }
  }

  // ---- door
  if (front) {
    box(cx - 11, wy + 14, 22, 20, dark(0.35));
    box(cx - 9.5, wy + 15.5, 19, 18.5, '#1c2a33');
    const glass = w.lit ? '#ffe0a0' : '#e8c15a';
    for (const x of [cx - 8, cx + 0.6]) {
      box(x, wy + 17, 7.4, 17, mix(glass, front.sign, 0.12));
      box(x + 1, wy + 18, 2, 14, '#ffffff50');
    }
    for (const x of [cx - 1.9, cx + 1.1]) box(x, wy + 24.5, 0.8, 4, '#3a2a18');
    box(cx - 12, b.y + b.h - 1.5, 24, 2.5, light(0.3));
    for (const s of [-1, 1]) {
      dot(cx + s * 14.5, wy + 19, 1.6, w.lit || b.place === 'police' ? (b.place === 'police' ? '#5aa0ff' : '#fff0b8') : '#e9e6dd');
      if (b.place !== 'club' && b.place !== 'docks') {
        box(cx + s * 14.5 - 2, b.y + b.h - 4, 4, 4, '#9a5a3c', 0.6);
        dot(cx + s * 14.5, b.y + b.h - 6, 3, p.leaf);
        dot(cx + s * 14.5 - 1, b.y + b.h - 7, 1.5, light(0.25, p.leaf));
      }
    }
    if (b.place === 'school') {
      dot(cx, wy - 15, 6, '#f6f1e4');
      tools(g).ring(cx, wy - 15, 6, '#5a2a22', 1);
      line('#3a2030', 1, cx, wy - 18.5, cx, wy - 15, cx + 2.6, wy - 13.5);
    }
    // The name board stands on the edge of the roof.
    const label = PLACES[b.place!];
    g.font = '800 9.5px Figtree, sans-serif';
    const tw = g.measureText(label).width + (front.icon ? 25 : 14);
    box(cx - tw / 2 + 1, wy - 5, tw, 15, '#00000045', 2.5);
    box(cx - tw / 2, wy - 7, tw, 15, light(0.55, front.sign), 2.5);
    box(cx - tw / 2 + 1, wy - 6, tw - 2, 13, front.sign, 2);
    g.save();
    g.translate(cx - tw / 2 + 5, wy - 4.7);
    g.scale(0.88, 0.88);
    g.fillStyle = '#fff';
    g.fill(new Path2D(front.icon), 'evenodd');
    g.restore();
    g.fillStyle = '#fff';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(label, cx - tw / 2 + 19, wy + 1);
    if (b.place === 'cafe') for (const x of [b.x + 14, b.x + b.w - 22]) {
      dot(x + 4, b.y + b.h + 5, 6, '#10202c30', 0.5);
      for (const s of [-1, 1]) box(x + 4 + s * 7 - 1.5, b.y + b.h + 1, 3, 4, '#7a4b32', 0.6);
      line('#4b3a30', 1, x + 4, b.y + b.h + 5, x + 4, b.y + b.h - 4);
      for (let k = 0; k < 8; k++) {
        g.fillStyle = k % 2 ? '#f8f4ea' : '#3f7d5a';
        g.beginPath();
        g.moveTo(x + 4, b.y + b.h - 7);
        g.ellipse(x + 4, b.y + b.h - 4, 9, 5, 0, (k * Math.PI) / 4, ((k + 1) * Math.PI) / 4);
        g.fill();
      }
      dot(x + 4, b.y + b.h - 7, 0.9, '#2b2f3a');
    }
    if (b.place === 'docks') for (const [x, y] of [[b.x + 6, 1], [b.x + 14, 2], [b.x + 9, -4]]) {
      box(x, b.y + b.h + y - 3, 8, 7, '#b98a4e');
      line('#7a5226', 0.8, x + 0.5, b.y + b.h + y - 2.5, x + 7.5, b.y + b.h + y + 3.5);
      line('#7a5226', 0.8, x, b.y + b.h + y - 3, x + 8, b.y + b.h + y - 3);
    }
    return;
  }
  const paint = r.pick(['#7a3328', '#2f5a6b', '#3f6b4d', '#5a4030', '#35424c']);
  box(cx - 5.5, wy + 18, 11, 16, trim);
  box(cx - 4.3, wy + 19.2, 8.6, 14.8, paint);
  for (const y of [wy + 21, wy + 27]) for (const x of [cx - 3.2, cx + 0.6]) box(x, y, 2.6, 4, light(0.18, paint));
  dot(cx + 3, wy + 27, 0.8, '#f2d27a');
  box(cx - 7, b.y + b.h - 1.4, 14, 2.4, light(0.25));
}

function paintPark(g: Ctx2D, q: Box, kind: number, p: Palette, w: Weather, r: Random): void {
  const { box, dot, line, ring } = tools(g);
  const grass = w.snow ? mix(p.grass, '#f2f7f9', 0.7) : p.grass;
  box(q.x - 1.5, q.y - 1.5, q.w + 3, q.h + 3, mix(p.leaf, '#1a2a20', 0.25), 4);
  box(q.x, q.y, q.w, q.h, grass, 3);
  for (let x = q.x, k = 0; x < q.x + q.w - 1; x += 15, k++) if (k % 2) box(x, q.y, Math.min(15, q.x + q.w - x), q.h, '#ffffff10');
  for (let n = 0; n < 150; n++) {
    const x = q.x + r.range(3, q.w - 3);
    const y = q.y + r.range(4, q.h - 3);
    line(r.chance() ? '#ffffff38' : '#1a3a2033', 0.6, x, y, x + r.range(-1, 1), y - 2.2);
  }
  const cx = q.x + q.w / 2;
  const cy = q.y + q.h / 2;
  const path = w.snow ? '#dfe3e2' : '#dcc9a0';
  const flowers = (x: number, y: number, fw: number) => {
    box(x, y, fw, 7, '#6b4a33', 2.5);
    for (let k = 0; k < fw / 2.2; k++) dot(x + 2 + k * 2.1, y + 2 + (k % 3) * 1.5, 1.5, ['#e8596a', '#f2b632', '#ffffff', p.leaf, '#b37fd0'][(k * 3) % 5]);
  };
  if (kind === 0) {
    box(cx - 60, cy - 42, 120, 84, path, 3);
    box(cx - 52, cy - 34, 104, 68, '#b5532f');
    box(cx - 48, cy - 11, 22, 22, '#8f3d24');
    box(cx + 26, cy - 11, 22, 22, '#8f3d24');
    for (let n = 0; n < 50; n++) box(cx + r.range(-51, 49), cy + r.range(-33, 32), r.range(1, 3), 0.5, '#ffffff1a');
    g.strokeStyle = '#ffe3c2';
    g.lineWidth = 1.3;
    g.strokeRect(cx - 48, cy - 30, 96, 60);
    line('#ffe3c2', 1.3, cx, cy - 30, cx, cy + 30);
    ring(cx, cy, 10, '#ffe3c2', 1.3);
    for (const s of [-1, 1]) {
      g.strokeRect(s < 0 ? cx - 48 : cx + 26, cy - 11, 22, 22);
      ring(cx + s * 26, cy, 8, '#ffe3c2', 1.3, s < 0 ? -Math.PI / 2 : Math.PI / 2, s < 0 ? Math.PI / 2 : Math.PI * 1.5);
      ring(cx + s * 44, cy, 27, '#ffe3c2', 1.3, s < 0 ? -1.25 : Math.PI - 1.25, s < 0 ? 1.25 : Math.PI + 1.25);
      box(cx + s * 47 - 1.5, cy - 8, 3, 16, '#f6f1e4');
      ring(cx + s * 42, cy, 3.2, '#ff5a36', 1.4);
      line('#ffffffa0', 0.5, cx + s * 42 - 2, cy - 2, cx + s * 42 + 2, cy + 2);
      line('#ffffffa0', 0.5, cx + s * 42 - 2, cy + 2, cx + s * 42 + 2, cy - 2);
    }
    for (const x of [cx - 40, cx - 6, cx + 27]) bench(g, x, cy - 42);
    return;
  }
  box(q.x, cy - 6, q.w, 12, path);
  box(cx - 6, q.y, 12, q.h, path);
  for (let n = 0; n < 50; n++) dot(r.chance() ? q.x + r.range(1, q.w - 1) : cx + r.range(-5, 5), cy + r.range(-5, 5), 0.6, '#00000022');
  if (kind === 1) {
    box(cx - 46, cy - 32, 92, 64, path, 26);
    box(cx - 41, cy - 27, 82, 54, '#8a8f8a', 21);
    box(cx - 39, cy - 25, 78, 50, w.snow ? '#a9cdd9' : '#4c9ab5', 19);
    box(cx - 39, cy - 25, 78, 7, '#00000022', 6);
    for (const [x, y] of [[-24, 12], [-18, 16], [22, -10], [28, -6], [16, 15]]) {
      dot(cx + x, cy + y, 3.6, '#4f8f55', 0.7);
      if (x % 3) dot(cx + x + 0.8, cy + y - 0.6, 1.3, '#f6c6d8');
    }
  } else if (kind === 2) {
    dot(cx, cy, 37, path);
    ring(cx, cy, 34, mix(path, '#6b5a40', 0.3), 0.8);
    dot(cx, cy + 2, 20, '#00000028');
    dot(cx, cy, 20, '#d9d6cc');
    dot(cx, cy, 17, '#5fb0c9');
    dot(cx, cy, 6, '#d9d6cc');
    dot(cx, cy, 4, '#8fd0e2');
    for (const [x, y] of [[-60, -40], [28, -40], [-60, 32], [28, 32]]) flowers(cx + x, cy + y, 32);
  } else {
    box(cx - 44, cy - 34, 88, 68, '#e6c98a', 8);
    for (let n = 0; n < 60; n++) dot(cx + r.range(-42, 42), cy + r.range(-32, 32), 0.6, '#b9975a55');
    // Slide, swings, roundabout and a sandpit.
    box(cx - 36, cy - 26, 7, 24, '#e5482d', 2);
    box(cx - 34.5, cy - 24, 4, 26, '#ff8a6a', 2);
    for (let k = 0; k < 4; k++) line('#4b555c', 1, cx - 36, cy - 31 + k * 2, cx - 29, cy - 31 + k * 2);
    line('#2f6f91', 2, cx + 4, cy - 26, cx + 38, cy - 26);
    for (const x of [cx + 12, cx + 29]) {
      line('#4b555c', 0.7, x - 2.5, cy - 26, x - 2.5, cy - 14);
      line('#4b555c', 0.7, x + 2.5, cy - 26, x + 2.5, cy - 14);
      box(x - 3.5, cy - 15, 7, 2.5, '#1c2a33');
    }
    for (let k = 0; k < 6; k++) {
      g.fillStyle = k % 2 ? '#f2b632' : '#1f7a8c';
      g.beginPath();
      g.moveTo(cx + 22, cy + 15);
      g.arc(cx + 22, cy + 15, 12, (k * Math.PI) / 3, ((k + 1) * Math.PI) / 3);
      g.fill();
    }
    dot(cx + 22, cy + 15, 2.5, '#f6f1e4');
    box(cx - 36, cy + 10, 30, 18, '#a4703f', 2);
    box(cx - 34, cy + 12, 26, 14, '#f4e1b0', 1);
    dot(cx - 26, cy + 19, 3, '#d9bd7c');
    box(cx - 16, cy + 16, 3.5, 4, '#e5482d');
  }
  flowers(q.x + 5, q.y + 5, 26);
  flowers(q.x + q.w - 31, q.y + q.h - 12, 26);
  for (const [x, y] of [[q.x + 12, cy - 13], [q.x + q.w - 26, cy - 13], [cx + 9, q.y + 4], [cx - 22, q.y + q.h - 10]]) bench(g, x, y);
}

// ---- drawn every frame ------------------------------------------------------------------------------------------

export function drawTree(g: Ctx2D, x: number, y: number, q: number, p: Palette, snow: boolean, time: number): void {
  const { dot, line } = tools(g);
  const sway = Math.sin(time * 1.1 + x) * 0.8;
  dot(x + 5, y + 6, q, '#10202c38', 0.8);
  const leaf = snow ? mix(p.leaf, '#eef4f7', 0.35) : p.leaf;
  if (p.palm) {
    line('#7a583c', 3.5, x, y + 4, x + sway * 0.5, y - 9);
    for (const t of [0, 4, 8]) line('#5f4430', 0.8, x - 1.5, y + 2 - t, x + 1.5, y + 1.5 - t);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + q;
      const tx = x + sway + Math.cos(a) * q * 1.3;
      const ty = y - 10 + Math.sin(a) * q * 0.95 + 3;
      g.strokeStyle = k % 2 ? leaf : mix(leaf, '#d8f0a0', 0.24);
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(x + sway * 0.5, y - 10);
      g.quadraticCurveTo(x + Math.cos(a) * q * 0.7, y - 14 + Math.sin(a) * q * 0.5, tx, ty);
      g.stroke();
      g.strokeStyle = '#0f2a1a40';
      g.lineWidth = 0.6;
      g.stroke();
    }
    dot(x - 1.5, y - 8, 1.7, '#7a4b2a');
    dot(x + 1.8, y - 8, 1.7, '#8d5a34');
    return;
  }
  line('#5a4032', 3.6, x, y + 6, x, y - 4);
  const blobs = [[0, 0, 1], [-0.45, 0.2, 0.62], [0.48, 0.18, 0.6], [-0.22, -0.42, 0.62], [0.3, -0.36, 0.58]];
  for (const [dx, dy, k] of blobs) dot(x + dx * q + sway * 0.4, y - 6 + dy * q + 1.8, q * k * 0.86, mix(leaf, '#10261c', 0.32));
  for (const [dx, dy, k] of blobs) dot(x + dx * q + sway * 0.6, y - 7 + dy * q, q * k * 0.82, leaf);
  for (const [dx, dy, k] of blobs) dot(x + dx * q + sway - q * 0.16, y - 9 + dy * q, q * k * 0.44, mix(leaf, snow ? '#ffffff' : '#d8f0a0', snow ? 0.75 : 0.26));
  for (let k = 0; k < 7; k++) dot(x + sway + Math.cos(k * 2.4 + q) * q * 0.66, y - 7 + Math.sin(k * 2.4 + q) * q * 0.6, 0.9, k % 2 ? '#ffffff30' : '#10261c40');
}

export function drawLamp(g: Ctx2D, x: number, y: number, lit: boolean): void {
  const { box, dot, line } = tools(g);
  dot(x + 2, y + 0.5, 3, '#10202c40', 0.5);
  box(x - 1.6, y - 2, 3.2, 2.5, '#1d272e');
  line('#2c3941', 1.3, x, y, x, y - 26);
  line('#4b5c66', 0.4, x - 0.4, y - 1, x - 0.4, y - 25);
  box(x - 2.6, y - 31, 5.2, 5.5, lit ? '#ffe7a6' : '#dfe9ec', 1);
  box(x - 3.2, y - 32.2, 6.4, 1.6, '#1d272e', 0.6);
}

export interface Person { look: Look; age: number; face: number; stride: number; down?: boolean; cop?: boolean; scale?: number; seed?: number }

export function drawPerson(g: Ctx2D, x: number, y: number, o: Person): void {
  const { box, dot, line, ring } = tools(g);
  const { look, age, cop, down } = o;
  const seed = o.seed ?? 0;
  const k = o.scale ?? 1;
  g.save();
  g.lineCap = 'round';
  g.translate(x, y);
  if (down) g.rotate(-Math.PI / 2);
  g.scale(k * (o.face < 0 ? -1 : 1), k);
  if (!down) dot(1.5, 5.5, 7, '#10202c42', 0.42);
  const step = Math.sin(o.stride / 5);
  const swing = step * 3;
  const bob = -Math.abs(step) * 0.7;
  const skin = SKIN[look.skin];
  const shade = mix(skin, '#5a1f3a', 0.22);
  const hair = age > 48 ? mix(HAIR[look.hair], '#e9e6e2', Math.min(1, (age - 48) / 18)) : HAIR[look.hair];
  const hairDark = mix(hair, '#1a1020', 0.3);
  const shirt = cop ? '#1d3f78' : SHIRT[look.shirt];
  const shirtDark = mix(shirt, '#1a1030', 0.28);
  const trousers = cop ? '#14294f' : ['#26323c', '#3b5578', '#5a4a3c', '#6f7478', '#2f2a44'][seed % 5];
  const dress = !cop && (look.style === 1 || look.style === 4) && seed % 3 === 0;
  // Legs, the far one darker, then shoes.
  const leg = (lx: number, s: number, c: string) => {
    line(dress ? skin : c, 2.8, lx, -1, lx + s, 4.2);
    box(lx + s - 1.6, 3.9, 4.2, 1.9, cop ? '#0c1322' : ['#1a1a1f', '#e9e6dd', '#6b3a24'][seed % 3], 0.9);
  };
  leg(-1.7, -swing, mix(trousers, '#000000', 0.25));
  leg(1.7, swing, trousers);
  g.translate(0, bob);
  line(shirtDark, 2.5, -3.7, -5.5, -4.2 + swing * 0.7, -1);
  dot(-4.2 + swing * 0.7, -0.4, 1.3, shade);
  if (look.style === 1 && !cop) box(-6.3, -15, 11, 13.5, hairDark, 4);
  if (look.style === 2 && !cop) box(-6.5, -15, 11.5, 9.5, hairDark, 4);
  g.fillStyle = shirt;
  g.beginPath();
  if (dress) {
    g.moveTo(-3.8, -8);
    g.lineTo(3.8, -8);
    g.lineTo(6, 2.5);
    g.lineTo(-6, 2.5);
  } else g.roundRect(-4.8, -8.2, 9.6, 9.7, 3);
  g.fill();
  box(1.9, -7.5, dress ? 2.2 : 2.9, 8.5, '#10102030', 1);
  if (cop) {
    box(-4.8, -0.3, 9.6, 1.5, '#0c1322');
    box(-0.7, -0.4, 1.8, 1.7, '#e8c15a');
    dot(2, -5.2, 1.1, '#e8c15a');
    box(-4.8, -4.5, 9.6, 0.8, '#cfe0f7');
  } else if (seed % 4 === 1) {
    box(-1, -8, 2.4, 9, '#f4f1ea');
    line(shirtDark, 0.6, -1, -8, -1, 1);
    line(shirtDark, 0.6, 1.4, -8, 1.4, 1);
  } else if (seed % 4 === 2) for (const ly of [-5.7, -3.2, -0.7]) box(-4.7, ly, 9.4, 1, '#ffffff66');
  else if (seed % 4 === 3) box(-4.8, 0, 9.6, 1.2, '#2a1d16');
  if (!cop && !dress && seed % 5 === 0) {
    line('#5a3a24', 1, -3.5, -7.5, 3.5, -1.5);
    box(1.8, -2.5, 4, 4, '#7a4f30', 1);
  }
  line(shirt, 2.7, 3.4, -5.8, 4.3 - swing * 0.7, -2.5);
  line(skin, 2, 4.3 - swing * 0.7, -2.5, 4.9 - swing * 0.9, -0.6);
  // Head.
  box(-1.4, -9.5, 2.8, 2.5, shade);
  if (look.style === 3 && !cop) for (const [hx, hy, q] of [[-4, -15, 4], [0, -18, 4.5], [4, -15.5, 4], [-5.5, -11.5, 3.2], [-1.5, -14, 5.5]]) dot(hx, hy, q, hair);
  if (look.style === 4 && !cop) {
    dot(-2.5, -20, 3.2, hairDark);
    dot(-3, -20.6, 2, hair);
  }
  dot(0, -13, 5.7, skin);
  g.fillStyle = `${shade}90`;
  g.beginPath();
  g.arc(0, -13, 5.7, 0.5, Math.PI * 0.9);
  g.fill();
  dot(-3.8, -12.4, 1.4, shade);
  if (cop) {
    g.fillStyle = '#14294f';
    g.beginPath();
    g.arc(-0.3, -14.7, 6, Math.PI, 0);
    g.fill();
    box(-6.4, -15.4, 12.8, 1.7, '#0a1730');
    box(3, -14.5, 5.8, 1.4, '#0a1222', 0.6);
    dot(2, -17.2, 1.2, '#e8c15a');
  } else {
    g.fillStyle = hair;
    g.beginPath();
    if (look.style === 5 && age > 45) {
      g.ellipse(-4.3, -13.5, 1.8, 3, 0, 0, Math.PI * 2);
    } else {
      g.arc(-0.4, -14.2, 6, Math.PI * 0.86, Math.PI * 1.96);
      g.quadraticCurveTo(2.5, -14.5, 0.5, -15.8);
      g.quadraticCurveTo(-2.5, -14.5, -3.6, -11.5);
    }
    g.fill();
    ring(-0.6, -14.2, 4.3, mix(hair, '#ffffff', 0.28), 0.8, Math.PI * 1.15, Math.PI * 1.5);
    if (seed % 7 === 3) {
      const cap = SHIRT[(look.shirt + 2) % 6];
      g.fillStyle = cap;
      g.beginPath();
      g.arc(-0.3, -14.8, 6.2, Math.PI, 0);
      g.fill();
      box(3, -15.6, 6, 1.6, mix(cap, '#000000', 0.25), 0.8);
    }
  }
  dot(2.7, -12.8, 1.5, '#ffffff');
  dot(3.1, -12.7, 0.95, '#20151c');
  if (!cop) line(hairDark, 0.7, 1.6, -15, 3.9, -15.1);
  line(shade, 0.8, 5, -12.5, 5.7, -11.4, 4.9, -11.2);
  line('#8a2f3a', 0.7, 2, -9.8, 4, -9.9);
  if (age > 60) {
    ring(2.9, -12.7, 2, '#2a1a22', 0.6);
    line('#2a1a22', 0.6, 0.9, -12.9, -3, -13.4);
  } else if (!cop && look.style === 5 && seed % 2) {
    g.fillStyle = `${hairDark}c0`;
    g.beginPath();
    g.arc(0.6, -11.8, 4.9, 0.3, Math.PI * 0.75);
    g.fill();
  }
  g.restore();
}

export function drawDog(g: Ctx2D, x: number, y: number, face: number, stride: number, hue: number): void {
  const { box, dot, line } = tools(g);
  const fur = ['#c98a4b', '#4b4048', '#e6dccb', '#8c5a3a'][hue % 4];
  g.save();
  g.translate(x, y);
  g.scale(face < 0 ? -1 : 1, 1);
  dot(0.5, 4.5, 5.5, '#10202c38', 0.35);
  const s = Math.sin(stride / 3) * 1.5;
  for (const [lx, d] of [[-3, s], [-1.8, -s], [2.2, -s], [3.2, s]]) line(mix(fur, '#1a1020', 0.2), 1.2, lx, 1, lx + d, 4);
  line(fur, 1.4, -4, -1, -6.5, -3.5 + s * 0.4);
  box(-4.5, -2.5, 9, 4.5, fur, 2);
  dot(5, -3.5, 2.7, fur);
  box(5.5, -3.7, 3.5, 2, mix(fur, '#ffffff', 0.35), 1);
  dot(8.8, -3.3, 0.7, '#20151c');
  dot(5.9, -4.3, 0.6, '#20151c');
  line(mix(fur, '#1a1020', 0.4), 1.8, 3.8, -5, 3.3, -2.6);
  line('#d63a20', 1.1, 3.6, -1.8, 3.9, -0.5);
  g.restore();
}

export type Livery = 'plain' | 'police' | 'taxi' | 'van' | 'hatch';
export function drawCar(g: Ctx2D, x: number, y: number, angle: number, colour: string, livery: Livery, time: number, own: boolean, lights: boolean): void {
  const { box, line } = tools(g);
  const dark = mix(colour, '#0c1016', 0.34);
  const pale = mix(colour, '#ffffff', 0.32);
  g.save();
  g.translate(x, y);
  // The light comes from one side whichever way the car points.
  const sx = Math.cos(angle) * 3 + Math.sin(angle) * 3;
  const sy = -Math.sin(angle) * 3 + Math.cos(angle) * 3;
  g.rotate(angle);
  box(-17 + sx, -8.5 + sy, 34, 17, '#10202c3c', 5);
  if (lights) {
    const beam = g.createLinearGradient(16, 0, 62, 0);
    beam.addColorStop(0, '#fff0b070');
    beam.addColorStop(1, '#fff0b000');
    g.fillStyle = beam;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(16, s * 5);
      g.lineTo(62, s * 5 - 11);
      g.lineTo(62, s * 5 + 11);
      g.fill();
    }
  }
  for (const wx of [-13, 7]) for (const wy of [-9.6, 7.2]) {
    box(wx, wy, 6.5, 2.6, '#12161a', 1);
    box(wx + 1.5, wy + 0.7, 3.5, 1.2, '#7d868c');
  }
  const long = livery === 'hatch' ? 15 : 17;
  box(-long, -8.5, long + 17, 17, dark, 5);
  box(-long + 0.7, -7.8, long + 15.6, 15.2, colour, 4.5);
  box(-long + 2, -7.2, long + 12, 2, pale, 1);
  line(dark, 0.6, 11, -6.5, 15, -5);
  line(dark, 0.6, 11, 6.5, 15, 5);
  if (livery === 'van') {
    box(-16, -7, 22, 14, mix(colour, '#ffffff', 0.18), 2);
    for (const rx of [-12, -7, -2]) line(dark, 0.6, rx, -6.5, rx, 6.5);
    box(7, -6.5, 4.5, 13, '#1d2c36', 1.5);
  } else {
    box(-10, -6.8, 18, 13.6, '#1d2c36', 3);
    box(-6.5, -6, 10, 12, livery === 'police' ? '#f4f6f7' : mix(colour, '#ffffff', 0.12), 2);
    box(-6, -5.5, 9, 2, '#ffffff40', 1);
    g.fillStyle = '#ffffff40';
    g.beginPath();
    g.moveTo(4.5, -5.5);
    g.lineTo(7, -5);
    g.lineTo(5.5, 1);
    g.lineTo(4, 1);
    g.fill();
    line(dark, 0.6, -1.5, -8, -1.5, -6.5);
    line(dark, 0.6, -1.5, 6.5, -1.5, 8);
  }
  for (const s of [-1, 1]) {
    box(6, s * 9 - 1, 2.2, 2, dark, 0.8);
    box(14.2, s * 5.3 - 1.7, 2.6, 3.4, '#fff3c0', 1);
    box(-long, s * 5.3 - 1.7, 1.8, 3.4, '#d8281c', 0.8);
  }
  box(16, -2.2, 1, 4.4, '#f4f4ee');
  if (livery === 'taxi') {
    box(-3, -3.5, 3.5, 7, '#1c2024', 1);
    box(-2.3, -2.5, 2, 5, '#fff3c0');
    for (let k = 0; k < 8; k++) for (const wy of [-7.7, 6.7]) if (k % 2) box(-12 + k * 2.6, wy, 2.6, 1.1, '#1c2024');
  }
  if (livery === 'police') {
    box(-16, -8, 32, 1.7, '#1d4fa8');
    box(-16, 6.3, 32, 1.7, '#1d4fa8');
    const flash = Math.floor(time * 7) % 2;
    box(-3, -5, 3.4, 5, flash ? '#ff4433' : '#5a1f1a', 1);
    box(-3, 0, 3.4, 5, flash ? '#1c2f66' : '#4d8dff', 1);
    const glow = g.createRadialGradient(-1.3, 0, 2, -1.3, 0, 26);
    glow.addColorStop(0, flash ? '#ff443360' : '#4d8dff60');
    glow.addColorStop(1, flash ? '#ff443300' : '#4d8dff00');
    g.fillStyle = glow;
    g.fillRect(-28, -26, 54, 52);
  }
  if (own) {
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.2;
    g.setLineDash([4, 3]);
    g.strokeRect(-20, -12, 40, 24);
    g.setLineDash([]);
  }
  g.restore();
}

export function drawBird(g: Ctx2D, x: number, y: number, air: number, time: number, face: number): void {
  const { box, dot, line } = tools(g);
  if (air > 0) {
    const f = Math.sin(time * 26 + x) * 3;
    dot(x + air * 0.4, y + 3, 2.5, '#10202c28', 0.4);
    const h = y - air;
    line('#8d98a1', 1.5, x - 4.5, h - f, x, h, x + 4.5, h - f);
    dot(x, h, 1.6, '#6c7882');
    return;
  }
  const peck = Math.sin(time * 5 + x * 3) > 0.6 ? 1.6 : 0;
  dot(x, y + 1.8, 2.6, '#10202c30', 0.4);
  dot(x, y, 2.3, '#7d8993', 0.75);
  box(x - face * 3.6 - 1, y - 0.4, 2, 1, '#5b6670');
  dot(x + face * 2, y - 1.6 + peck, 1.2, '#4c6b62');
  line('#e0a03a', 0.6, x + face * 3, y - 1.5 + peck, x + face * 3.9, y - 1.2 + peck);
}
