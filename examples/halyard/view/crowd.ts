/** The living street: instanced pedestrians, cars that obey signals, aerial trams, canal boats. */
import * as THREE from 'three';
import { Random } from '../../../src/math/Random';
import { BRIDGE_ROADS, CANAL_COL, COLS, DEPTH, PITCH, ROWS, TRAMS, TRAM_Y, WATER_Y, cellAt, type V3 } from '../sim/city';
import { boxG, cylG, merge, tint, uniforms } from './city';

const COAT = [0xb4532f, 0x3f6d6e, 0xe0c27a, 0x4a7ab0, 0x8a3b52, 0x6a9a48, 0xe9ddc2, 0x34424a, 0xd98a5c, 0x7a5a8a];
interface Ped { i: number; j: number; u: number; dir: number; sp: number; x: number; z: number; mode: number; t: number; off: number; phase: number; heading: number; on: boolean }
interface Car { ax: 0 | 1; line: number; s: number; dir: 1 | -1; v: number; x: number; z: number; h: number; turn: { x0: number; z0: number; x1: number; z1: number; cx: number; cz: number; t: number; len: number; next: { ax: 0 | 1; line: number; dir: 1 | -1; s: number } } | null; decided: number; on: boolean }

const PERIM = 4 * 68;
/** A walk around a block, on the pavement just outside its walls. */
function around(i: number, j: number, u: number, off: number): { x: number; z: number; h: number } {
  const x0 = i * PITCH + 8 - off;
  const z0 = j * PITCH + 8 - off;
  const w = 68 + off * 2;
  const s = ((u % PERIM) + PERIM) % PERIM;
  const k = Math.floor(s / 68);
  const f = ((s % 68) / 68) * w;
  if (k === 0) return { x: x0 + f, z: z0, h: Math.PI / 2 };
  if (k === 1) return { x: x0 + w, z: z0 + f, h: 0 };
  if (k === 2) return { x: x0 + w - f, z: z0 + w, h: -Math.PI / 2 };
  return { x: x0, z: z0 + w - f, h: Math.PI };
}

export class Crowd {
  readonly group = new THREE.Group();
  readonly peds: Ped[] = [];
  readonly cars: Car[] = [];
  /** Places people run from: the player's fights and chases. */
  danger: V3 | null = null;
  rank = 0;
  private readonly rnd = new Random(77);
  private readonly pedMesh: THREE.InstancedMesh;
  private readonly pedState: THREE.InstancedBufferAttribute;
  private readonly carMesh: THREE.InstancedMesh;
  private readonly lights: THREE.InstancedMesh;
  private readonly trams: { m: THREE.Mesh; t: (typeof TRAMS)[number]; s: number; dir: number }[] = [];
  private readonly boats: { m: THREE.Mesh; s: number; dir: number }[] = [];
  private readonly o = new THREE.Object3D();
  private time = 0;

  constructor(nPeds: number, nCars: number) {
    // One low-poly person in one draw call; the vertex shader swings the limbs.
    const part = (g: THREE.BufferGeometry, id: number) => { const n = g.attributes.position!.count; g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(id), 1)); return g; };
    const W = 0xffffff;
    const geo = merge([
      part(tint(new THREE.CylinderGeometry(0.15, 0.2, 0.62, 8).scale(1, 1, 0.7).translate(0, 1.18, 0), W), 0),
      part(tint(new THREE.SphereGeometry(0.115, 8, 7).translate(0, 1.63, 0), 0xc99a78), 0),
      part(tint(new THREE.SphereGeometry(0.128, 8, 6, 0, 6.3, 0, 1.7).translate(0, 1.66, -0.015), 0x3a2a22), 0),
      part(boxG(0.14, 0.84, 0.16, 0.09, 0.44, 0, 0x3a4048), 1), part(boxG(0.14, 0.84, 0.16, -0.09, 0.44, 0, 0x3a4048), 2),
      part(boxG(0.13, 0.08, 0.27, 0.09, 0.04, 0.05, 0x221c1a), 1), part(boxG(0.13, 0.08, 0.27, -0.09, 0.04, 0.05, 0x221c1a), 2),
      part(boxG(0.09, 0.58, 0.1, 0.22, 1.16, 0, W), 3), part(boxG(0.09, 0.58, 0.1, -0.22, 1.16, 0, W), 4),
    ]);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part;attribute vec3 iState;uniform float uTime;\nvec3 rx(vec3 p,float y,float a){p.y-=y;float c=cos(a),s=sin(a);p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c);p.y+=y;return p;}')
        .replace('#include <begin_vertex>', `vec3 transformed=position;float ph=iState.x,mo=iState.y,am=iState.z;float sw=sin(ph)*am;
if(part>.5&&part<1.5)transformed=rx(transformed,.86,sw);else if(part<2.5&&part>1.5)transformed=rx(transformed,.86,-sw);
else if(part>2.5){float left=part<3.5?1.:-1.;float a=-sw*left*.8;if(mo>.5&&mo<1.5)a=-2.7+sin(uTime*9.+ph+left)*.35;if(mo>1.5)a=-2.4;transformed=rx(transformed,1.42,a);}
if(mo>.5&&mo<1.5)transformed.y+=abs(sin(uTime*7.+ph))*.13;transformed.y+=abs(cos(ph))*.03*am;`);
    };
    this.pedMesh = new THREE.InstancedMesh(geo, mat, nPeds);
    this.pedState = new THREE.InstancedBufferAttribute(new Float32Array(nPeds * 3), 3);
    this.pedState.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iState', this.pedState);
    this.pedMesh.frustumCulled = false;
    this.pedMesh.castShadow = true;
    const col = new THREE.Color();
    for (let k = 0; k < nPeds; k++) {
      this.peds.push({ i: 0, j: 0, u: 0, dir: this.rnd.sign(), sp: this.rnd.range(1, 1.8), x: 0, z: 0, mode: 0, t: 0, off: this.rnd.range(0, 1.4), phase: k, heading: 0, on: false });
      this.pedMesh.setColorAt(k, col.setHex(this.rnd.pick(COAT)));
    }

    const body = new THREE.Shape([[-2.1, 0.35], [-2.1, 0.95], [-1.55, 1.02], [-1.05, 1.5], [0.55, 1.52], [1.15, 1.02], [2.0, 0.9], [2.1, 0.6], [2.1, 0.35]].map(([x, y]) => new THREE.Vector2(x, y)));
    const shell = new THREE.ExtrudeGeometry(body, { depth: 1.5, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.12, bevelSegments: 2 }).translate(0, 0, -0.75).rotateY(-Math.PI / 2);
    const wheel = (x: number, z: number) => [tint(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14).rotateZ(Math.PI / 2).translate(x, 0.34, z), 0x16181a), tint(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 10).rotateZ(Math.PI / 2).translate(x, 0.34, z), 0x9aa3a0)];
    const cg = merge([tint(shell, W), boxG(1.76, 0.36, 1.3, 0, 1.24, -0.28, 0x16242a), boxG(1.42, 0.38, 2.12, 0, 1.23, -0.27, 0x16242a), boxG(1.5, 0.08, 0.06, 0, 0.55, 2.2, 0x2a2e30), ...wheel(0.78, 1.35), ...wheel(-0.78, 1.35), ...wheel(0.78, -1.3), ...wheel(-0.78, -1.3)]);
    this.carMesh = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.3 }), nCars);
    this.carMesh.castShadow = this.carMesh.receiveShadow = true;
    this.carMesh.frustumCulled = false;
    const lm = new THREE.MeshBasicMaterial({ vertexColors: true });
    const bright = (g: THREE.BufferGeometry, r: number, gg: number, b: number) => { const a = g.attributes.color!; for (let i = 0; i < a.count; i++) a.setXYZ(i, r, gg, b); return g; };
    this.lights = new THREE.InstancedMesh(merge([bright(boxG(0.32, 0.16, 0.05, 0.6, 0.72, 2.2), 3, 2.6, 1.9), bright(boxG(0.32, 0.16, 0.05, -0.6, 0.72, 2.2), 3, 2.6, 1.9), bright(boxG(0.3, 0.13, 0.05, 0.62, 0.78, -2.22), 1.9, 0.1, 0.06), bright(boxG(0.3, 0.13, 0.05, -0.62, 0.78, -2.22), 1.9, 0.1, 0.06)]), lm, nCars);
    this.lights.frustumCulled = false;
    for (let k = 0; k < nCars; k++) {
      this.cars.push({ ax: 0, line: 0, s: 0, dir: 1, v: 9, x: 0, z: 0, h: 0, turn: null, decided: -1, on: false });
      this.carMesh.setColorAt(k, col.setHex([0xe9e4d6, 0x2f6f73, 0xc9482f, 0x34424a, 0xe0b23a, 0x7f98a0, 0x5a7a4a, 0x8a3b52][k % 8]!));
    }
    this.group.add(this.pedMesh, this.carMesh, this.lights);

    const tg = merge([boxG(2.5, 2.3, 6, 0, -2.5, 0, 0xd9593f), boxG(2.54, 0.9, 5.5, 0, -2.2, 0, 0x1d3a42), boxG(2.2, 0.9, 6.04, 0, -2.2, 0, 0x1d3a42), boxG(2.56, 0.16, 6.05, 0, -3.1, 0, 0xf0e4c8), boxG(2.7, 0.18, 6.3, 0, -1.3, 0, 0xf0e4c8), boxG(0.16, 1.4, 0.16, 0, -0.6, 1.6, 0x24474d), boxG(0.16, 1.4, 0.16, 0, -0.6, -1.6, 0x24474d), cylG(0.22, 0.22, 0.2, 0, 0, 0, 0x24474d, 10)]);
    const tm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 });
    for (const t of TRAMS) for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(tg, tm);
      m.castShadow = true;
      this.group.add(m);
      this.trams.push({ m, t, s: t.from + ((t.to - t.from) * (k + 0.5)) / 3, dir: k % 2 ? 1 : -1 });
    }
    const hull = new THREE.Shape([new THREE.Vector2(-2.2, -7), new THREE.Vector2(-2.4, 4), new THREE.Vector2(0, 9), new THREE.Vector2(2.4, 4), new THREE.Vector2(2.2, -7)]);
    const bg = merge([tint(new THREE.ExtrudeGeometry(hull, { depth: 1.5, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 1.5, 0), 0x27566b), boxG(3.4, 1.9, 6, 0, 2.4, -1.5, 0xf0ece0), boxG(3.45, 0.7, 5.5, 0, 2.7, -1.5, 0x1d3a42), boxG(3.8, 0.16, 6.6, 0, 3.4, -1.5, 0xe5533d), cylG(0.35, 0.3, 1.4, 0, 4.1, -3, 0xf2b21b, 10)]);
    for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(bg, tm); m.castShadow = true; this.group.add(m); this.boats.push({ m, s: 200 + k * 280, dir: k % 2 ? 1 : -1 }); }
  }

  private spawnPed(p: Ped, f: V3, first: boolean): void {
    const a = this.rnd.range(0, 6.28);
    const r = first ? this.rnd.range(5, 170) : this.rnd.range(120, 170);
    p.i = Math.floor((f.x + Math.cos(a) * r) / PITCH);
    p.j = Math.floor((f.z + Math.sin(a) * r) / PITCH);
    p.on = p.i >= 0 && p.j >= 0 && p.i < COLS && p.j < ROWS && p.i !== CANAL_COL;
    p.u = this.rnd.range(0, PERIM);
    p.mode = 0;
    p.dir = this.rnd.sign();
    p.phase = this.rnd.range(0, 6);
  }
  private roadOk(ax: 0 | 1, line: number, s: number): boolean {
    // ax 0 runs along z at x = line; ax 1 runs along x at z = line and may cross the canal only on bridges.
    const n = Math.round(line / PITCH);
    if (ax === 0) return n >= 0 && n <= COLS && s >= -8 && s <= DEPTH + 8;
    return n >= 0 && n <= ROWS && s >= -8 && s <= COLS * PITCH + 8 && (BRIDGE_ROADS.includes(n) || !(s > CANAL_COL * PITCH + 4 && s < (CANAL_COL + 1) * PITCH - 4));
  }
  private spawnCar(c: Car, f: V3, first: boolean): void {
    for (let tries = 0; tries < 6; tries++) {
      const a = this.rnd.range(0, 6.28);
      const r = first ? this.rnd.range(20, 220) : this.rnd.range(170, 230);
      c.ax = this.rnd.chance() ? 0 : 1;
      const x = f.x + Math.cos(a) * r;
      const z = f.z + Math.sin(a) * r;
      c.line = Math.round((c.ax ? z : x) / PITCH) * PITCH;
      c.s = c.ax ? x : z;
      if (Math.abs(c.s - Math.round(c.s / PITCH) * PITCH) < 14) c.s += 28;
      c.dir = this.rnd.sign();
      c.turn = null;
      c.decided = -1;
      c.v = 8;
      c.on = this.roadOk(c.ax, c.line, c.s);
      if (c.on) return;
    }
  }

  update(dt: number, f: V3, playerSpeed: number, onGround: boolean, first = false): void {
    this.time += dt;
    const outside = f.x < 2000;
    this.group.visible = outside;
    if (!outside) return;
    const o = this.o;
    const st = this.pedState.array as Float32Array;
    this.peds.forEach((p, k) => {
      const dp = Math.hypot(p.x - f.x, p.z - f.z);
      if (first || !p.on || dp > 178) { this.spawnPed(p, f, first); }
      if (!p.on) { o.position.set(0, -60, 0); o.updateMatrix(); this.pedMesh.setMatrixAt(k, o.matrix); return; }
      let run = 1;
      p.t -= dt;
      const dd = this.danger ? Math.hypot(p.x - this.danger.x, p.z - this.danger.z) : 999;
      if (dd < 32) { run = 3.4; p.mode = 2; p.t = 2; }
      else if (dp < 15 && Math.abs(f.y) < 14 && p.t < 0) {
        // Reputation decides whether people stop, stare or cheer.
        const r = this.rnd.next();
        p.mode = r < 0.14 + this.rank * 0.2 ? 1 : 0;
        p.t = 2.4;
      } else if (p.t < 0) p.mode = 0;
      const near = onGround && dp < 2.4 && playerSpeed > 5;
      const stop = p.mode === 1;
      if (!stop) p.u += p.dir * p.sp * run * dt;
      const q = around(p.i, p.j, p.u, p.off - (near ? 1 : 0));
      p.x += (q.x - p.x) * Math.min(1, dt * 6 + (Math.abs(q.x - p.x) > 5 || first ? 1 : 0));
      p.z += (q.z - p.z) * Math.min(1, dt * 6 + (Math.abs(q.z - p.z) > 5 || first ? 1 : 0));
      const h = stop ? Math.atan2(f.x - p.x, f.z - p.z) : q.h + (p.dir < 0 ? Math.PI : 0);
      p.heading += Math.atan2(Math.sin(h - p.heading), Math.cos(h - p.heading)) * Math.min(1, dt * 7);
      p.phase += stop ? 0 : p.sp * run * dt * 3.6;
      o.position.set(p.x, 0, p.z);
      o.rotation.set(run > 2 ? 0.15 : 0, p.heading, 0);
      const s = 0.9 + ((k * 7) % 10) * 0.018;
      o.scale.set(s, s, s);
      o.updateMatrix();
      this.pedMesh.setMatrixAt(k, o.matrix);
      st[k * 3] = p.phase;
      st[k * 3 + 1] = p.mode;
      st[k * 3 + 2] = stop ? 0 : run > 2 ? 0.95 : 0.5;
    });
    this.pedMesh.instanceMatrix.needsUpdate = true;
    this.pedState.needsUpdate = true;
    this.drive(dt, f, first);
    for (const t of this.trams) {
      t.s += t.dir * 9 * dt;
      if (t.s > t.t.to - 12) t.dir = -1;
      if (t.s < t.t.from + 12) t.dir = 1;
      const u = ((((t.s - 50) % (PITCH * 2)) + PITCH * 2) % (PITCH * 2)) / (PITCH * 2);
      const y = TRAM_Y + 1.1 - Math.sin(u * Math.PI) * 1.6;
      const off = t.dir * 3;
      if (t.t.axis === 'z') { t.m.position.set(t.t.at + off, y, t.s); t.m.rotation.y = 0; } else { t.m.position.set(t.s, y, t.t.at + off); t.m.rotation.y = Math.PI / 2; }
      t.m.rotation.x = Math.sin(this.time * 1.2 + t.s * 0.01) * 0.012;
    }
    for (const b of this.boats) {
      b.s += b.dir * 6 * dt;
      if (b.s > 980) b.dir = -1;
      if (b.s < 20) b.dir = 1;
      b.m.position.set(CANAL_COL * PITCH + 42 + b.dir * 12, WATER_Y + 0.1 + Math.sin(this.time * 1.3 + b.s * 0.05) * 0.14, b.s);
      b.m.rotation.set(Math.sin(this.time + b.s * 0.02) * 0.02, b.dir > 0 ? 0 : Math.PI, Math.sin(this.time * 0.9) * 0.03);
    }
  }

  private drive(dt: number, f: V3, first: boolean): void {
    const nsGreen = Math.floor(this.time / 9) % 2 === 0;
    const lanes = new Map<string, Car[]>();
    for (const c of this.cars) if (c.on && !c.turn) { const k = `${c.ax}|${c.line}|${c.dir}`; (lanes.get(k) ?? lanes.set(k, []).get(k)!).push(c); }
    const o = this.o;
    this.cars.forEach((c, k) => {
      if (first || !c.on || Math.hypot(c.x - f.x, c.z - f.z) > 250) { this.spawnCar(c, f, first); if (!c.on) { o.position.set(0, -60, 0); o.updateMatrix(); this.carMesh.setMatrixAt(k, o.matrix); this.lights.setMatrixAt(k, o.matrix); return; } }
      if (c.turn) {
        const t = c.turn;
        t.t += (Math.max(4, c.v) * dt) / t.len;
        const u = Math.min(1, t.t);
        const q = 1 - u;
        c.x = q * q * t.x0 + 2 * q * u * t.cx + u * u * t.x1;
        c.z = q * q * t.z0 + 2 * q * u * t.cz + u * u * t.z1;
        const dx = 2 * q * (t.cx - t.x0) + 2 * u * (t.x1 - t.cx);
        const dz = 2 * q * (t.cz - t.z0) + 2 * u * (t.z1 - t.cz);
        if (Math.hypot(dx, dz) > 0.01) c.h = Math.atan2(dx, dz);
        c.v += (6 - c.v) * dt * 2;
        if (u >= 1) { Object.assign(c, t.next); c.turn = null; c.decided = Math.round(c.s / PITCH); }
      } else {
        let want = 12;
        const node = c.dir > 0 ? Math.ceil((c.s - 9) / PITCH) : Math.floor((c.s + 9) / PITCH);
        const gap = (node * PITCH - c.s) * c.dir;
        const green = c.ax === 0 ? nsGreen : !nsGreen;
        if (!green && gap > 10.5 && gap < 26) want = Math.min(want, (gap - 11.5) * 1.1);
        for (const e of lanes.get(`${c.ax}|${c.line}|${c.dir}`) ?? []) { const d = (e.s - c.s) * c.dir; if (e !== c && d > 0 && d < 17) want = Math.min(want, (d - 6.5) * 1.2); }
        const px = f.x - c.x;
        const pz = f.z - c.z;
        const fwd = c.ax ? px * c.dir : pz * c.dir;
        if (f.y < 2 && fwd > 0 && fwd < 12 && Math.abs(c.ax ? pz : px) < 1.8) want = 0;
        want = Math.max(0, want);
        c.v += Math.max(-22 * dt, Math.min(5 * dt, want - c.v));
        c.s += c.dir * Math.max(0, c.v) * dt;
        const lane = c.ax ? c.line + c.dir * 3 : c.line - c.dir * 3;
        c.x = c.ax ? c.s : lane;
        c.z = c.ax ? lane : c.s;
        const h = c.ax ? (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : c.dir > 0 ? 0 : Math.PI;
        c.h += Math.atan2(Math.sin(h - c.h), Math.cos(h - c.h)) * Math.min(1, dt * 10 + (first ? 1 : 0));
        if (gap < 7 && gap > 0 && c.decided !== node) this.junction(c, node);
      }
      o.position.set(c.x, 0, c.z);
      o.rotation.set(0, c.h, 0);
      o.scale.set(1, 1, 1);
      o.updateMatrix();
      this.carMesh.setMatrixAt(k, o.matrix);
      this.lights.setMatrixAt(k, o.matrix);
    });
    this.carMesh.instanceMatrix.needsUpdate = true;
    this.lights.instanceMatrix.needsUpdate = true;
  }

  private junction(c: Car, node: number): void {
    c.decided = node;
    const cross = node * PITCH;
    const opts: { ax: 0 | 1; dir: 1 | -1 }[] = [];
    if (this.roadOk(c.ax, c.line, cross + c.dir * 40)) opts.push({ ax: c.ax, dir: c.dir }, { ax: c.ax, dir: c.dir });
    const other = c.ax ? 0 : 1;
    for (const d of [1, -1] as const) if (this.roadOk(other, cross, c.line + d * 40)) opts.push({ ax: other, dir: d });
    if (!opts.length) { c.on = false; return; }
    const p = this.rnd.pick(opts);
    if (p.ax === c.ax) return;
    const s1 = c.line + p.dir * 9;
    const lane = p.ax ? cross + p.dir * 3 : cross - p.dir * 3;
    const x1 = p.ax ? s1 : lane;
    const z1 = p.ax ? lane : s1;
    const cx = c.ax ? x1 : c.x;
    const cz = c.ax ? c.z : z1;
    c.turn = { x0: c.x, z0: c.z, x1, z1, cx, cz, t: 0, len: Math.hypot(x1 - c.x, z1 - c.z) * 1.1, next: { ax: p.ax, line: cross, dir: p.dir, s: s1 } };
  }

  /** The nearest pedestrian, for speech bubbles. */
  nearest(f: V3, r: number): Ped | null {
    let best: Ped | null = null;
    let d = r;
    for (const p of this.peds) if (p.on) { const q = Math.hypot(p.x - f.x, p.z - f.z); if (q < d) { d = q; best = p; } }
    return best;
  }
}
export const isPlaza = (x: number, z: number) => 'myfegb'.includes(cellAt(x, z));
