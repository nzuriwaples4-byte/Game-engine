/**
 * Idris's movement: running, line swinging (a real pendulum constraint), kite gliding, diving,
 * zips, wall running and dodging. Pure simulation, so the handling can be tested without a screen.
 */
import { WATER_Y, dist3, v3, type Box, type City, type V3 } from './city';

export type MoveState = 'ground' | 'air' | 'swing' | 'wall' | 'glide' | 'zip';

export interface MoveIntent {
  /** Camera-relative stick, each -1..1 (z is forward). */
  x: number; z: number;
  yaw: number; pitch: number;
  jump: boolean; jumpHeld: boolean; sprint: boolean; glide: boolean; zip: boolean; dodge: boolean; trick: boolean;
  /** World point under the reticle, if any. */
  aim: V3 | null;
}
export const idleIntent = (): MoveIntent => ({ x: 0, z: 0, yaw: 0, pitch: 0, jump: false, jumpHeld: false, sprint: false, glide: false, zip: false, dodge: false, trick: false, aim: null });

export interface MoveTuning { run: number; swingMax: number; pump: number; zipSpeed: number; glideSink: number; release: number; dodge: number; wall: number }
export const baseTuning = (): MoveTuning => ({ run: 9.5, swingMax: 44, pump: 9, zipSpeed: 58, glideSink: 3.4, release: 1, dodge: 15, wall: 9 });

export type MoveEvent = 'jump' | 'land' | 'hardLand' | 'attach' | 'release' | 'cleanRelease' | 'zip' | 'zipEnd' | 'wall' | 'dodge' | 'splash' | 'glide' | 'trick' | 'trickLand' | 'stumble' | 'noAnchor';

const G = 25;
const R = 0.45;
const H = 1.8;

export class Mover {
  pos = v3(0, 0, 0);
  vel = v3();
  state: MoveState = 'air';
  facing = 0;
  anchor: V3 | null = null;
  rope = 0;
  ropeTarget = 0;
  swingSide = 1;
  wallN = v3(0, 0, 1);
  zipTo: V3 | null = null;
  dodgeT = 0;
  stun = 0;
  trickSpin = 0;
  tricking = false;
  trickCount = 0;
  airTime = 0;
  inWater = false;
  events: MoveEvent[] = [];
  tune = baseTuning();
  private coyote = 0;
  private hold = 0;
  private wallCool = 0;
  private zipTime = 0;
  private noAnchorCool = 0;

  constructor(readonly city: City) {}

  get speed(): number { return Math.hypot(this.vel.x, this.vel.y, this.vel.z); }
  get flat(): number { return Math.hypot(this.vel.x, this.vel.z); }

  teleport(p: V3, facing = this.facing): void {
    this.pos = v3(p.x, p.y + 0.02, p.z);
    this.vel = v3();
    this.state = 'ground';
    this.anchor = null;
    this.zipTo = null;
    this.facing = facing;
    this.tricking = false;
    this.airTime = 0;
  }

  step(dt: number, i: MoveIntent): void {
    this.dodgeT = Math.max(0, this.dodgeT - dt);
    this.stun = Math.max(0, this.stun - dt);
    this.wallCool = Math.max(0, this.wallCool - dt);
    this.noAnchorCool = Math.max(0, this.noAnchorCool - dt);
    if (this.stun > 0) i = { ...idleIntent(), yaw: i.yaw };
    const s = Math.sin(i.yaw);
    const c = Math.cos(i.yaw);
    // Yaw 0 looks along -z.
    let wx = i.x * c - i.z * s;
    let wz = -i.x * s - i.z * c;
    const wl = Math.hypot(wx, wz);
    if (wl > 1) { wx /= wl; wz /= wl; }

    if (i.zip && this.state !== 'zip') this.startZip(i);
    switch (this.state) {
      case 'ground': this.ground(dt, i, wx, wz); break;
      case 'air': this.air(dt, i, wx, wz); break;
      case 'swing': this.swing(dt, i, wx, wz); break;
      case 'glide': this.glide(dt, i, wx); break;
      case 'wall': this.wall(dt, i); break;
      case 'zip': this.zip(dt); break;
    }
    if (this.state !== 'ground' && this.state !== 'wall') this.airTime += dt;
    else this.airTime = 0;
    this.bounds(dt);
  }

  private face(x: number, z: number, dt: number, rate = 12): void {
    if (Math.hypot(x, z) < 0.05) return;
    const t = Math.atan2(x, z);
    let d = t - this.facing;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.facing += d * (1 - Math.exp(-rate * dt));
  }

  private ground(dt: number, i: MoveIntent, wx: number, wz: number): void {
    const wade = this.inWater ? 0.45 : 1;
    const max = this.tune.run * (i.sprint ? 1.55 : 1) * wade;
    if (i.dodge && this.dodgeT <= 0) this.startDodge(wx, wz);
    if (this.dodgeT <= 0.12) {
      const k = 1 - Math.exp(-(Math.hypot(wx, wz) > 0.05 ? 11 : 14) * dt);
      this.vel.x += (wx * max - this.vel.x) * k;
      this.vel.z += (wz * max - this.vel.z) * k;
    }
    this.face(wx, wz, dt);
    this.vel.y = -4;
    if (i.jump) {
      this.vel.y = i.sprint ? 13.5 : 10.5;
      this.state = 'air';
      this.hold = 0;
      this.coyote = 0;
      this.events.push('jump');
    }
    const hit = this.move(dt);
    if (this.state === 'ground') {
      if (!hit.down) { this.state = 'air'; this.coyote = 0.14; this.vel.y = 0; this.hold = 0; }
      else if (hit.wall && i.sprint && i.z > 0.3) this.grabWall(hit.wall, 9);
    }
  }

  private air(dt: number, i: MoveIntent, wx: number, wz: number): void {
    this.coyote = Math.max(0, this.coyote - dt);
    if (i.jump && this.coyote > 0) { this.vel.y = 10.5; this.coyote = 0; this.events.push('jump'); }
    // Holding jump in the air throws a line; a short delay separates it from a held first hop.
    this.hold = i.jumpHeld ? this.hold + dt : 0;
    if ((i.jump && this.coyote <= 0 && this.airTime > 0.12) || (i.jumpHeld && this.hold > 0.28 && this.vel.y < 6)) {
      if (this.attach(i, wx, wz)) return;
      if (this.noAnchorCool <= 0 && i.jump) { this.events.push('noAnchor'); this.noAnchorCool = 0.8; }
    }
    if (i.glide) { this.state = 'glide'; this.tricking = false; this.events.push('glide'); return; }
    if (i.dodge && this.dodgeT <= 0) { this.startDodge(wx, wz); this.vel.y = Math.max(this.vel.y, 3); }
    const dive = i.sprint && this.vel.y < 4;
    this.vel.y -= G * (dive ? 1.9 : 1) * dt;
    const term = dive ? -72 : -46;
    if (this.vel.y < term) this.vel.y += (term - this.vel.y) * Math.min(1, 5 * dt);
    this.vel.x += wx * 13 * dt;
    this.vel.z += wz * 13 * dt;
    const drag = Math.exp(-(this.flat > 30 ? 0.22 : 0.06) * dt);
    this.vel.x *= drag;
    this.vel.z *= drag;
    this.trick(dt, i);
    if (!dive) this.avoid(dt);
    this.face(this.vel.x, this.vel.z, dt, 5);
    const hit = this.move(dt);
    this.afterMove(hit, i);
  }

  private trick(dt: number, i: MoveIntent): void {
    if (i.trick && this.airTime > 0.15) {
      if (!this.tricking) { this.tricking = true; this.trickSpin = 0; this.trickCount = 0; }
      this.trickSpin += dt * 8.5;
      const n = Math.floor(this.trickSpin / (Math.PI * 2));
      if (n > this.trickCount) { this.trickCount = n; this.events.push('trick'); }
    } else if (this.tricking) {
      // Finish the current rotation before levelling out.
      const goal = Math.ceil(this.trickSpin / (Math.PI * 2) - 0.02) * Math.PI * 2;
      this.trickSpin += dt * 13;
      if (this.trickSpin >= goal) { this.tricking = false; this.trickSpin = 0; }
    }
  }

  private afterMove(hit: Hit, i: MoveIntent): void {
    if (hit.down) this.land(hit.impact);
    else if (hit.wall && this.wallCool <= 0) {
      const into = -(hit.preX * hit.wall.x + hit.preZ * hit.wall.z);
      if (into > 2 || i.z > 0.3) this.grabWall(hit.wall, Math.min(16, Math.max(3, into * 0.6 + Math.max(0, this.vel.y) * 0.5)));
    }
  }

  private land(impact: number): void {
    this.state = 'ground';
    this.anchor = null;
    const mid = this.tricking && Math.sin(this.trickSpin / 2) > 0.55;
    if (mid) { this.stun = 0.55; this.vel.x *= 0.3; this.vel.z *= 0.3; this.events.push('stumble'); }
    else if (this.trickCount > 0) this.events.push('trickLand');
    this.tricking = false;
    this.trickCount = 0;
    this.events.push(this.inWater ? 'splash' : impact > 24 ? 'hardLand' : 'land');
  }

  // ------------------------------------------------------------------ swinging

  /** Finds the best nearby surface ahead of and above the hero to take a line. */
  findAnchor(dx: number, dz: number): V3 | null {
    const p = this.pos;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const reach = 22 + Math.min(18, this.flat * 0.5);
    let best: V3 | null = null;
    let score = 1e9;
    for (const side of [this.swingSide, -this.swingSide]) {
      const want = v3(p.x + dx * reach - dz * side * 11, p.y + 32, p.z + dz * reach + dx * side * 11);
      this.city.near(want.x, want.z, 48, (b) => {
        if (!b.anchor || b.y1 < p.y + 7) return;
        const q = v3(clamp(want.x, b.x0, b.x1), clamp(want.y, b.y0, b.y1), clamp(want.z, b.z0, b.z1));
        const ax = q.x - p.x;
        const az = q.z - p.z;
        const d = dist3(q, p);
        const ahead = (ax * dx + az * dz) / (Math.hypot(ax, az) || 1);
        if (q.y < p.y + 6 || d < 9 || d > 78 || ahead < 0.05) return;
        const s = dist3(q, want) + (side === this.swingSide ? 0 : 6) + (1 - ahead) * 10;
        if (s < score && this.visible(q)) { score = s; best = q; }
      });
    }
    return best;
  }

  private visible(q: V3): boolean {
    const from = v3(this.pos.x, this.pos.y + 1.4, this.pos.z);
    const l = dist3(from, q);
    const h = this.city.raycast(from, v3((q.x - from.x) / l, (q.y - from.y) / l, (q.z - from.z) / l), l - 0.6);
    return !h;
  }

  private attach(i: MoveIntent, wx: number, wz: number): boolean {
    let dx = -Math.sin(i.yaw);
    let dz = -Math.cos(i.yaw);
    if (Math.hypot(wx, wz) > 0.2) { dx = wx; dz = wz; }
    const a = this.findAnchor(dx, dz);
    if (!a) return false;
    this.anchor = a;
    this.rope = dist3(a, this.pos);
    const floor = this.city.groundAt(this.pos.x, this.pos.z, this.pos.y);
    // Reel in so that the bottom of the arc clears the street.
    this.ropeTarget = Math.max(8, Math.min(this.rope * 0.95, a.y - floor - 3.2));
    this.state = 'swing';
    this.swingSide *= -1;
    this.tricking = false;
    const kick = Math.max(0, 15 - this.flat);
    this.vel.x += dx * kick * 0.6;
    this.vel.z += dz * kick * 0.6;
    this.events.push('attach');
    return true;
  }

  /** Angle of the line from vertical, signed so that positive means past the anchor and climbing. */
  get swingAngle(): number {
    if (!this.anchor) return 0;
    const ax = this.pos.x - this.anchor.x;
    const az = this.pos.z - this.anchor.z;
    const h = Math.hypot(ax, az);
    const f = this.flat || 1;
    return Math.atan2(h, this.anchor.y - this.pos.y) * Math.sign((ax * this.vel.x + az * this.vel.z) / f || 1);
  }

  private swing(dt: number, i: MoveIntent, wx: number, wz: number): void {
    const a = this.anchor!;
    this.vel.y -= G * dt;
    if (this.speed < this.tune.swingMax) {
      const f = this.flat || 1;
      const p = this.tune.pump * dt;
      this.vel.x += (this.vel.x / f) * p + wx * 8 * dt;
      this.vel.z += (this.vel.z / f) * p + wz * 8 * dt;
    }
    this.rope = Math.max(this.ropeTarget, this.rope - 26 * dt);
    this.avoid(dt);
    const hit = this.move(dt);
    // Pendulum constraint: stay within the rope's length and lose any outward velocity.
    const dx = this.pos.x - a.x;
    const dy = this.pos.y + 1.2 - a.y;
    const dz = this.pos.z - a.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > this.rope) {
      const nx = dx / d;
      const ny = dy / d;
      const nz = dz / d;
      const pull = d - this.rope;
      this.shift(-nx * pull, -ny * pull, -nz * pull);
      const out = this.vel.x * nx + this.vel.y * ny + this.vel.z * nz;
      if (out > 0) {
        const before = this.speed;
        this.vel.x -= nx * out;
        this.vel.y -= ny * out;
        this.vel.z -= nz * out;
        // Keep most of the speed that a stiff projection would throw away.
        const after = this.speed;
        if (after > 1) { const k = 1 + Math.min(0.35, before / after - 1) * 0.6; this.vel.x *= k; this.vel.y *= k; this.vel.z *= k; }
      }
    }
    this.face(this.vel.x, this.vel.z, dt, 7);
    if (hit.down) return this.land(hit.impact);
    if (hit.wall) {
      const into = -(hit.preX * hit.wall.x + hit.preZ * hit.wall.z);
      // Glancing contact scrapes along the wall; only a real impact ends the swing.
      if (into > 9 && into > Math.hypot(hit.preX, hit.preZ) * 0.6) { this.anchor = null; this.state = 'air'; this.wallCool = 0; return this.afterMove(hit, i); }
      this.vel.x += hit.wall.x * 4;
      this.vel.z += hit.wall.z * 4;
    }
    if (i.glide) { this.anchor = null; this.state = 'glide'; this.events.push('glide'); return; }
    const ang = this.swingAngle;
    if (!i.jumpHeld || (ang > 1.45 && this.vel.y >= 0) || this.pos.y > a.y - 1) this.release(ang);
  }

  /** Flow assist: bends the path around a corner that is about to be clipped. */
  private avoid(dt: number): void {
    const f = this.flat;
    if (f < 8) return;
    const d = v3(this.vel.x / f, 0, this.vel.z / f);
    const h = this.city.raycast(v3(this.pos.x, this.pos.y + 0.9, this.pos.z), d, f * 0.75);
    if (!h || h.n.y !== 0) return;
    const b = h.box;
    // Aim past whichever end of the wall is nearer.
    const px = this.pos.x + d.x * h.t;
    const pz = this.pos.z + d.z * h.t;
    let tx = 0;
    let tz = 0;
    let gap: number;
    if (h.n.x !== 0) { tz = pz - b.z0 < b.z1 - pz ? -1 : 1; gap = Math.min(pz - b.z0, b.z1 - pz); }
    else { tx = px - b.x0 < b.x1 - px ? -1 : 1; gap = Math.min(px - b.x0, b.x1 - px); }
    if (gap > 14) return;
    const a = 46 * dt;
    this.vel.x += tx * a;
    this.vel.z += tz * a;
    const k = f / (this.flat || 1);
    this.vel.x *= k;
    this.vel.z *= k;
  }

  private release(ang: number): void {
    this.anchor = null;
    this.state = 'air';
    this.hold = -0.12;
    this.airTime = 0.2;
    // Letting go on the way up, between roughly 30 and 65 degrees, is a clean release.
    const clean = ang > 0.52 && ang < 1.14 && this.vel.y > 2;
    const f = this.flat || 1;
    const b = (clean ? 6 : 2) * this.tune.release;
    this.vel.x += (this.vel.x / f) * b;
    this.vel.z += (this.vel.z / f) * b;
    this.vel.y += clean ? 6 * this.tune.release : 3;
    this.events.push(clean ? 'cleanRelease' : 'release');
  }

  // ------------------------------------------------------------------ gliding, zips, walls

  private glide(dt: number, i: MoveIntent, _wx: number): void {
    let sp = Math.max(6, this.flat);
    let want = -this.tune.glideSink;
    if (i.z > 0.3) { want = -13; sp += 11 * dt; }
    else if (i.z < -0.3 && sp > 11) { want = sp * 0.24; sp -= 9 * dt; }
    else sp += (19 - sp) * 0.25 * dt;
    sp = Math.min(sp, 52);
    for (const v of this.city.vents) {
      const d = Math.hypot(v.x - this.pos.x, v.z - this.pos.z);
      if (d < 11 && this.pos.y < 95) want = Math.max(want, 15 * (1 - d / 16));
    }
    this.vel.y += (want - this.vel.y) * (1 - Math.exp(-2.6 * dt));
    let head = Math.atan2(this.vel.x, this.vel.z);
    if (this.flat < 2) head = this.facing;
    // Steer toward the camera heading, plus stick.
    const goal = i.yaw + Math.PI - i.x * 0.9;
    const d = Math.atan2(Math.sin(goal - head), Math.cos(goal - head));
    head += Math.max(-1.7 * dt, Math.min(1.7 * dt, d));
    this.vel.x = Math.sin(head) * sp;
    this.vel.z = Math.cos(head) * sp;
    this.facing = head;
    const hit = this.move(dt);
    if (hit.down || hit.wall) { this.state = 'air'; return this.afterMove(hit, i); }
    if (i.jump) { this.state = 'air'; if (!this.attach(i, 0, 0)) this.vel.y = Math.max(this.vel.y, 2); }
    else if (i.glide) this.state = 'air';
  }

  private startZip(i: MoveIntent): void {
    const t = i.aim;
    if (!t || dist3(t, this.pos) < 3) return;
    this.zipTo = v3(t.x, t.y, t.z);
    this.state = 'zip';
    this.anchor = null;
    this.zipTime = 0;
    this.tricking = false;
    this.events.push('zip');
  }

  private zip(dt: number): void {
    const t = this.zipTo!;
    const dx = t.x - this.pos.x;
    const dy = t.y - this.pos.y;
    const dz = t.z - this.pos.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    this.zipTime += dt;
    const sp = Math.min(this.tune.zipSpeed, 18 + this.zipTime * 130);
    this.vel = v3((dx / d) * sp, (dy / d) * sp, (dz / d) * sp);
    this.face(dx, dz, dt, 16);
    const hit = d < sp * dt + 0.6 ? null : this.move(dt);
    if (!hit) {
      this.pos = v3(t.x, t.y + 0.02, t.z);
      this.vel.x *= 0.22; this.vel.z *= 0.22; this.vel.y = 4;
      this.state = 'air';
      this.events.push('zipEnd');
    } else if (hit.wall || hit.down) {
      if (hit.down) this.land(0);
      else this.grabWall(hit.wall!, 9);
    } else if (this.zipTime > 2.5) this.state = 'air';
  }

  private grabWall(n: V3, up: number): void {
    this.wallN = n;
    this.state = 'wall';
    this.anchor = null;
    this.tricking = false;
    this.vel = v3(this.vel.x * 0.6, Math.max(up, 3), this.vel.z * 0.6);
    this.events.push('wall');
  }

  private wall(dt: number, i: MoveIntent): void {
    const n = this.wallN;
    const fast = i.sprint ? 1.9 : 1;
    // Side axis along the wall, chosen so that stick-right goes right on screen.
    const camRightX = Math.cos(i.yaw);
    const camRightZ = -Math.sin(i.yaw);
    let sx = n.z;
    let sz = -n.x;
    if (sx * camRightX + sz * camRightZ < 0) { sx = -sx; sz = -sz; }
    const v = this.tune.wall * fast;
    const k = 1 - Math.exp(-8 * dt);
    this.vel.x += (sx * i.x * v - n.x * 3 - this.vel.x) * k;
    this.vel.z += (sz * i.x * v - n.z * 3 - this.vel.z) * k;
    this.vel.y += (i.z * v - this.vel.y) * k;
    this.facing = Math.atan2(-n.x, -n.z);
    if (i.jump) {
      this.vel = v3(n.x * 9 - Math.sin(i.yaw) * 5, 12, n.z * 9 - Math.cos(i.yaw) * 5);
      this.state = 'air';
      this.wallCool = 0.3;
      this.airTime = 0.2;
      this.events.push('jump');
      return;
    }
    if (i.dodge || i.glide) { this.vel = v3(n.x * 6, 1, n.z * 6); this.wallCool = 0.4; this.state = i.glide ? 'glide' : 'air'; return; }
    const hit = this.move(dt);
    if (hit.wall) this.wallN = hit.wall;
    else if (!hit.down) {
      if (this.vel.y > 0.5) { // Over the edge: vault on to the roof.
        this.vel = v3(-n.x * 5, 6.5, -n.z * 5);
        this.wallCool = 0.35;
      }
      this.state = 'air';
      return;
    }
    if (hit.down && i.z <= 0) { this.state = 'ground'; }
  }

  private startDodge(wx: number, wz: number): void {
    let x = wx;
    let z = wz;
    if (Math.hypot(x, z) < 0.1) { x = -Math.sin(this.facing); z = -Math.cos(this.facing); }
    const l = Math.hypot(x, z);
    this.vel.x = (x / l) * this.tune.dodge;
    this.vel.z = (z / l) * this.tune.dodge;
    this.dodgeT = 0.42;
    this.events.push('dodge');
  }

  private bounds(dt: number): void {
    if (this.pos.x > 2000) return;
    // A headwind out at sea turns the player back instead of an invisible wall.
    const over = (v: number, lo: number, hi: number) => (v < lo ? lo - v : v > hi ? hi - v : 0);
    const ox = over(this.pos.x, -110, 1290);
    const oz = over(this.pos.z, -110, 1130);
    this.vel.x += ox * 3 * dt;
    this.vel.z += oz * 3 * dt;
    if (this.pos.y > 330) this.vel.y -= (this.pos.y - 330) * dt;
  }

  // ------------------------------------------------------------------ collision

  private shift(x: number, y: number, z: number): void {
    const save = { ...this.vel };
    this.vel = v3(x, y, z);
    this.move(1);
    this.vel = save;
  }

  /** Moves by velocity in small axis-separated steps and reports what was touched. */
  move(dt: number): Hit {
    const out: Hit = { down: false, wall: null, impact: 0, preX: this.vel.x, preZ: this.vel.z };
    const len = this.speed * dt;
    const n = Math.max(1, Math.ceil(len / 0.35));
    const h = dt / n;
    let sea = false;
    for (let k = 0; k < n; k++) {
      const ox = this.pos.x;
      this.pos.x += this.vel.x * h;
      let b = this.overlap();
      if (b) {
        if (!this.stepUp(b)) { out.wall = v3(-Math.sign(this.vel.x || 1), 0, 0); this.pos.x = ox; this.vel.x = 0; }
      }
      const oz = this.pos.z;
      this.pos.z += this.vel.z * h;
      b = this.overlap();
      if (b) {
        if (!this.stepUp(b)) { out.wall = v3(0, 0, -Math.sign(this.vel.z || 1)); this.pos.z = oz; this.vel.z = 0; }
      }
      this.pos.y += this.vel.y * h;
      b = this.overlap();
      if (b) {
        if (this.vel.y <= 0) { sea = b.style === 9; out.down = true; out.impact = -this.vel.y; this.pos.y = b.y1; this.vel.y = 0; }
        else { this.pos.y = b.y0 - H - 0.001; this.vel.y = 0; }
      }
      this.inWater = sea;
      if (this.pos.x < 2000 && this.pos.y <= WATER_Y) {
        this.inWater = true;
        out.down = true;
        out.impact = Math.max(out.impact, -this.vel.y);
        this.pos.y = WATER_Y;
        this.vel.y = Math.max(0, this.vel.y);
      }
    }
    return out;
  }

  private stepUp(b: { y1: number }): boolean {
    if (this.state !== 'ground' || b.y1 - this.pos.y > 0.6) return false;
    const y = this.pos.y;
    this.pos.y = b.y1 + 0.001;
    if (this.overlap()) { this.pos.y = y; return false; }
    return true;
  }

  private overlap() {
    const p = this.pos;
    let hit = null as Box | null;
    this.city.near(p.x, p.z, R, (b) => {
      if (p.x + R > b.x0 && p.x - R < b.x1 && p.z + R > b.z0 && p.z - R < b.z1 && p.y < b.y1 - 1e-4 && p.y + H > b.y0) if (!hit || b.y1 > hit.y1) hit = b;
    });
    return hit;
  }
}

interface Hit { down: boolean; wall: V3 | null; impact: number; preX: number; preZ: number }
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
