/** Articulated characters built from code, plus the procedural poses that move them. */
import * as THREE from 'three';
import { boxG, cylG, merge, tint } from './city';
import type { Mood } from '../content/types';

export type Joint = 'hips' | 'spine' | 'chest' | 'neck' | 'head' | 'shL' | 'shR' | 'elL' | 'elR' | 'haL' | 'haR' | 'hipL' | 'hipR' | 'knL' | 'knR' | 'ftL' | 'ftR';
type Pose = Partial<Record<Joint, [number, number, number]>> & { y?: number; pitch?: number; roll?: number };

export interface Look {
  skin: number; hair: number; style: 'short' | 'bun' | 'braids' | 'bald' | 'bob' | 'cap' | 'hood' | 'helmet' | 'curls' | 'band';
  top: number; trim: number; leg: number; shoe?: number;
  coat?: number; tail?: number; glow?: number; metal?: number; plate?: boolean; visor?: boolean; kite?: boolean;
  scarf?: number; beard?: number; glasses?: boolean; headset?: boolean; scale?: number; bulk?: number; age?: number;
  gear?: 'hook' | 'horns' | 'wings' | 'tank' | 'rig' | 'coil' | 'bolt' | 'baton' | 'apron' | 'reel';
}

/** A rounded limb or torso: radii listed from top to bottom, squashed front to back. */
function lathe(radii: [number, number][], color: number, depth = 1, seg = 14): THREE.BufferGeometry {
  return tint(new THREE.LatheGeometry(radii.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.001), y)).reverse(), seg).scale(1, 1, depth), color);
}
const ball = (r: number, x: number, y: number, z: number, c: number, sx = 1, sy = 1, sz = 1) => tint(new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z), c);
const shade = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();

export class Rig {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly j = {} as Record<Joint, THREE.Group>;
  readonly mats: THREE.MeshStandardMaterial[] = [];
  phase = 0;
  time = Math.random() * 10;
  mood: Mood = 'calm';
  talking = false;
  /** Overall playback of a one-shot action, 0..1, or -1. */
  action: { name: string; t: number; len: number } | null = null;
  private readonly tails: THREE.Group[] = [];
  private readonly lids: THREE.Mesh[] = [];
  private readonly brows: THREE.Mesh[] = [];
  private mouth: THREE.Mesh | null = null;
  private kite: THREE.Mesh | null = null;
  private kiteAmt = 0;
  private flash = 0;
  private tailV = 0;
  private tailA = 0;
  private readonly cur: Record<string, number> = {};
  readonly height: number;

  constructor(readonly look: Look) {
    const L = look;
    const b = L.bulk ?? 1;
    const s = L.scale ?? 1;
    this.height = 1.8 * s;
    const cloth = this.mat({ roughness: L.metal ? 0.42 : 0.82, metalness: L.metal ?? 0 });
    const metal = this.mat({ roughness: 0.32, metalness: 0.75 });
    const glow = this.mat({ roughness: 0.3, emissive: new THREE.Color(L.glow ?? 0xffffff), emissiveIntensity: 1.6 });
    const grp = (name: Joint, parent: THREE.Object3D, x: number, y: number, z = 0) => { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); parent.add(g); this.j[name] = g; return g; };
    const put = (g: THREE.Object3D, parts: THREE.BufferGeometry[], m: THREE.Material = cloth) => { if (!parts.length) return null; const mesh = new THREE.Mesh(merge(parts), m); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh; };
    this.root.add(this.body);
    this.body.scale.setScalar(s);
    const top = L.coat ?? L.top;
    const boot = L.shoe ?? 0x2a2422;

    const hips = grp('hips', this.body, 0, 0.94);
    put(hips, [lathe([[0.155 * b, 0.12], [0.17 * b, 0], [0.165 * b, -0.1], [0.08, -0.16]], L.leg, 0.78), boxG(0.33 * b, 0.05, 0.25 * b, 0, 0.09, 0, L.trim)]);
    const spine = grp('spine', hips, 0, 0.1);
    put(spine, [lathe([[0.17 * b, 0.2], [0.15 * b, 0.08], [0.155 * b, -0.02]], top, 0.72)]);
    const chest = grp('chest', spine, 0, 0.16);
    const cp = [lathe([[0.055, 0.35], [0.12 * b, 0.32], [0.195 * b, 0.25], [0.205 * b, 0.14], [0.17 * b, 0.0]], top, 0.66)];
    // Lapels, placket, pockets: enough secondary shape to catch light.
    if (L.coat !== undefined) {
      cp.push(boxG(0.035, 0.3, 0.02, 0.045, 0.14, 0.128 * b, L.trim), boxG(0.13 * b, 0.05, 0.03, 0, 0.3, 0.085 * b, shade(top, 0.75)));
      for (let k = 0; k < 3; k++) cp.push(cylG(0.016, 0.016, 0.02, 0, 0, 0, 0xc99a4a, 8).rotateX(Math.PI / 2).translate(0.075, 0.05 + k * 0.085, 0.137 * b));
    } else cp.push(boxG(0.012, 0.26, 0.012, 0, 0.14, 0.137 * b, shade(top, 0.7)));
    if (L.visor) cp.push(boxG(0.34 * b, 0.055, 0.02, 0, 0.1, 0.13 * b, L.trim), boxG(0.36 * b, 0.05, 0.2, 0, 0.1, -0.03, L.trim));
    if (L.plate) cp.push(boxG(0.2, 0.17, 0.05, 0, 0.18, 0.125 * b, L.trim));
    if (L.gear === 'apron') cp.push(boxG(0.3 * b, 0.42, 0.03, 0, 0.0, 0.15 * b, 0x4a3b30), boxG(0.04, 0.2, 0.25 * b, 0.12, 0.28, 0, 0x4a3b30), boxG(0.04, 0.2, 0.25 * b, -0.12, 0.28, 0, 0x4a3b30));
    if (L.scarf !== undefined) cp.push(tint(new THREE.TorusGeometry(0.085, 0.038, 8, 16).rotateX(Math.PI / 2).translate(0, 0.35, 0.005), L.scarf), boxG(0.075, 0.24, 0.03, -0.05, 0.22, 0.135 * b, L.scarf));
    put(chest, cp);
    // Coat tails: panels hinged at the waist so that they can lag behind the body.
    if (L.tail) for (const [x, z, r] of [[-0.09, -0.1, 0], [0.09, -0.1, 0], [-0.165, 0.0, 1.35], [0.165, 0.0, -1.35]] as const) {
      const t = new THREE.Group();
      t.position.set(x * b, 0.1, z * b);
      t.rotation.y = r;
      const len = 0.42 * L.tail;
      put(t, [boxG(0.2 * b, len * 0.55, 0.022, 0, -len * 0.27, 0, top), boxG(0.23 * b, len * 0.5, 0.022, 0, -len * 0.74, -0.008, top), boxG(0.235 * b, 0.035, 0.028, 0, -len * 0.97, -0.008, L.trim)]);
      hips.add(t);
      this.tails.push(t);
    }

    const neck = grp('neck', chest, 0, 0.34);
    put(neck, [cylG(0.055, 0.05, 0.1, 0, 0.03, 0, L.skin, 10)]);
    const head = grp('head', neck, 0, 0.08);
    this.face(head, put, metal, glow);

    for (const [side, sx] of [['L', 1], ['R', -1]] as const) {
      const sh = grp(`sh${side}`, chest, sx * 0.205 * b, 0.27);
      const sleeve = top;
      const parts = [ball(0.075 * b, 0, 0, 0, sleeve), lathe([[0.066 * b, 0], [0.062 * b, -0.12], [0.05 * b, -0.28]], sleeve)];
      if (L.plate) parts.push(ball(0.098 * b, 0, 0.02, 0, L.trim, 1, 0.75, 1));
      put(sh, parts);
      const el = grp(`el${side}`, sh, 0, -0.28);
      const fp = [ball(0.05 * b, 0, 0, 0, sleeve), lathe([[0.05 * b, 0], [0.053 * b, -0.07], [0.042 * b, -0.24]], sleeve), cylG(0.05 * b, 0.05 * b, 0.05, 0, -0.22, 0, L.trim, 12)];
      put(el, fp);
      const ha = grp(`ha${side}`, el, 0, -0.26);
      const glove = L.visor || L.plate ? shade(L.leg, 0.8) : L.skin;
      put(ha, [boxG(0.05, 0.085, 0.08, 0, -0.035, 0, glove), boxG(0.042, 0.06, 0.076, 0, -0.095, 0.008, glove), boxG(0.03, 0.055, 0.03, 0, -0.035, 0.05, glove)]);
      if (L.visor || L.gear === 'reel') {
        put(el, [cylG(0.045, 0.045, 0.05, 0, 0, 0, 0xc99a4a, 14).rotateZ(Math.PI / 2).translate(sx * 0.07, -0.13, 0)], metal);
        put(el, [cylG(0.025, 0.025, 0.056, 0, 0, 0, 0xffffff, 10).rotateZ(Math.PI / 2).translate(sx * 0.075, -0.13, 0)], glow);
      }
      const hp = grp(`hip${side}`, hips, sx * 0.09 * b, -0.06);
      put(hp, [ball(0.088 * b, 0, 0, 0, L.leg), lathe([[0.088 * b, 0.01], [0.085 * b, -0.14], [0.06 * b, -0.42]], L.leg)]);
      const kn = grp(`kn${side}`, hp, 0, -0.42);
      put(kn, [ball(0.06 * b, 0, 0, 0, L.leg), lathe([[0.06 * b, 0], [0.066 * b, -0.1], [0.046 * b, -0.36]], L.leg), lathe([[0.075 * b, -0.17], [0.068 * b, -0.24], [0.058 * b, -0.4]], boot)]);
      const ft = grp(`ft${side}`, kn, 0, -0.4);
      put(ft, [ball(0.055 * b, 0, 0, 0, boot), boxG(0.095, 0.07, 0.15, 0, -0.025, 0.03, boot), ball(0.05, 0, -0.02, 0.125, boot, 0.98, 0.8, 1.2), boxG(0.1, 0.025, 0.26, 0, -0.062, 0.05, shade(boot, 0.6))]);
    }
    this.gear(chest, put, metal, glow);
    if (L.kite || L.gear === 'wings') this.makeKite();
  }

  private mat(p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...p });
    this.mats.push(m);
    return m;
  }

  private face(head: THREE.Group, put: (g: THREE.Object3D, p: THREE.BufferGeometry[], m?: THREE.Material) => THREE.Mesh | null, metal: THREE.Material, glow: THREE.Material): void {
    const L = this.look;
    const skull = [ball(0.105, 0, 0.115, -0.005, L.skin, 0.9, 1.08, 1), ball(0.08, 0, 0.055, 0.025, L.skin, 0.88, 0.85, 0.95), ball(0.018, 0, 0.09, 0.108, shade(L.skin, 0.96), 0.9, 1.4, 1), ball(0.022, 0.095, 0.1, 0, L.skin, 0.5, 1.2, 0.9), ball(0.022, -0.095, 0.1, 0, L.skin, 0.5, 1.2, 0.9)];
    const h = L.hair;
    const st = L.style;
    if (st === 'short' || st === 'band') for (let k = 0; k < 26; k++) { const a = k * 2.4; const r = Math.sqrt(k / 26); skull.push(ball(0.036, Math.cos(a) * r * 0.088, 0.225 - r * r * 0.095, Math.sin(a) * r * 0.095 - 0.012, h)); }
    if (st === 'curls') for (let k = 0; k < 46; k++) { const a = k * 2.4; const u = k / 46; const y = 0.25 - u * 0.25; const r = 0.05 + 0.085 * Math.sin(Math.min(1, u * 1.5 + 0.12) * Math.PI * 0.62); const z = Math.sin(a) * r; if (z > 0.045 && y < 0.17) continue; skull.push(ball(0.041, Math.cos(a) * r, y, z - 0.018, h)); }
    if (st === 'bob' || st === 'bun' || st === 'braids') skull.push(ball(0.113, 0, 0.13, -0.018, h, 0.95, 1.04, 1));
    if (st === 'bob') skull.push(ball(0.115, 0, 0.06, -0.035, h, 1.02, 1.05, 0.8));
    if (st === 'bun') skull.push(ball(0.05, 0, 0.215, -0.085, h));
    if (st === 'braids') for (let k = 0; k < 7; k++) { const a = Math.PI + (k / 6) * Math.PI; for (let n = 0; n < 5; n++) skull.push(ball(0.021 - n * 0.0012, Math.cos(a) * 0.09, 0.09 - n * 0.036, Math.sin(a) * 0.09 - 0.01, h)); }
    if (st === 'cap') skull.push(ball(0.118, 0, 0.155, -0.01, h, 1, 0.72, 1.08), boxG(0.16, 0.014, 0.09, 0, 0.165, 0.115, shade(h, 0.8)));
    if (st === 'band') skull.push(boxG(0.17, 0.07, 0.05, 0, 0.045, 0.085, L.trim), cylG(0.1, 0.1, 0.035, 0, 0.165, 0, L.trim, 16));
    if (L.beard !== undefined) skull.push(ball(0.074, 0, 0.026, 0.036, L.beard, 0.95, 0.72, 0.95));
    if (L.style === 'hood') {
      const hood = new THREE.SphereGeometry(0.145, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.74);
      const p = hood.attributes.position!;
      for (let i = 0; i < p.count; i++) { const z = p.getZ(i); const y = p.getY(i); if (z > 0.06) p.setZ(i, 0.06 + (z - 0.06) * 0.25); if (y < -0.02) p.setY(i, y * 1.5); if (z < -0.05) p.setZ(i, z * 1.1); }
      hood.computeVertexNormals();
      skull.push(tint(hood.translate(0, 0.125, -0.015), L.coat ?? L.top), tint(new THREE.TorusGeometry(0.112, 0.014, 8, 22).scale(0.98, 1.18, 1).translate(0, 0.112, 0.055), L.trim), boxG(0.15, 0.06, 0.045, 0, 0.034, 0.083, shade(L.leg, 0.9)));
    }
    if (L.style === 'helmet') skull.push(tint(new THREE.SphereGeometry(0.17, 20, 16).translate(0, 0.12, 0), 0xb8863c), cylG(0.15, 0.17, 0.05, 0, -0.02, 0, 0x7d5a28, 18));
    put(head, skull, L.style === 'helmet' ? metal : undefined);
    if (L.visor && L.style !== 'hood') put(head, [boxG(0.13, 0.05, 0.05, 0, 0.034, 0.085, shade(L.leg, 0.9)), cylG(0.108, 0.108, 0.026, 0, 0.125, -0.002, 0x2a2422, 18)]);
    if (L.visor) {
      // One wide lifeboat lens with a brass rim.
      const lens = (r: number, d: number, c: number) => tint(new THREE.CylinderGeometry(r, r, d, 20).rotateX(Math.PI / 2).scale(1.75, 0.82, 1), c);
      put(head, [lens(0.049, 0.035, 0xc99a4a).translate(0, 0.118, 0.1)], metal);
      put(head, [lens(0.04, 0.042, 0xffffff).translate(0, 0.118, 0.101)], glow);
      return;
    }
    if (L.style === 'helmet') { put(head, [cylG(0.075, 0.075, 0.03, 0, 0, 0, 0xffffff, 18).rotateX(Math.PI / 2).translate(0, 0.13, 0.16)], glow); return; }
    const eyes: THREE.BufferGeometry[] = [];
    for (const x of [-0.038, 0.038]) eyes.push(ball(0.0185, x, 0.118, 0.086, 0xf6f2ea, 1.1, 0.85, 0.7), ball(0.0095, x, 0.118, 0.0965, 0x3a2416, 1, 1, 0.5), ball(0.0045, x, 0.118, 0.1005, 0x0a0808));
    put(head, eyes, this.mat({ roughness: 0.2 }));
    const skinM = this.mat({ roughness: 0.65 });
    for (const x of [-0.038, 0.038]) {
      const lid = new THREE.Mesh(tint(new THREE.SphereGeometry(0.0215, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, 0.95, 0.8), shade(L.skin, 0.9)), skinM);
      lid.position.set(x, 0.118, 0.086);
      head.add(lid);
      this.lids.push(lid);
      const brow = new THREE.Mesh(boxG(0.044, 0.009, 0.014, 0, 0, 0, L.style === 'cap' || L.style === 'bald' ? L.beard ?? 0x777777 : shade(h, 0.8)), skinM);
      brow.position.set(x, 0.15, 0.1);
      head.add(brow);
      this.brows.push(brow);
    }
    this.mouth = new THREE.Mesh(ball(0.02, 0, 0, 0, 0x6e2f2a, 1.25, 0.28, 0.5), skinM);
    this.mouth.position.set(0, 0.043, 0.095);
    head.add(this.mouth);
    if (L.glasses) put(head, [-0.038, 0.038].map((x) => tint(new THREE.TorusGeometry(0.027, 0.0035, 6, 18).translate(x, 0.117, 0.108), 0x2a2422)).concat(boxG(0.02, 0.004, 0.004, 0, 0.122, 0.112, 0x2a2422)));
    if (L.headset) put(head, [tint(new THREE.TorusGeometry(0.112, 0.008, 6, 20, Math.PI).translate(0, 0.12, 0), 0x222222), cylG(0.034, 0.034, 0.026, 0, 0, 0, 0x222222, 14).rotateZ(Math.PI / 2).translate(0.106, 0.1, 0), boxG(0.008, 0.008, 0.1, 0.09, 0.05, 0.06, 0x222222)]);
  }

  private gear(chest: THREE.Group, put: (g: THREE.Object3D, p: THREE.BufferGeometry[], m?: THREE.Material) => THREE.Mesh | null, metal: THREE.Material, glow: THREE.Material): void {
    const g = this.look.gear;
    if (this.look.visor) {
      // The harness: a line reel across the shoulders, with the folded kite spars under it.
      put(chest, [cylG(0.075, 0.075, 0.2, 0, 0, 0, 0xc99a4a, 16).rotateZ(Math.PI / 2).translate(0, 0.2, -0.17), cylG(0.095, 0.095, 0.025, 0, 0, 0, 0x8a6a34, 16).rotateZ(Math.PI / 2).translate(0.11, 0.2, -0.17), cylG(0.095, 0.095, 0.025, 0, 0, 0, 0x8a6a34, 16).rotateZ(Math.PI / 2).translate(-0.11, 0.2, -0.17)], metal);
      put(chest, [boxG(0.03, 0.4, 0.03, 0.06, 0.0, -0.15, 0xe5533d), boxG(0.03, 0.4, 0.03, -0.06, 0.0, -0.15, 0xe5533d)]);
    }
    if (g === 'hook') { put(this.j.haR, [boxG(0.13, 0.3, 0.13, 0, 0.05, 0, 0xe0982a), tint(new THREE.TorusGeometry(0.16, 0.04, 8, 18, Math.PI * 1.45).rotateY(Math.PI / 2).rotateX(1.2).translate(0, -0.26, 0), 0x9aa3a0)], metal); }
    if (g === 'horns') { const p: THREE.BufferGeometry[] = []; for (const [x, y, r] of [[-0.28, 0.42, 0.5], [0, 0.6, 0], [0.28, 0.42, -0.5]] as const) p.push(cylG(0.03, 0.17, 0.36, 0, 0.18, 0, 0xc99a4a, 16).rotateX(0.9).rotateZ(r).translate(x, y - 0.1, -0.14)); put(chest, p, metal); }
    if (g === 'tank') { put(chest, [cylG(0.13, 0.13, 0.48, -0.11, 0.1, -0.25, 0xa8623a, 14), cylG(0.13, 0.13, 0.48, 0.11, 0.1, -0.25, 0xa8623a, 14)], metal); put(chest, [cylG(0.05, 0.05, 0.05, 0, 0.32, -0.34, 0xffffff, 12)], glow); }
    if (g === 'coil') { put(chest, [cylG(0.09, 0.09, 0.34, 0, 0.14, -0.2, 0x3a4448, 12)], metal); put(chest, [0, 1, 2].map((k) => tint(new THREE.TorusGeometry(0.105, 0.016, 6, 16).rotateX(Math.PI / 2).translate(0, 0.04 + k * 0.1, -0.2), 0xffffff)), glow); put(this.j.haR, [cylG(0.02, 0.02, 0.4, 0, -0.2, 0.03, 0xffffff, 8)], glow); }
    if (g === 'bolt') put(this.j.haR, [boxG(0.05, 0.42, 0.07, 0, -0.18, 0.02, 0x5a4030), boxG(0.4, 0.03, 0.03, 0, -0.34, 0.02, 0x8a9490)]);
    if (g === 'baton') put(this.j.haR, [cylG(0.018, 0.022, 0.46, 0, -0.24, 0.02, 0x2a2422, 8)]);
    if (g === 'rig') {
      put(chest, [boxG(0.5, 0.08, 0.1, 0, 0.3, -0.2, 0x8a6a34), boxG(0.08, 0.7, 0.08, 0.22, 0.05, -0.22, 0x8a6a34), boxG(0.08, 0.7, 0.08, -0.22, 0.05, -0.22, 0x8a6a34), cylG(0.03, 0.01, 0.9, 0, 0.8, -0.22, 0xc99a4a, 8)], metal);
      put(chest, [cylG(0.045, 0.045, 0.6, 0.12, 0.42, -0.25, 0xffffff, 10), cylG(0.045, 0.045, 0.6, -0.12, 0.42, -0.25, 0xffffff, 10)], glow);
      for (const h of [this.j.elL, this.j.elR]) put(h, [boxG(0.13, 0.26, 0.13, 0, -0.12, 0, 0x8a6a34)], metal);
    }
  }

  private makeKite(): void {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 9), 3));
    const col = new THREE.Color(this.look.gear === 'wings' ? 0xf3efe2 : this.look.trim === 0xf3efe2 ? 0xe5533d : this.look.trim);
    this.kite = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: 0.75, flatShading: true, emissive: col, emissiveIntensity: 0.12 }));
    this.kite.castShadow = true;
    this.kite.visible = false;
    this.kite.frustumCulled = false;
    this.body.add(this.kite);
  }
  private updateKite(): void {
    if (!this.kite) return;
    this.kite.visible = this.kiteAmt > 0.03;
    if (!this.kite.visible) return;
    const k = this.kiteAmt;
    this.root.updateWorldMatrix(true, true);
    const p = this.kite.geometry.attributes.position as THREE.BufferAttribute;
    let n = 0;
    const local = (o: THREE.Object3D, y = 0) => this.kite!.worldToLocal(o.localToWorld(new THREE.Vector3(0, y, -0.12)));
    const nape = local(this.j.chest, 0.3);
    const seat = local(this.j.hips, -0.1);
    const foot = local(this.j.knL, -0.3).add(local(this.j.knR, -0.3)).multiplyScalar(0.5);
    const mid = nape.clone().lerp(seat, 0.5);
    const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => { for (const v of [a, b, c]) p.setXYZ(n++, v.x, v.y, v.z); };
    for (const s of ['L', 'R'] as const) {
      const hand = local(this.j[`ha${s}`], -0.04);
      const el = local(this.j[`el${s}`]);
      const tip = hand.clone().add(hand.clone().sub(mid).multiplyScalar(0.55 * k));
      const back = seat.clone().lerp(hand, 0.62 * k).add(new THREE.Vector3(0, -0.28 * k, -0.05));
      tri(nape, el, mid);
      tri(el, tip, back);
      tri(el, back, mid);
      tri(mid, back, foot);
    }
    p.needsUpdate = true;
    this.kite.geometry.computeVertexNormals();
  }

  play(name: string, len = 0.45): void { this.action = { name, t: 0, len }; }
  hit(): void { this.flash = 1; }

  /** Advances the pose. `state` picks the base motion; `v` carries the numbers it needs. */
  update(dt: number, state: string, v: { speed?: number; vy?: number; swing?: number; side?: number; spin?: number; dir?: number } = {}): void {
    this.time += dt;
    const speed = v.speed ?? 0;
    if (state === 'move') this.phase += (dt * speed * Math.PI * 2) / (1.5 + Math.min(speed, 14) * 0.17) / this.look.scale!;
    const p = this.base(state, v);
    if (this.action) {
      this.action.t += dt / this.action.len;
      if (this.action.t >= 1) this.action = null;
      else this.overlay(p, this.action.name, this.action.t);
    }
    const rate = 1 - Math.exp(-(this.action ? 26 : 13) * dt);
    for (const n of Object.keys(this.j) as Joint[]) {
      const t = p[n] ?? [0, 0, 0];
      const r = this.j[n].rotation;
      r.x += (t[0] - r.x) * rate;
      r.y += (t[1] - r.y) * rate;
      r.z += (t[2] - r.z) * rate;
    }
    const ease = (k: string, to: number, rt = 11) => (this.cur[k] = (this.cur[k] ?? to) + (to - (this.cur[k] ?? to)) * (1 - Math.exp(-rt * dt)));
    this.j.hips.position.y = 0.94 + ease('y', p.y ?? 0, 16);
    // The whole body pitches about its middle while airborne.
    const pitch = ease('pitch', p.pitch ?? 0) + (v.spin ?? 0);
    const roll = ease('roll', p.roll ?? 0);
    this.body.rotation.set(pitch, 0, roll);
    const c = 1.0 * (this.look.scale ?? 1);
    this.body.position.set(Math.sin(roll) * c, c - Math.cos(pitch) * Math.cos(roll) * c, -Math.sin(pitch) * Math.cos(roll) * c);
    // Coat tails lag as a damped spring.
    const want = Math.min(1.5, speed * 0.055 + Math.max(0, -(v.vy ?? 0)) * 0.05);
    this.tailV += ((want - this.tailA) * 70 - this.tailV * 9) * dt;
    this.tailA += this.tailV * dt;
    this.tails.forEach((t, i) => { const w = Math.sin(this.time * (7 + speed * 0.3) + i * 1.7) * Math.min(0.22, 0.02 + speed * 0.012); if (i < 2) t.rotation.x = 0.12 + this.tailA + w; else { t.rotation.x = 0.1 + this.tailA * 0.35 + w; } });
    this.kiteAmt += ((state === 'glide' ? 1 : 0) - this.kiteAmt) * (1 - Math.exp(-9 * dt));
    this.updateKite();
    this.express(dt);
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 6); this.mats[0]!.emissive.setRGB(this.flash, this.flash * 0.85, this.flash * 0.6); }
  }

  private express(dt: number): void {
    if (!this.mouth) return;
    const blink = this.time % 3.7 < 0.13 ? 1 : 0;
    const m = this.mood;
    const lid = Math.max(blink, m === 'sad' ? 0.42 : m === 'angry' ? 0.35 : m === 'wry' ? 0.3 : m === 'worried' ? 0 : 0.18);
    this.lids.forEach((l) => { l.rotation.x += ((lid * 1.75 - 0.95) - l.rotation.x) * Math.min(1, dt * 30); });
    this.brows.forEach((b, i) => {
      const s = i ? -1 : 1;
      const [tilt, y] = m === 'angry' ? [-0.38, -0.007] : m === 'sad' ? [0.34, 0.003] : m === 'worried' ? [0.3, 0.011] : m === 'happy' ? [0.05, 0.009] : m === 'wry' ? [i ? 0.02 : -0.2, i ? 0.013 : 0] : [0, 0];
      b.rotation.z += (tilt * s - b.rotation.z) * Math.min(1, dt * 9);
      b.position.y += (0.15 + y - b.position.y) * Math.min(1, dt * 9);
    });
    const t = this.time;
    const open = this.talking ? 0.8 + 2.4 * Math.abs(Math.sin(t * 13) * Math.sin(t * 7.3 + 1)) : 0.8;
    const wide = m === 'happy' ? 1.35 : m === 'wry' ? 1.15 : m === 'sad' ? 0.8 : m === 'worried' ? 0.85 : 1;
    this.mouth.scale.set(wide, open, 1);
    this.mouth.rotation.z = m === 'wry' ? 0.14 : 0;
  }

  private base(state: string, v: { speed?: number; vy?: number; swing?: number; side?: number; dir?: number }): Pose {
    const t = this.time;
    const br = Math.sin(t * 1.7);
    const speed = v.speed ?? 0;
    const S = Math.sin(this.phase);
    const C = Math.cos(this.phase);
    switch (state) {
      case 'move': {
        const k = Math.min(1, speed / 9.5);
        const r = Math.min(1, speed / 14);
        const st = 0.42 + 0.62 * k;
        const knee = (s: number) => 0.12 + Math.max(0, s) * (0.7 + 1.25 * k);
        return {
          hips: [0, S * 0.1 * k, 0], spine: [0.05 + 0.18 * r, -S * 0.1, 0], chest: [0.05 + 0.1 * r, -S * 0.16 * k, 0], head: [-0.1 - 0.22 * r, S * 0.08, 0],
          hipL: [-S * st - 0.12 * k, 0, 0.02], hipR: [S * st - 0.12 * k, 0, -0.02], knL: [knee(C), 0, 0], knR: [knee(-C), 0, 0], ftL: [-0.1 + S * 0.25, 0, 0], ftR: [-0.1 - S * 0.25, 0, 0],
          shL: [S * (0.35 + 0.6 * k), 0, 0.12], shR: [-S * (0.35 + 0.6 * k), 0, -0.12], elL: [-0.25 - 1.25 * k, 0, 0], elR: [-0.25 - 1.25 * k, 0, 0], y: -0.03 - 0.05 * k + Math.abs(C) * 0.06 * (0.4 + k),
        };
      }
      case 'jump': { const u = (v.vy ?? 0) > 0; return u ? { spine: [0.1, 0, 0], head: [-0.25, 0, 0], shL: [-2.2, 0, 0.35], shR: [0.5, 0, -0.5], elL: [-0.4, 0, 0], elR: [-0.7, 0, 0], hipL: [-1.2, 0, 0.05], hipR: [0.25, 0, -0.05], knL: [1.5, 0, 0], knR: [0.5, 0, 0], pitch: 0.18 } : { spine: [0.12, 0, 0], head: [0.15, 0, 0], shL: [-0.6, 0, 1.15 + 0.12 * Math.sin(t * 9)], shR: [-0.6, 0, -1.15 - 0.12 * Math.sin(t * 9 + 1)], elL: [-0.5, 0, 0], elR: [-0.5, 0, 0], hipL: [-0.75, 0, 0.12], hipR: [-0.2, 0, -0.1], knL: [1.1, 0, 0], knR: [0.7, 0, 0], pitch: 0.22 }; }
      case 'dive': return { shL: [0.35, 0, 0.18], shR: [0.35, 0, -0.18], elL: [-0.1, 0, 0], elR: [-0.1, 0, 0], head: [-0.65, 0, 0], neck: [-0.25, 0, 0], hipL: [0.08 + 0.05 * Math.sin(t * 11), 0, 0.03], hipR: [0.08 - 0.05 * Math.sin(t * 11), 0, -0.03], knL: [0.18, 0, 0], knR: [0.3, 0, 0], ftL: [0.9, 0, 0], ftR: [0.9, 0, 0], pitch: 2.55 };
      case 'swing': {
        const a = v.swing ?? 0;
        const s = v.side ?? 1;
        const tuck = Math.max(0, 1 - Math.abs(a) * 1.6);
        const kick = Math.max(0, a);
        const arm: [number, number, number] = [-2.95, 0, 0];
        const free: [number, number, number] = [0.5 - kick * 1.4, 0, 0.55];
        return {
          pitch: -a * 0.75 + 0.15, roll: s * 0.18, spine: [0.1 - kick * 0.35, 0, 0], head: [-0.15 + a * 0.35, 0, 0],
          shL: s > 0 ? arm : free, shR: s > 0 ? [free[0], 0, -free[2]] : arm, elL: s > 0 ? [-0.12, 0, 0] : [-0.8, 0, 0], elR: s > 0 ? [-0.8, 0, 0] : [-0.12, 0, 0],
          hipL: [-0.5 - tuck * 0.9 - kick * 0.8, 0, 0.05], hipR: [0.15 - tuck * 0.8 - kick * 0.5, 0, -0.05], knL: [0.5 + tuck * 1.3 - kick * 0.3, 0, 0], knR: [0.9 + tuck * 0.8, 0, 0], ftL: [0.5, 0, 0], ftR: [0.5, 0, 0],
        };
      }
      case 'glide': { const w = Math.sin(t * 5) * 0.03; const b = (v.side ?? 0) * 0.45; return { pitch: 1.18, roll: -b, head: [-0.75, 0, 0], neck: [-0.25, 0, 0], shL: [-0.35, 0, 1.52 + w], shR: [-0.35, 0, -1.52 - w], elL: [-0.1, 0, 0], elR: [-0.1, 0, 0], hipL: [0.1, 0, 0.13], hipR: [0.1, 0, -0.13], knL: [0.15, 0, 0], knR: [0.15, 0, 0], ftL: [0.8, 0, 0], ftR: [0.8, 0, 0] }; }
      case 'zip': return { pitch: 1.05, head: [-0.8, 0, 0], shL: [-2.9, 0, 0.12], shR: [-2.9, 0, -0.12], elL: [-0.1, 0, 0], elR: [-0.1, 0, 0], hipL: [-0.9, 0, 0.05], hipR: [0.2, 0, 0], knL: [1.6, 0, 0], knR: [0.5, 0, 0], ftR: [0.7, 0, 0] };
      case 'wall': { const go = Math.min(1, speed / 6); const q = t * 11 * go; const a = Math.sin(q); return { pitch: 0.25, spine: [0.15, 0, 0], head: [-0.6, 0, 0], shL: [-2.3 - a * 0.5 * go, 0, 0.45], shR: [-2.3 + a * 0.5 * go, 0, -0.45], elL: [-0.7 + a * 0.4 * go, 0, 0], elR: [-0.7 - a * 0.4 * go, 0, 0], hipL: [-1.1 + a * 0.7 * go, 0, 0.45], hipR: [-1.1 - a * 0.7 * go, 0, -0.45], knL: [1.5 - a * 0.5 * go, 0, 0], knR: [1.5 + a * 0.5 * go, 0, 0], ftL: [0.4, 0, 0], ftR: [0.4, 0, 0] }; }
      case 'fight': return { y: -0.1 + 0.015 * Math.sin(t * 4), spine: [0.18, 0.25, 0], chest: [0.05, 0.15, 0], head: [-0.12, -0.35, 0], shL: [-0.95 + br * 0.04, 0.2, 0.15], shR: [-0.7 - br * 0.04, 0, -0.25], elL: [-1.55, 0, 0], elR: [-1.95, 0, 0], hipL: [-0.55, 0, 0.12], hipR: [0.2, 0, -0.16], knL: [0.65, 0, 0], knR: [0.5, 0, 0], ftL: [-0.1, 0, 0], ftR: [-0.4, 0, 0] };
      case 'crouch': return { y: -0.42, spine: [0.5, 0, 0], head: [-0.45, Math.sin(t * 0.8) * 0.4, 0], shL: [-0.5, 0, 0.35], shR: [-0.9, 0, -0.1], elL: [-0.6, 0, 0], elR: [-1.1, 0, 0], hipL: [-1.75, 0, 0.3], hipR: [-1.05, 0, -0.25], knL: [2.0, 0, 0], knR: [2.05, 0, 0], ftL: [-0.3, 0, 0], ftR: [0.5, 0, 0] };
      case 'down': return { pitch: -1.5, y: -0.05, shL: [-0.3, 0, 1.1], shR: [0.2, 0, -0.9], elL: [-0.5, 0, 0], hipL: [-0.15, 0, 0.2], hipR: [-0.3, 0, -0.1], knL: [0.6, 0, 0], head: [0.1, 0.5, 0] };
      case 'bound': return { pitch: -1.45, y: -0.05, shL: [0.15, 0, -0.08], shR: [0.15, 0, 0.08], elL: [-0.4, 0, 0], elR: [-0.4, 0, 0], hipL: [-0.3 + Math.sin(t * 9) * 0.12, 0, -0.04], hipR: [-0.3 + Math.sin(t * 9) * 0.12, 0, 0.04], knL: [0.5, 0, 0], knR: [0.5, 0, 0] };
      case 'stagger': return { spine: [-0.25 + Math.sin(t * 6) * 0.06, 0, Math.sin(t * 5) * 0.1], head: [0.35, 0.2, 0], shL: [-0.2, 0, 0.5], shR: [-0.1, 0, -0.6], elL: [-0.7, 0, 0], elR: [-0.4, 0, 0], hipL: [-0.4, 0, 0.1], hipR: [0.15, 0, -0.1], knL: [0.7, 0, 0], knR: [0.6, 0, 0], y: -0.1 };
      case 'cower': return { y: -0.36, spine: [0.7, 0, 0], head: [0.25, 0, 0], shL: [-2.1, 0, 0.5], shR: [-2.1, 0, -0.5], elL: [-1.9, 0, 0], elR: [-1.9, 0, 0], hipL: [-1.5, 0, 0.1], hipR: [-1.3, 0, -0.1], knL: [1.8, 0, 0], knR: [1.8, 0, 0] };
      case 'wave': return { shR: [-2.8, 0, -0.35 + Math.sin(t * 8) * 0.25], elR: [-0.4, 0, 0], shL: [0, 0, 0.1], elL: [-0.2, 0, 0], head: [-0.15, 0, 0] };
      case 'work': return { spine: [0.4, 0, 0], head: [0.1, 0, 0], shL: [-1.1 + Math.sin(t * 7) * 0.2, 0, 0.1], shR: [-1.1 - Math.sin(t * 7) * 0.2, 0, -0.1], elL: [-0.9, 0, 0], elR: [-0.9, 0, 0], hipL: [-0.4, 0, 0.1], hipR: [0.1, 0, -0.1], knL: [0.6, 0, 0], knR: [0.3, 0, 0], y: -0.08 };
      case 'talk': { const m = this.mood; const g = this.talking ? 1 : 0; const q = Math.sin(t * 2.3) * g; const e = Math.sin(t * 3.1 + 2) * g; return { hips: [0, 0, 0.03], spine: [m === 'sad' ? 0.14 : 0.02, 0, 0], chest: [br * 0.012, 0, -0.03], head: [(m === 'sad' ? 0.22 : 0) + e * 0.05, q * 0.09, m === 'wry' ? 0.11 : 0], shL: [-0.12 - Math.max(0, q) * 0.75, 0, 0.13], shR: [m === 'angry' ? -0.85 : -0.1 - Math.max(0, e) * 0.7, 0, -0.13], elL: [-0.3 - Math.max(0, q) * 1.0, 0, 0], elR: [m === 'angry' ? -1.2 : -0.3 - Math.max(0, e) * 1.0, 0, 0], hipL: [-0.05, 0, 0.04], hipR: [0.03, 0, -0.07], knL: [0.1, 0, 0], knR: [0.03, 0, 0] }; }
      default: { const lookA = Math.sin(t * 0.37) * 0.35; return { hips: [0, 0, Math.sin(t * 0.5) * 0.03], spine: [0.02, 0, 0], chest: [br * 0.018, 0, 0], head: [-0.02, lookA, 0], shL: [0.02 + br * 0.02, 0, 0.13], shR: [0.02 - br * 0.02, 0, -0.13], elL: [-0.22, 0, 0], elR: [-0.22, 0, 0], hipL: [-0.02, 0, 0.05], hipR: [0.02, 0, -0.05], knL: [0.05, 0, 0], knR: [0.05, 0, 0], y: br * 0.004 - 0.005 }; }
    }
  }

  /** One-shot actions: wind-up, strike, follow-through. */
  private overlay(p: Pose, name: string, t: number): void {
    const wind = Math.max(0, 1 - t / 0.28);
    const s = t < 0.22 ? 0 : t < 0.42 ? (t - 0.22) / 0.2 : Math.max(0, 1 - (t - 0.55) / 0.45);
    const h = Math.min(1, Math.max(0, s));
    const w = t < 0.28 ? 1 - wind : 0;
    const set = (q: Pose) => Object.assign(p, q);
    if (name === 'jabL') set({ spine: [0.2, 0.3 * w - 0.55 * h, 0], shL: [0.4 * w - 1.6 * h, 0, 0.12], elL: [-1.9 + 1.75 * h, 0, 0], shR: [-0.8, 0, -0.2], elR: [-2, 0, 0], hipL: [-0.75 * h - 0.2, 0, 0.1], knL: [0.7, 0, 0] });
    else if (name === 'jabR') set({ spine: [0.22, -0.5 * w + 0.65 * h, 0], shR: [0.5 * w - 1.65 * h, 0, -0.1], elR: [-1.9 + 1.8 * h, 0, 0], shL: [-0.9, 0, 0.2], elL: [-1.9, 0, 0], hipR: [-0.6 * h, 0, -0.1], knR: [0.6, 0, 0] });
    else if (name === 'kick') set({ spine: [-0.2 * h, 0.5 * h, 0], hipR: [0.5 * w - 1.75 * h, 0, -0.25 * h], knR: [1.7 * w + 0.12, 0, 0], ftR: [0.3, 0, 0], shL: [-0.6, 0, 0.9 * h], shR: [0.3, 0, -1 * h], hipL: [0.1, 0, 0], knL: [0.25, 0, 0], roll: 0.2 * h, y: 0.03 });
    else if (name === 'heavy') set({ spine: [-0.3 * w + 0.6 * h, 0, 0], shL: [-2.9 * w - 1.0 * h, 0, 0.1], shR: [-2.9 * w - 1.0 * h, 0, -0.1], elL: [-0.7 * w - 0.2, 0, 0], elR: [-0.7 * w - 0.2, 0, 0], hipL: [-0.7, 0, 0.1], knL: [0.9, 0, 0], y: 0.12 * w - 0.2 * h });
    else if (name === 'throw') set({ spine: [0.1, 0.5 * w - 0.4 * h, 0], shR: [0.7 * w - 1.7 * h, 0, -0.1], elR: [-1.4 * w - 0.1, 0, 0], shL: [-0.5, 0, 0.4], elL: [-0.8, 0, 0] });
    else if (name === 'dodge') set({ y: -0.35 * Math.sin(t * Math.PI), spine: [0.6, 0, 0], hipL: [-1.4, 0, 0.1], knL: [1.8, 0, 0], hipR: [-0.6, 0, -0.1], knR: [1.6, 0, 0], shL: [-0.8, 0, 0.3], shR: [-0.8, 0, -0.3], elL: [-1.8, 0, 0], elR: [-1.8, 0, 0] });
    else if (name === 'hurt') set({ spine: [-0.5 * (1 - t), 0.3 * (1 - t), 0], head: [0.5 * (1 - t), 0, 0], shL: [-0.3, 0, 0.7], shR: [-0.3, 0, -0.7] });
    else if (name === 'land') set({ y: -0.34 * (1 - t), spine: [0.5 * (1 - t), 0, 0], hipL: [-1.3 * (1 - t), 0, 0.15], hipR: [-0.9 * (1 - t), 0, -0.15], knL: [1.8 * (1 - t), 0, 0], knR: [1.7 * (1 - t), 0, 0], shL: [0.4, 0, 0.6], shR: [-0.9 * (1 - t), 0, -0.3] });
    else if (name === 'windup') set({ spine: [-0.25, -0.5 * t, 0], shR: [-2.6 * Math.min(1, t * 2), 0, -0.4], elR: [-0.9, 0, 0] });
  }

  dispose(): void { this.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); for (const m of this.mats) m.dispose(); }
}
