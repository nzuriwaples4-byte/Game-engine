// The walkable city, as plain rules: streets, people, traffic, police. No drawing and no DOM.
import { Random } from '../../src/math/Random';
import { countryOf } from './countries';
import type { Look, Sex } from './types';

export const ROAD = 60;
export const BLOCK_W = 212;
export const BLOCK_H = 176;
export const WALK = 16;
export const COLS = 6;
export const ROWS = 5;
export const TOWN_W = COLS * (BLOCK_W + ROAD) + ROAD;
export const TOWN_H = ROWS * (BLOCK_H + ROAD) + ROAD;

export type PlaceId =
  | 'home' | 'work' | 'school' | 'gym' | 'library' | 'hospital' | 'bank' | 'museum' | 'casino' | 'club' | 'cafe'
  | 'shop' | 'police' | 'airport' | 'dealer' | 'docks' | 'shelter' | 'court';

export const PLACES: Record<PlaceId, string> = {
  home: 'Home', work: 'Offices', school: 'School', gym: 'Gym', library: 'Library', hospital: 'Hospital', bank: 'Bank', museum: 'Museum',
  casino: 'Casino', club: 'Nightclub', cafe: 'Café', shop: 'Shops', police: 'Police', airport: 'Airport bus', dealer: 'Homes & cars',
  docks: 'Back room', shelter: 'Pet shelter', court: 'Court',
};

export interface Box { x: number; y: number; w: number; h: number }
export interface Building extends Box { tone: number; place?: PlaceId }
export interface Door { place: PlaceId; x: number; y: number }
export interface Plan {
  buildings: Building[];
  parks: Box[];
  /** Water: it stops feet and wheels but not eyes. */
  water: Box[];
  trees: { x: number; y: number; r: number }[];
  doors: Door[];
}

export const blockAt = (i: number, j: number): Box => ({ x: ROAD + i * (BLOCK_W + ROAD), y: ROAD + j * (BLOCK_H + ROAD), w: BLOCK_W, h: BLOCK_H });

/** The same city always has the same streets. */
export function makePlan(city: string): Plan {
  let seed = 7;
  for (const ch of city) seed = (seed * 31 + ch.codePointAt(0)!) >>> 0;
  const r = new Random(seed);
  const plan: Plan = { buildings: [], parks: [], water: [], trees: [], doors: [] };
  const landmarks = r.shuffle((Object.keys(PLACES) as PlaceId[]).filter((p) => p !== 'court'));
  const order = r.shuffle(Array.from({ length: COLS * ROWS }, (_, i) => i));
  order.forEach((n, k) => {
    const b = blockAt(n % COLS, Math.floor(n / COLS));
    const x = b.x + WALK;
    const y = b.y + WALK;
    const w = b.w - WALK * 2;
    const h = b.h - WALK * 2;
    if (k < 4) {
      plan.parks.push({ x, y, w, h });
      if (k === 0) plan.doors.push({ place: 'court', x: x + w / 2, y: y + h / 2 });
      const mid = { x: x + w / 2, y: y + h / 2 };
      if (k === 1) plan.water.push({ x: mid.x - 39, y: mid.y - 25, w: 78, h: 50 });
      if (k === 2) plan.water.push({ x: mid.x - 17, y: mid.y - 17, w: 34, h: 34 });
      for (let t = 0; t < 34 && plan.trees.length < (k + 1) * 9; t++) {
        const tx = x + r.range(14, w - 14);
        const ty = y + r.range(14, h - 14);
        const dx = Math.abs(tx - mid.x);
        const dy = Math.abs(ty - mid.y);
        if ((k === 0 ? dx > 64 : dx > 14 && dy > 14 && (dx / 56) ** 2 + (dy / 42) ** 2 > 1) && plan.trees.every((o) => Math.hypot(o.x - tx, o.y - ty) > 17)) plan.trees.push({ x: tx, y: ty, r: r.range(11, 17) });
      }
      return;
    }
    // Two rows of buildings with an alley between them.
    const place = landmarks[k - 4];
    const top = r.pick([[0.5], [0.34, 0.68], [0.6], [0.4]]);
    let from = 0;
    for (const cut of [...top, 1]) {
      plan.buildings.push({ x: x + from * w + (from ? 3 : 0), y, w: (cut - from) * w - (from ? 3 : 0) - (cut < 1 ? 3 : 0), h: 60, tone: r.int(0, 5) });
      from = cut;
    }
    const big = place ? 112 : r.int(70, 110);
    plan.buildings.push({ x, y: y + h - 66, w: big, h: 66, tone: r.int(0, 5), ...(place ? { place } : {}) });
    plan.buildings.push({ x: x + big + 6, y: y + h - 66, w: w - big - 6, h: 66, tone: r.int(0, 5) });
    if (place) plan.doors.push({ place, x: x + big / 2, y: y + h + 8 });
  });
  return plan;
}

export interface Walker {
  id: number;
  name: string;
  surname: string;
  sex: Sex;
  age: number;
  look: Look;
  x: number;
  y: number;
  /** Facing: -1 left, 1 right. */
  face: number;
  /** Distance walked, for the legs. */
  stride: number;
  block: number;
  along: number;
  turn: number;
  state: 'walk' | 'flee' | 'back' | 'down' | 'gone';
  timer: number;
  robbed: boolean;
}

export interface Cop { x: number; y: number; face: number; stride: number; driving: boolean; angle: number }

export interface Car {
  x: number;
  y: number;
  angle: number;
  speed: number;
  colour: number;
  kind: 'parked' | 'traffic' | 'player';
  /** Belongs to the player. */
  own: boolean;
  stolen: boolean;
  route: { i: number; j: number; d: number; leg: 0 | 1 };
}

export interface Charge { name: string; years: number }
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const CELL = 8;
const GW = Math.ceil(TOWN_W / CELL);
const GH = Math.ceil(TOWN_H / CELL);
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export class Town {
  readonly plan: Plan;
  readonly player = { x: 0, y: 0, face: 1, stride: 0, angle: 0 };
  car: Car | null = null;
  walkers: Walker[] = [];
  cars: Car[] = [];
  cops: Cop[] = [];
  /** 0..5, shown as stars. */
  wanted = 0;
  /** The worst thing done since the police last lost interest. */
  charge: Charge | null = null;
  /** Money the police will take back. */
  loot = 0;
  seen = false;
  /** Things worth telling the player, collected by the page. */
  news: string[] = [];
  busted = false;
  private unseen = 0;
  private held = 0;
  private think = 0;
  private nextId = 1;
  private readonly open: Uint8Array;
  private readonly field = new Int32Array(GW * GH);
  private readonly queue = new Int32Array(GW * GH);

  constructor(readonly city: string, readonly country: string, readonly r: Random, ownCars = 0) {
    this.plan = makePlan(city);
    this.open = new Uint8Array(GW * GH);
    for (let n = 0; n < GW * GH; n++) this.open[n] = this.hits(((n % GW) + 0.5) * CELL, (Math.floor(n / GW) + 0.5) * CELL, 6) ? 0 : 1;
    const home = this.plan.doors.find((d) => d.place === 'home')!;
    this.player.x = home.x;
    this.player.y = home.y;
    for (let i = 0; i < 46; i++) this.walkers.push(this.newWalker());
    for (let i = 0; i < 14; i++) this.cars.push(this.newTraffic());
    for (let i = 0; i < 16; i++) {
      const b = blockAt(r.int(0, COLS - 1), r.int(0, ROWS - 1));
      this.park(b.x + r.range(30, b.w - 30), r.chance() ? b.y - 9 : b.y + b.h + 9, false);
    }
    for (let i = 0; i < Math.min(3, ownCars); i++) this.park(home.x - 44 + i * 38, home.y + 17, true);
  }

  private park(x: number, y: number, own: boolean): void {
    if (this.cars.some((c) => c.kind === 'parked' && Math.abs(c.x - x) < 36 && Math.abs(c.y - y) < 18)) return;
    this.cars.push({ x, y, angle: 0, speed: 0, colour: this.r.int(0, 5), kind: 'parked', own, stolen: false, route: { i: 0, j: 0, d: 0, leg: 0 } });
  }

  private newWalker(): Walker {
    const { r } = this;
    const c = countryOf(this.country);
    const sex = r.pick<Sex>(['f', 'm']);
    const w: Walker = {
      id: this.nextId++, sex, name: r.pick(c[sex]), surname: r.pick(c.surnames), age: r.int(19, 70),
      look: { skin: r.pick(c.skins), hair: r.int(0, 5), style: sex === 'f' ? r.pick([1, 2, 3, 4]) : r.pick([0, 3, 5]), shirt: r.int(0, 5) },
      x: 0, y: 0, face: 1, stride: r.range(0, 9), block: r.int(0, COLS * ROWS - 1), along: r.range(0, 700), turn: r.sign(), state: 'walk', timer: 0, robbed: false,
    };
    Object.assign(w, this.pavement(w.block, w.along));
    return w;
  }

  /** A point on the pavement around a block, `along` pixels from its corner. */
  private pavement(block: number, along: number): { x: number; y: number } {
    const b = blockAt(block % COLS, Math.floor(block / COLS));
    const w = b.w - 12;
    const h = b.h - 12;
    let t = ((along % (2 * (w + h))) + 2 * (w + h)) % (2 * (w + h));
    const x = b.x + 6;
    const y = b.y + 6;
    if (t < w) return { x: x + t, y };
    if ((t -= w) < h) return { x: x + w, y: y + t };
    if ((t -= h) < w) return { x: x + w - t, y: y + h };
    return { x, y: y + h - (t - w) };
  }

  private node(i: number, j: number) {
    return { x: i * (BLOCK_W + ROAD) + ROAD / 2, y: j * (BLOCK_H + ROAD) + ROAD / 2 };
  }

  private waypoint(c: Car): { x: number; y: number } {
    const { i, j, d, leg } = c.route;
    const [dx, dy] = DIRS[d];
    const n = leg ? this.node(i + dx, j + dy) : this.node(i, j);
    const s = leg ? -1 : 1;
    return { x: n.x + dx * s * 34 - dy * 14, y: n.y + dy * s * 34 + dx * 14 };
  }

  private newTraffic(): Car {
    const { r } = this;
    const c: Car = { x: 0, y: 0, angle: 0, speed: 0, colour: r.int(0, 5), kind: 'traffic', own: false, stolen: false, route: { i: r.int(0, COLS), j: r.int(0, ROWS), d: 0, leg: 0 } };
    this.pickRoad(c);
    Object.assign(c, this.waypoint(c));
    c.angle = c.route.d * (Math.PI / 2);
    c.route.leg = 1;
    return c;
  }

  private pickRoad(c: Car): void {
    const options = [0, 1, 2, 3].filter((d) => {
      const i = c.route.i + DIRS[d][0];
      const j = c.route.j + DIRS[d][1];
      return i >= 0 && j >= 0 && i <= COLS && j <= ROWS && d !== (c.route.d + 2) % 4;
    });
    c.route.d = this.r.pick(options.length ? options : [(c.route.d + 2) % 4]);
    c.route.leg = 0;
  }

  /** Whether a square of half-size `q` touches a building, water or the edge of town. */
  hits(x: number, y: number, q: number, water = true): boolean {
    if (x < q || y < q || x > TOWN_W - q || y > TOWN_H - q) return true;
    const inside = (b: Box) => x + q > b.x && x - q < b.x + b.w && y + q > b.y && y - q < b.y + b.h;
    return this.plan.buildings.some(inside) || (water && this.plan.water.some(inside));
  }

  private move(e: { x: number; y: number }, dx: number, dy: number, q: number): boolean {
    let clear = true;
    if (!this.hits(e.x + dx, e.y, q)) e.x += dx;
    else clear = false;
    if (!this.hits(e.x, e.y + dy, q)) e.y += dy;
    else clear = false;
    return clear;
  }

  // ---- crime

  /** Raises police interest and remembers the most serious charge. */
  offend(stars: number, charge: Charge, loot = 0): void {
    this.wanted = Math.min(5, this.wanted + stars);
    if (!this.charge || charge.years > this.charge.years) this.charge = charge;
    this.loot += loot;
    this.unseen = 0;
    for (const w of this.walkers) if (w.state === 'walk' && stars >= 1 && dist(w, this.player) < 130) this.scare(w);
  }

  scare(w: Walker): void {
    w.state = 'flee';
    w.timer = 3 + this.r.next() * 2;
  }

  takeCar(c: Car): void {
    c.kind = 'player';
    c.speed = 0;
    this.car = c;
    if (!c.own) c.stolen = true;
  }

  leaveCar(): void {
    const c = this.car;
    if (!c) return;
    c.kind = 'parked';
    c.speed = 0;
    this.car = null;
    for (const [dx, dy] of [[0, 18], [0, -18], [22, 0], [-22, 0]]) if (!this.hits(c.x + dx, c.y + dy, 6)) {
      this.player.x = c.x + dx;
      this.player.y = c.y + dy;
      break;
    }
  }

  scrapCar(): void {
    const c = this.car;
    this.leaveCar();
    this.cars = this.cars.filter((x) => x !== c);
  }

  // ---- what is within reach

  near(): { door?: Door; walker?: Walker; car?: Car } {
    const p = this.player;
    const closest = <T extends { x: number; y: number }>(list: T[], reach: number): T | undefined => {
      let best: T | undefined;
      let d = reach;
      for (const o of list) if (dist(o, p) < d) [best, d] = [o, dist(o, p)];
      return best;
    };
    const door = closest(this.plan.doors, this.car ? 46 : 26);
    if (this.car) return { door };
    return { door, walker: closest(this.walkers.filter((w) => w.state !== 'gone'), 26), car: closest(this.cars, 30) };
  }

  // ---- time

  step(dt: number, mx: number, my: number): void {
    if (this.busted) return;
    this.stepPlayer(dt, mx, my);
    for (const w of this.walkers) this.stepWalker(w, dt);
    for (const c of this.cars) if (c.kind === 'traffic') this.stepTraffic(c, dt);
    this.stepPolice(dt);
  }

  private stepPlayer(dt: number, mx: number, my: number): void {
    const p = this.player;
    const push = Math.min(1, Math.hypot(mx, my));
    const angle = Math.atan2(my, mx);
    const c = this.car;
    if (c) {
      if (push > 0.15) {
        const turn = Math.atan2(Math.sin(angle - c.angle), Math.cos(angle - c.angle));
        const most = 4.2 * dt;
        c.angle += Math.max(-most, Math.min(most, turn));
        // Ease off in tight turns so corners are possible.
        const goal = 205 * push * Math.max(0.3, Math.cos(turn));
        c.speed += (goal - c.speed) * Math.min(1, 2.4 * dt);
      } else c.speed *= Math.max(0, 1 - 3 * dt);
      if (!this.move(c, Math.cos(c.angle) * c.speed * dt, Math.sin(c.angle) * c.speed * dt, 9)) c.speed *= 0.82;
      for (const o of this.cars) if (o !== c && dist(o, c) < 22) {
        const a = Math.atan2(c.y - o.y, c.x - o.x);
        this.move(c, Math.cos(a) * 60 * dt, Math.sin(a) * 60 * dt, 9);
        c.speed *= 0.9;
      }
      for (const w of this.walkers) if (w.state === 'walk' && c.speed > 60 && dist(w, c) < 24) {
        // Nobody gets hit: everyone in this town has excellent reflexes.
        this.scare(w);
        if (this.wanted < 1) this.news.push(`${w.name} dives out of the way and takes your number plate.`);
        this.offend(0.5, { name: 'dangerous driving', years: 1 });
      }
      p.x = c.x;
      p.y = c.y;
      return;
    }
    if (push < 0.15) return;
    const speed = 96 * push;
    this.move(p, Math.cos(angle) * speed * dt, Math.sin(angle) * speed * dt, 5);
    for (const o of this.cars) if (o.kind !== 'player') {
      const flat = Math.abs(Math.cos(o.angle)) > 0.7;
      const ox = (flat ? 17 : 9) + 4 - Math.abs(p.x - o.x);
      const oy = (flat ? 9 : 17) + 4 - Math.abs(p.y - o.y);
      if (ox > 0 && oy > 0) {
        if (ox < oy) this.move(p, Math.sign(p.x - o.x || 1) * ox, 0, 5);
        else this.move(p, 0, Math.sign(p.y - o.y || 1) * oy, 5);
      }
    }
    p.stride += speed * dt;
    p.angle = angle;
    if (Math.abs(mx) > 0.2) p.face = Math.sign(mx);
  }

  private stepWalker(w: Walker, dt: number): void {
    const p = this.player;
    w.timer -= dt;
    if (w.state === 'down' || w.state === 'gone') {
      if (w.timer < 0 && dist(w, p) > 320) Object.assign(w, this.newWalker());
      return;
    }
    const x = w.x;
    if (w.state === 'flee') {
      const a = Math.atan2(w.y - p.y, w.x - p.x);
      this.move(w, Math.cos(a) * 88 * dt, Math.sin(a) * 88 * dt, 5);
      w.stride += 88 * dt;
      if (w.timer < 0) w.state = 'back';
    } else {
      if (w.state === 'walk') w.along += w.turn * 30 * dt;
      const goal = this.pavement(w.block, w.along);
      const d = dist(w, goal);
      if (w.state === 'back' && d > 3) {
        w.x += ((goal.x - w.x) / d) * 46 * dt;
        w.y += ((goal.y - w.y) / d) * 46 * dt;
      } else {
        Object.assign(w, goal);
        w.state = 'walk';
      }
      w.stride += 34 * dt;
    }
    if (Math.abs(w.x - x) > 0.05) w.face = Math.sign(w.x - x);
  }

  private stepTraffic(c: Car, dt: number): void {
    const to = this.waypoint(c);
    const ahead = { x: c.x + Math.cos(c.angle) * 30, y: c.y + Math.sin(c.angle) * 30 };
    const jam = (!this.car && dist(this.player, ahead) < 20) || this.cars.some((o) => o !== c && o.kind !== 'parked' && Math.cos(o.angle - c.angle) > 0.5 && dist(o, ahead) < 20);
    c.speed += ((jam ? 0 : 72) - c.speed) * Math.min(1, 5 * dt);
    const a = Math.atan2(to.y - c.y, to.x - c.x);
    const d = dist(c, to);
    const go = Math.min(d, c.speed * dt);
    c.x += Math.cos(a) * go;
    c.y += Math.sin(a) * go;
    if (d > 2) c.angle += Math.atan2(Math.sin(a - c.angle), Math.cos(a - c.angle)) * Math.min(1, 9 * dt);
    if (d > 2) return;
    if (c.route.leg === 0) c.route.leg = 1;
    else {
      c.route.i += DIRS[c.route.d][0];
      c.route.j += DIRS[c.route.d][1];
      this.pickRoad(c);
    }
  }

  private sees(c: Cop): boolean {
    const p = this.player;
    const d = dist(c, p);
    if (d > 210) return false;
    for (let t = 8; t < d; t += 8) if (this.hits(c.x + ((p.x - c.x) * t) / d, c.y + ((p.y - c.y) * t) / d, 1, false)) return false;
    return true;
  }

  /** Steps from every reachable spot to the player, so the police never get stuck on corners. */
  private findPaths(): void {
    const { field, queue, open } = this;
    field.fill(-1);
    let n = Math.floor(this.player.y / CELL) * GW + Math.floor(this.player.x / CELL);
    field[n] = 0;
    queue[0] = n;
    for (let head = 0, tail = 1; head < tail; head++) {
      n = queue[head];
      const x = n % GW;
      for (const m of [x > 0 ? n - 1 : -1, x < GW - 1 ? n + 1 : -1, n - GW, n + GW]) {
        if (m < 0 || m >= field.length || field[m] >= 0 || !open[m]) continue;
        field[m] = field[n] + 1;
        queue[tail++] = m;
      }
    }
  }

  private stepPolice(dt: number): void {
    const p = this.player;
    if (this.wanted < 1) {
      if (this.wanted > 0) this.wanted = Math.max(0, this.wanted - dt * 0.05);
      this.cops = [];
      this.held = 0;
      if (this.wanted === 0) this.charge = null;
      return;
    }
    const stars = Math.floor(this.wanted);
    this.think -= dt;
    if (this.think <= 0) {
      this.think = 0.3;
      this.findPaths();
      if (this.cops.length < stars * 2) {
        for (let tries = 0; tries < 20; tries++) {
          const at = this.pavement(this.r.int(0, COLS * ROWS - 1), this.r.range(0, 700));
          const d = dist(at, p);
          if (d < 320 || d > 580) continue;
          this.cops.push({ ...at, face: 1, stride: 0, driving: false, angle: 0 });
          break;
        }
      }
    }
    this.seen = false;
    let touching = false;
    for (const c of this.cops) {
      const d = dist(c, p);
      if (this.sees(c)) this.seen = true;
      // Four or more stars brings out the squad cars, on open road and at a distance.
      const bx = c.x % (BLOCK_W + ROAD) < ROAD;
      const by = c.y % (BLOCK_H + ROAD) < ROAD;
      c.driving = stars >= 3 && (bx || by) && d > 90;
      const speed = c.driving ? 150 : 74 + stars * 4;
      const gx = Math.floor(c.x / CELL);
      const gy = Math.floor(c.y / CELL);
      let best = { x: p.x, y: p.y };
      if (d > 26) {
        let least = Infinity;
        for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
          const v = this.field[(gy + oy) * GW + gx + ox];
          if (v >= 0 && v < least && gx + ox >= 0 && gx + ox < GW) {
            least = v;
            best = { x: (gx + ox + 0.5) * CELL, y: (gy + oy + 0.5) * CELL };
          }
        }
      }
      const a = Math.atan2(best.y - c.y, best.x - c.x);
      const before = { x: c.x, y: c.y };
      this.move(c, Math.cos(a) * speed * dt, Math.sin(a) * speed * dt, 5);
      // Keep them from standing in one another's shoes.
      for (const o of this.cops) if (o !== c && dist(o, c) < 12) this.move(c, Math.sign(c.x - o.x || 1) * 20 * dt, Math.sign(c.y - o.y || -1) * 20 * dt, 5);
      c.stride += speed * dt;
      c.angle = a;
      if (Math.abs(c.x - before.x) > 0.1) c.face = Math.sign(c.x - before.x);
      if (d < (this.car ? 24 : 15) && (!this.car || this.car.speed < 45)) touching = true;
    }
    this.held = touching ? this.held + dt : Math.max(0, this.held - dt);
    if (this.held > 0.55) {
      this.busted = true;
      return;
    }
    this.unseen = this.seen ? 0 : this.unseen + dt;
    if (this.unseen > 4) {
      this.unseen = 0;
      this.wanted = stars - 1;
      if (this.wanted === 0) {
        this.news.push(this.loot ? 'You lost them, and you still have the money.' : 'You lost them.');
        this.loot = 0;
        this.charge = null;
        this.cops = [];
      }
    }
  }

  /** How close you are to being grabbed, 0..1. */
  get grip(): number {
    return Math.min(1, this.held / 0.55);
  }
}
