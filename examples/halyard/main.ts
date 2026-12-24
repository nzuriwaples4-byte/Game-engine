/** Halyard, playable demo: one short shift over Port Meridian, then free roam. */
import * as THREE from 'three';
import { GameLoop } from '../../src/core/GameLoop';
import { Input } from '../../src/input/Input';
import { City, PLAN, PITCH, COLS, ROWS, dist2, dist3, districtAt, v3, type V3 } from './sim/city';
import { Mover, idleIntent } from './sim/mover';
import { CityView, glowTexture, uniforms } from './view/city';
import { Sky } from './view/sky';
import { Crowd } from './view/crowd';
import { Rig } from './view/rig';
import { civLook, foeLook, heroLook } from './view/looks';
import { COATS } from './content/activities';
import type { EnemyKind } from './content/types';
import { Sound } from './audio';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const touch = matchMedia('(pointer: coarse)').matches;
const canvas = $<HTMLCanvasElement>('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !touch, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
let pixel = Math.min(devicePixelRatio, touch ? 1.25 : 1.5);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.15, 5000);
const city = new City();
const view = new CityView(city);
const sky = new Sky(scene, renderer);
const crowd = new Crowd(touch ? 130 : 260, touch ? 40 : 80);
scene.add(view.group, crowd.group);
const mover = new Mover(city);
const hero = new Rig(heroLook(COATS[0]!, 0));
scene.add(hero.root);
const sound = new Sound();
const input = new Input({ target: canvas });
input.bindAll({
  left: ['KeyA', 'ArrowLeft', 'PadStickLeft'], right: ['KeyD', 'ArrowRight', 'PadStickRight'], fwd: ['KeyW', 'ArrowUp', 'PadStickUp'], back: ['KeyS', 'ArrowDown', 'PadStickDown'],
  line: ['Space', 'PadA', 'T_line'], sprint: ['ShiftLeft', 'ShiftRight', 'PadLT', 'T_sprint'], dodge: ['ControlLeft', 'KeyC', 'PadB', 'T_dodge'], kite: ['KeyQ', 'PadLB', 'T_kite'], zip: ['KeyE', 'PadRB', 'T_zip'],
  strike: ['Mouse0', 'KeyJ', 'PadX', 'T_strike'], snare: ['Mouse2', 'KeyK', 'PadRT', 'T_snare'], use: ['KeyF', 'PadY', 'T_use'], trick: ['KeyT', 'PadUp'], pause: ['Escape', 'KeyP', 'PadStart', 'T_pause'],
});

let yaw = Math.PI * 0.75;
let pitch = 0.18;
let playing = false;
let paused = false;
let hour = 17.1;
let health = 100;
let hurtAge = 9;
let rank = 0;
let shake = 0;
let slow = 0;
let cooldown = 0;
let combo = 0;
let comboAge = 9;
let counter = 0;
const stick = { x: 0, y: 0 };
const prev = v3();
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();

// ---------------------------------------------------------------- effects
const line = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.3, 0.35) }));
line.visible = false;
line.frustumCulled = false;
scene.add(line);
let shot: { to: V3; t: number } | null = null;
const N = 500;
const pp = new Float32Array(N * 3).fill(-999);
const pv = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, t: 0 }));
const pg = new THREE.BufferGeometry();
pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
const sparks = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTexture(), color: 0xffc866, size: 0.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
sparks.frustumCulled = false;
scene.add(sparks);
let pi = 0;
function burst(p: V3, n: number, power: number): void {
  for (let k = 0; k < n; k++) { const q = pv[pi]!; const a = Math.random() * 6.28; const u = Math.random(); q.x = Math.cos(a) * power * u; q.z = Math.sin(a) * power * u; q.y = Math.random() * power; q.t = 0.3 + Math.random() * 0.4; pp.set([p.x, p.y, p.z], pi * 3); pi = (pi + 1) % N; }
}
const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 160, 20, 1, true).translate(0, 80, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float h;void main(){h=position.y/160.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;void main(){gl_FragColor=vec4(1.,.75,.25,.5*pow(1.-h,2.));}' }));
scene.add(beacon);
const mark = new THREE.Mesh(new THREE.TorusGeometry(5, 0.28, 10, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, 0.35) }));
const markNext = new THREE.Mesh(mark.geometry, new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.35 }));
scene.add(mark, markNext);

// ---------------------------------------------------------------- foes
class Foe {
  readonly rig: Rig;
  pos: V3;
  hp: number;
  state: 'move' | 'windup' | 'recover' | 'stagger' | 'down' | 'bound' = 'move';
  t = 0;
  yaw = 0;
  snares = 0;
  speed = 0;
  vx = 0;
  vz = 0;
  readonly side = Math.random() * 6.28;
  constructor(readonly kind: EnemyKind, p: V3, n: number) {
    this.rig = new Rig(foeLook(kind, n));
    this.pos = { ...p };
    this.hp = { scrapper: 42, hauler: 110, slinger: 34, greycoat: 65, spark: 55 }[kind];
    scene.add(this.rig.root);
  }
  get out(): boolean { return this.state === 'down' || this.state === 'bound'; }
  update(dt: number, busy: number): void {
    const p = mover.pos;
    const d = dist2(p, this.pos);
    const near = Math.abs(p.y - this.pos.y) < 4;
    this.t -= dt;
    this.speed = 0;
    let mx = this.vx;
    let mz = this.vz;
    const drag = Math.exp(-7 * dt);
    this.vx *= drag;
    this.vz *= drag;
    const ranged = this.kind === 'slinger';
    if (!this.out && this.state !== 'stagger') { const a = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); this.yaw += Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw)) * Math.min(1, dt * 7); }
    if (this.state === 'move') {
      const reach = ranged ? 13 : 1.9;
      if (d < reach + 0.4 && (near || ranged) && busy < 2 && this.t < 0) { this.state = 'windup'; this.t = this.kind === 'hauler' ? 0.95 : 0.7; this.rig.play('windup', this.t); sound.play('warn'); }
      else {
        // Those without a turn to attack circle at a distance.
        const hold = busy >= 2 ? 5 : reach;
        const sp = this.kind === 'hauler' ? 3.4 : 4.6;
        const f = d > hold ? 1 : d < hold - 1.2 ? -0.6 : 0;
        const s = f === 0 || d < 7 ? Math.sin(this.side + performance.now() * 0.0006) * 0.5 : 0;
        mx += (Math.sin(this.yaw) * f + Math.cos(this.yaw) * s) * sp;
        mz += (Math.cos(this.yaw) * f - Math.sin(this.yaw) * s) * sp;
        this.speed = Math.hypot(f, s) * sp;
      }
    } else if (this.state === 'windup' && this.t <= 0) {
      this.rig.play(ranged ? 'throw' : this.kind === 'hauler' ? 'heavy' : 'jabR', 0.45);
      const dodged = mover.dodgeT > 0.05;
      if (ranged) { shotFrom(this, dodged, d); } else if (d < 2.7 && near && !dodged) damage(this.kind === 'hauler' ? 20 : 10);
      this.state = 'recover';
      this.t = 0.9;
    } else if ((this.state === 'recover' || this.state === 'stagger') && this.t <= 0) { this.state = 'move'; this.t = 0.5 + Math.random(); }
    const nx = this.pos.x + mx * dt;
    const nz = this.pos.z + mz * dt;
    if (city.groundAt(nx, nz, 1e4, 0.4) < this.pos.y + 0.6) { this.pos.x = nx; this.pos.z = nz; }
    for (const o of foes) if (o !== this && !o.out && !this.out) { const q = dist2(o.pos, this.pos); if (q < 1.1 && q > 0.01) { this.pos.x += ((this.pos.x - o.pos.x) / q) * dt * 2; this.pos.z += ((this.pos.z - o.pos.z) / q) * dt * 2; } }
    this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.rig.root.rotation.y = this.yaw;
    this.rig.update(dt, this.state === 'down' ? 'down' : this.state === 'bound' ? 'bound' : this.state === 'stagger' ? 'stagger' : this.speed > 0.6 ? 'move' : 'fight', { speed: this.speed });
  }
  hurt(n: number, kx: number, kz: number): void {
    if (this.out) return;
    this.hp -= n;
    this.rig.hit();
    this.rig.play('hurt', 0.35);
    this.vx = kx;
    this.vz = kz;
    this.state = 'stagger';
    this.t = 0.6;
    if (this.hp <= 0) { this.state = 'down'; this.t = 6; }
  }
  remove(): void { scene.remove(this.rig.root); this.rig.dispose(); }
}
let foes: Foe[] = [];
function shotFrom(f: Foe, dodged: boolean, d: number): void {
  const blocked = !city.clear(v3(f.pos.x, f.pos.y + 1.4, f.pos.z), v3(mover.pos.x, mover.pos.y + 1, mover.pos.z));
  burst(v3(f.pos.x, f.pos.y + 1.4, f.pos.z), 6, 2);
  if (!dodged && !blocked && d < 20 && mover.speed < 16) damage(8);
}
function damage(n: number): void {
  if (hurtAge < 0.35) return;
  hurtAge = 0;
  health -= n;
  shake = 0.35;
  combo = 0;
  sound.play('hurt');
  hero.play('hurt', 0.35);
  if (health <= 0) { health = 100; mover.teleport(city.places.marketRoof!); toast('You were pulled clear. Take a breath and go again.'); }
}
function target(range: number): Foe | null {
  let best: Foe | null = null;
  let s = 1e9;
  for (const f of foes) if (!f.out) { const d = dist3(f.pos, mover.pos); const a = Math.atan2(f.pos.x - mover.pos.x, f.pos.z - mover.pos.z) - (yaw + Math.PI); const q = d + (1 - Math.cos(a)) * 3; if (d < range && q < s) { s = q; best = f; } }
  return best;
}
let pending: { f: Foe; t: number; dmg: number } | null = null;
function strike(): void {
  if (cooldown > 0 || mover.state === 'swing' || mover.state === 'glide' || mover.state === 'zip') return;
  const f = target(9);
  combo = comboAge < 1 ? combo + 1 : 1;
  comboAge = 0;
  const heavy = combo % 4 === 0;
  hero.play((['jabL', 'jabR', 'kick', 'heavy'] as const)[(combo - 1) % 4]!, heavy ? 0.5 : 0.36);
  cooldown = heavy ? 0.42 : 0.26;
  sound.play('swing');
  if (!f) return;
  const d = Math.max(0.01, dist2(f.pos, mover.pos));
  const dx = (f.pos.x - mover.pos.x) / d;
  const dz = (f.pos.z - mover.pos.z) / d;
  mover.facing = Math.atan2(dx, dz);
  const lunge = Math.max(0, d - 1.2) / 0.16;
  mover.vel.x = dx * Math.min(38, lunge);
  mover.vel.z = dz * Math.min(38, lunge);
  pending = { f, t: 0.15, dmg: (heavy ? 26 : 13) * (counter > 0 ? 3 : 1) };
  counter = 0;
}
function snare(): void {
  const f = target(24);
  if (!f || cooldown > 0) return;
  cooldown = 0.35;
  hero.play('throw', 0.35);
  mover.facing = Math.atan2(f.pos.x - mover.pos.x, f.pos.z - mover.pos.z);
  shot = { to: v3(f.pos.x, f.pos.y + 1.1, f.pos.z), t: 0.16 };
  sound.play('attach');
  f.snares++;
  f.state = 'stagger';
  f.t = 1.1;
  if (f.snares >= 3) { f.state = 'bound'; f.t = 6; sound.play('mark'); }
}

// ---------------------------------------------------------------- the shift
interface Civ { rig: Rig; pos: V3; t: number; safe: boolean }
let civs: Civ[] = [];
let rings: V3[] = [];
let ringAt = 0;
let ringsTotal = 0;
let stage = 0;
let wave = 0;
let clock = 0;
const M = city.places.market!;
const spots = Object.entries(city.places).filter(([k, p]) => p.y === 0 && p.x < 2000 && /market|opera|yard|station|terraceStreet|highStreet|boardwalk|basin|scholarStreet/.test(k)).map(([, p]) => p);
let where: V3 = M;

function course(a: V3, b: V3, n: number): V3[] {
  return Array.from({ length: n }, (_, k) => {
    const u = (k + 1) / n;
    const x = a.x + (b.x - a.x) * u;
    const z = a.z + (b.z - a.z) * u;
    return v3(x, k === n - 1 ? b.y + 7 : Math.max(city.groundAt(x, z, 1e4, 3) + 7, 30), z);
  });
}
function open(c: V3, r: number, k: number): V3 {
  for (let n = 0; n < 40; n++) { const a = k * 2.1 + n * 0.7; const q = v3(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r); if (Math.abs(city.groundAt(q.x, q.z, 1e4, 0.8) - c.y) < 0.3) return q; }
  return { ...c };
}
function spawnWave(kinds: EnemyKind[]): void { kinds.forEach((k, i) => foes.push(new Foe(k, open(where, 10 + (i % 2) * 3, i + wave), i + wave * 3))); }
const WAVES: EnemyKind[][] = [['scrapper', 'scrapper', 'scrapper'], ['scrapper', 'greycoat', 'slinger'], ['hauler', 'scrapper', 'greycoat']];

function begin(s: number): void {
  stage = s;
  wave = 0;
  if (s === 0) { rings = course(city.places.loftRoof!, M, 7); ringAt = 0; ringsTotal = 7; clock = 0; say('Roe', 'Harbour Control to Halyard. Trouble at Kite Market. Fly well.'); }
  if (s === 1) { objective(touch ? 'Clear the crew. Strike, Snare and Dodge' : 'Clear the crew. Click to strike, right-click to snare, C to dodge'); say('Halyard', 'Evening, everyone. Shall we put that down?'); }
  if (s === 2) {
    for (const c of civs) scene.remove(c.rig.root);
    civs = [0, 1, 2].map((k) => { const pos = open(where, 14, k * 1.3 + 0.5); const rig = new Rig(civLook(k * 3 + rank)); rig.root.position.set(pos.x, pos.y, pos.z); scene.add(rig.root); return { rig, pos, t: 0, safe: false }; });
    say('Resident', 'Over here! We are stuck behind the stalls!');
  }
  if (s === 3) {
    rank++;
    crowd.rank = Math.min(4, rank);
    health = 100;
    sound.play('done');
    toast(rank === 1 ? 'Shift complete. The city is yours to roam' : 'Call answered. Reputation up');
    say('Lunt', ['Three stars. Entrance, thrilling. Landing, untidy.', 'Four stars. I stood up. I did not intend to.', 'I have run out of stars. Send more stars.'][Math.min(2, rank - 1)]!);
    const far = spots.filter((p) => dist2(p, where) > 150);
    where = far[(rank * 5) % far.length]!;
    clock = 0;
  }
}
const objective = (t: string) => { if ($('goal').textContent !== t) $('goal').textContent = t; };
let sayT = 0;
function say(who: string, text: string): void { $('who').textContent = who; $('text').textContent = text; $('say').hidden = false; sayT = 5.5; }
let toastT = 0;
function toast(t: string): void { $('toast').textContent = t; $('toast').hidden = false; toastT = 3.2; }

function story(dt: number): void {
  clock += dt;
  let goal: V3 | null = null;
  mark.visible = markNext.visible = false;
  $('prompt').hidden = true;
  if (stage === 0) {
    objective(`Swing to Kite Market: ${ringAt} of ${ringsTotal} marks`);
    const r = rings[ringAt]!;
    goal = r;
    mark.visible = true;
    mark.position.set(r.x, r.y, r.z);
    mark.lookAt(mover.pos.x, r.y, mover.pos.z);
    const q = rings[ringAt + 1];
    if (q) { markNext.visible = true; markNext.position.set(q.x, q.y, q.z); markNext.lookAt(r.x, q.y, r.z); }
    if (dist2(r, mover.pos) < 9 && Math.abs(mover.pos.y - r.y) < 22 || dist2(M, mover.pos) < 26) {
      ringAt++;
      burst(r, 40, 9);
      sound.play('mark', 1 + ringAt * 0.05);
      if (ringAt >= ringsTotal || dist2(M, mover.pos) < 26) { where = M; begin(1); }
    }
  } else if (stage === 1) {
    goal = where;
    if (dist2(where, mover.pos) < 45) {
      if (!foes.some((f) => !f.out)) { if (wave < WAVES.length) { if (wave) toast(`Wave ${wave + 1} of ${WAVES.length}`); spawnWave(WAVES[wave]!); wave++; } else begin(2); }
      else goal = null;
    }
  } else if (stage === 2) {
    const left = civs.filter((c) => !c.safe);
    objective(`Help the residents: ${civs.length - left.length} of ${civs.length}`);
    goal = left.sort((a, b) => dist2(a.pos, mover.pos) - dist2(b.pos, mover.pos))[0]?.pos ?? null;
    for (const c of civs) {
      c.rig.root.rotation.y = Math.atan2(mover.pos.x - c.pos.x, mover.pos.z - c.pos.z);
      if (!c.safe && dist3(c.pos, mover.pos) < 3) {
        const p = $('prompt');
        p.hidden = false;
        p.textContent = touch ? 'Hold Help' : 'Hold F to help';
        c.t = input.isDown('use') ? c.t + dt : 0;
        p.style.setProperty('--p', `${Math.min(100, c.t * 100)}%`);
        if (c.t > 1) { c.safe = true; c.rig.mood = 'happy'; burst(v3(c.pos.x, 1.5, c.pos.z), 20, 4); sound.play('mark'); }
      }
    }
    if (!left.length) begin(3);
  } else {
    objective(clock < 14 ? 'Free roam: explore Port Meridian' : `Emergency in ${districtAt(where.x, where.z)}`);
    if (clock >= 14) { goal = where; if (dist2(where, mover.pos) < 30) { stage = 1; begin(1); } }
  }
  beacon.visible = !!goal && stage !== 0;
  if (goal) beacon.position.set(goal.x, goal.y, goal.z);
  $('dist').textContent = goal ? `${Math.round(dist3(goal, mover.pos))} m` : '';
  goalAt = goal;
}
let goalAt: V3 | null = null;

// ---------------------------------------------------------------- simulation
function aimPoint(): V3 | null {
  const d = v3(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch) + 0.12, -Math.cos(yaw) * Math.cos(pitch));
  const l = Math.hypot(d.x, d.y, d.z);
  d.x /= l; d.y /= l; d.z /= l;
  const o = v3(mover.pos.x + d.x, mover.pos.y + 2.4, mover.pos.z + d.z);
  const h = city.raycast(o, d, 90);
  if (!h) return null;
  const p = v3(o.x + d.x * h.t, o.y + d.y * h.t, o.z + d.z * h.t);
  if (h.n.y === 0 && h.box.y1 - p.y < 16) return v3(p.x - h.n.x * 0.8, h.box.y1, p.z - h.n.z * 0.8);
  return v3(p.x + h.n.x * 0.6, p.y, p.z + h.n.z * 0.6);
}
function update(dt: number): void {
  input.beginStep();
  if (input.isPressed('pause') && playing) setPaused(!paused);
  Object.assign(prev, mover.pos);
  if (!playing || paused) { input.endStep(); return; }
  const rs = input.rightStick;
  yaw -= rs.x * 2.6 * dt;
  pitch = Math.max(-1.1, Math.min(1.2, pitch + rs.y * 1.8 * dt));
  const i = idleIntent();
  const ls = input.stick;
  i.x = stick.x || ls.x || input.axis('left', 'right');
  i.z = -stick.y || -ls.y || input.axis('back', 'fwd');
  i.yaw = yaw;
  i.pitch = pitch;
  i.jump = input.isPressed('line');
  i.jumpHeld = input.isDown('line');
  i.sprint = input.isDown('sprint') || (touch && Math.hypot(stick.x, stick.y) > 0.92);
  i.glide = input.isPressed('kite');
  i.zip = input.isPressed('zip');
  i.dodge = input.isPressed('dodge');
  i.trick = input.isDown('trick');
  if (i.zip) i.aim = aimPoint();
  cooldown -= dt; comboAge += dt; counter -= dt; hurtAge += dt; slow -= dt; shake = Math.max(0, shake - dt);
  if (i.dodge && mover.dodgeT <= 0 && foes.some((f) => f.state === 'windup' && f.t < 0.42 && dist3(f.pos, mover.pos) < (f.kind === 'slinger' ? 16 : 4))) { slow = 0.45; counter = 1.5; toast('Perfect dodge. Strike now'); }
  if (input.isPressed('strike')) strike();
  if (input.isPressed('snare')) snare();
  mover.step(dt, i);
  if (pending && (pending.t -= dt) <= 0) {
    const { f, dmg } = pending;
    pending = null;
    if (!f.out && dist3(f.pos, mover.pos) < 3.6) { const h = mover.facing; const k = dmg > 20 ? 13 : 4; f.hurt(dmg * (f.kind === 'hauler' && !f.snares && dmg < 20 ? 0.5 : 1), Math.sin(h) * k, Math.cos(h) * k); burst(v3(f.pos.x, f.pos.y + 1.2, f.pos.z), 14, 5); sound.play('hit', dmg > 20 ? 0.75 : 1); shake = dmg > 20 ? 0.25 : 0.1; slow = Math.max(slow, dmg > 20 ? 0.06 : 0); }
    mover.vel.x *= 0.2;
    mover.vel.z *= 0.2;
  }
  if (hurtAge > 5) health = Math.min(100, health + 9 * dt);
  for (const e of mover.events.splice(0)) {
    const s = ({ attach: 'attach', release: 'release', cleanRelease: 'clean', jump: 'jump', land: 'land', hardLand: 'land', splash: 'land', zip: 'zip', glide: 'kite', dodge: 'dodge' } as Record<string, string>)[e];
    if (s) sound.play(s);
    if (e === 'land' || e === 'hardLand') hero.play('land', e === 'land' ? 0.25 : 0.5);
    if (e === 'hardLand') { shake = 0.4; burst(mover.pos, 24, 6); }
    if (e === 'dodge') hero.play('dodge', 0.42);
    if (e === 'cleanRelease') toast('Clean release');
    if (e === 'trickLand') toast('Stuck the landing');
    if (e === 'noAnchor') toast('Nothing to anchor to. Try the kite');
  }
  const busy = () => foes.filter((f) => f.state === 'windup').length;
  for (const f of foes) f.update(dt, busy());
  foes = foes.filter((f) => { const gone = f.out && f.t < 0; if (gone) f.remove(); return !gone; });
  for (const c of civs) c.rig.update(dt, c.safe ? 'wave' : 'cower');
  crowd.danger = foes.some((f) => !f.out) ? where : null;
  crowd.update(dt, mover.pos, mover.flat, mover.state === 'ground');
  story(dt);
  hour = (hour + dt / 60) % 24;
  for (let k = 0; k < N; k++) { const q = pv[k]!; if (q.t <= 0) continue; q.t -= dt; q.y -= 14 * dt; pp[k * 3]! += q.x * dt; pp[k * 3 + 1]! += q.y * dt; pp[k * 3 + 2]! += q.z * dt; if (q.t <= 0) pp[k * 3 + 1] = -999; }
  pg.attributes.position!.needsUpdate = true;
  if (shot && (shot.t -= dt) <= 0) shot = null;
  if ((sayT -= dt) < 0) $('say').hidden = true;
  if ((toastT -= dt) < 0) $('toast').hidden = true;
  const fighting = foes.some((f) => !f.out && dist3(f.pos, mover.pos) < 14);
  const st = mover.state === 'ground' ? (mover.flat > 0.6 ? 'move' : fighting ? 'fight' : 'idle') : mover.state === 'air' ? (mover.vel.y < -22 && i.sprint ? 'dive' : 'jump') : mover.state;
  hero.update(dt, st, { speed: mover.state === 'wall' ? mover.speed : mover.flat, vy: mover.vel.y, swing: mover.swingAngle, side: mover.state === 'glide' ? i.x : mover.swingSide, spin: mover.trickSpin });
  sound.update(mover.speed, fighting);
  loop.timeScale = slow > 0 ? 0.35 : 1;
  input.endStep();
}

let last = performance.now();
let slowFrames = 0;
const up = new THREE.Vector3(0, 1, 0);
const hand = new THREE.Vector3();
function render(alpha: number): void {
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  uniforms.uTime.value += dt;
  const x = prev.x + (mover.pos.x - prev.x) * alpha;
  const y = prev.y + (mover.pos.y - prev.y) * alpha;
  const z = prev.z + (mover.pos.z - prev.z) * alpha;
  hero.root.position.set(x, y, z);
  hero.root.rotation.y = mover.facing;
  if (!playing) yaw += dt * 0.05;
  const sp = mover.speed;
  const back = playing ? 5 + Math.min(3.2, sp * 0.075) : 4.4;
  const side = playing ? 0.55 : camera.aspect > 1 ? -1.5 : 0;
  camTarget.set(x + Math.cos(yaw) * side, y + (playing ? 1.75 : camera.aspect > 1 ? 1.35 : 0.5), z - Math.sin(yaw) * side);
  const dir = v3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const hit = city.raycast(v3(x, y + 1.75, z), dir, back + 0.4);
  const d = Math.min(back, hit ? Math.max(0.9, hit.t - 0.35) : back);
  camPos.set(camTarget.x + dir.x * d, Math.max(camTarget.y + dir.y * d, city.groundAt(x, z, y + 1) + 0.35), camTarget.z + dir.z * d);
  if (camera.position.distanceTo(camPos) > 40) camera.position.copy(camPos);
  camera.position.lerp(camPos, 1 - Math.exp(-dt * 22));
  camera.lookAt(camTarget);
  if (shake > 0) { camera.rotation.x += (Math.random() - 0.5) * shake * 0.06; camera.rotation.y += (Math.random() - 0.5) * shake * 0.06; }
  const fov = 62 + Math.min(24, Math.max(0, sp - 12) * 0.62);
  camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 5));
  camera.updateProjectionMatrix();
  const to = mover.anchor ?? (mover.state === 'zip' ? mover.zipTo : null) ?? shot?.to ?? null;
  line.visible = !!to;
  if (to) {
    hero.root.updateWorldMatrix(true, true);
    (mover.anchor && mover.swingSide > 0 ? hero.j.haL : hero.j.haR).getWorldPosition(hand);
    const v = new THREE.Vector3(to.x, to.y, to.z).sub(hand);
    const l = v.length();
    line.position.copy(hand);
    line.scale.set(1, l, 1);
    line.quaternion.setFromUnitVectors(up, v.divideScalar(l || 1));
  }
  sky.update(dt, hour, hero.root.position, camera.position, false);
  view.update(sky.night);
  renderer.render(scene, camera);
  hud();
  // Trade resolution for smoothness on slower machines.
  if (playing && !paused && document.visibilityState === 'visible') { slowFrames = loop.fps < 38 ? slowFrames + dt : 0; if (slowFrames > 2.5 && pixel > 0.6) { pixel *= 0.8; slowFrames = 0; if (pixel < 0.85) renderer.shadowMap.enabled = false; resize(); } }
}

const mapC = $<HTMLCanvasElement>('map');
const mapG = mapC.getContext('2d')!;
let hudT = 0;
function hud(): void {
  if (!playing || (hudT = (hudT + 1) % 4)) return;
  $('hp').style.width = `${Math.max(0, health)}%`;
  $('speed').textContent = `${Math.round(mover.speed * 3.6)} km/h`;
  $('area').textContent = districtAt(mover.pos.x, mover.pos.z);
  $('rank').textContent = ['Unknown Hand', 'Harbour Hand', 'Lineholder', 'Storm Warden', "The City's Own"][Math.min(4, rank)]!;
  const g = mapG;
  const s = 0.42;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#1f6165';
  g.fillRect(0, 0, 160, 160);
  g.translate(80, 80);
  g.rotate(yaw);
  g.scale(s, s);
  g.translate(-mover.pos.x, -mover.pos.z);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const c = PLAN[j]![i]!; if (c === '~') continue; g.fillStyle = '#5b6a68'; g.fillRect(i * PITCH - 10, j * PITCH - 10, PITCH + 20, PITCH + 20); }
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const c = PLAN[j]![i]!; if (c === '~') continue; g.fillStyle = c === 'P' ? '#7f9a55' : 'myfegb'.includes(c) ? '#c9b48a' : '#ece4cf'; g.fillRect(i * PITCH + 9, j * PITCH + 9, 66, 66); }
  g.fillStyle = '#e5533d';
  for (const f of foes) if (!f.out) { g.beginPath(); g.arc(f.pos.x, f.pos.z, 8, 0, 7); g.fill(); }
  if (goalAt) { const dx = goalAt.x - mover.pos.x; const dz = goalAt.z - mover.pos.z; const l = Math.hypot(dx, dz) || 1; const k = Math.min(1, 165 / l); g.fillStyle = '#f2b21b'; g.strokeStyle = '#22343a'; g.lineWidth = 5; g.beginPath(); g.arc(mover.pos.x + dx * k, mover.pos.z + dz * k, 14, 0, 7); g.fill(); g.stroke(); }
  g.setTransform(1, 0, 0, 1, 80, 80);
  g.fillStyle = '#22343a';
  g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.fill();
}

function resize(): void {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setPixelRatio(pixel);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- shell
function lock(): void { if (touch) return; try { void Promise.resolve(canvas.requestPointerLock()).catch(() => {}); } catch { /* drag to look instead */ } }
function setPaused(on: boolean): void { paused = on; $('pause').hidden = !on; if (on) document.exitPointerLock?.(); else { input.reset(); last = performance.now(); } }
function startGame(): void {
  sound.start();
  playing = true;
  $('title').hidden = true;
  $('hud').hidden = false;
  $('pad').hidden = !touch;
  yaw = Math.atan2(-(M.x - mover.pos.x), -(M.z - mover.pos.z));
  pitch = 0.12;
  begin(0);
  lock();
}
$('start').onclick = startGame;
$('resume').onclick = () => { setPaused(false); lock(); };
$('mute').onclick = () => { sound.mute(!sound.muted); $('mute').textContent = sound.muted ? 'Sound off' : 'Sound on'; };
$('time').onclick = () => { hour = hour > 6 && hour < 18.5 ? 21 : 10; sky.refresh(); $('time').textContent = hour > 18 ? 'Switch to day' : 'Switch to night'; };
$('rain').onclick = () => { const wet = sky.weather === 'storm'; sky.set(wet ? 'clear' : 'storm'); $('rain').textContent = wet ? 'Bring a storm' : 'Clear the sky'; };
$('restart').onclick = () => { for (const f of foes) f.remove(); foes = []; for (const c of civs) scene.remove(c.rig.root); civs = []; health = 100; where = M; mover.teleport(city.places.loftRoof!); begin(0); setPaused(false); lock(); };
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing && !paused && locked) setPaused(true); locked = !!document.pointerLockElement; });
let locked = false;
canvas.addEventListener('pointerdown', () => { if (playing && !paused && !locked) lock(); });
const lookBy = (dx: number, dy: number, k: number) => { yaw -= dx * k; pitch = Math.max(-1.1, Math.min(1.2, pitch + dy * k)); };
addEventListener('mousemove', (e) => { if (playing && !paused && !touch && (locked || e.buttons)) lookBy(e.movementX, e.movementY, 0.0024); });
if (touch) {
  let look = -1;
  let move = -1;
  let ox = 0; let oy = 0; let lx = 0; let ly = 0;
  const pad = $('pad');
  const knob = $('knob');
  pad.addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).dataset.k;
    if (b) { input.keyDown(b); (e.target as HTMLElement).setPointerCapture(e.pointerId); return; }
    if (e.clientX < innerWidth * 0.42 && move < 0) { move = e.pointerId; ox = e.clientX; oy = e.clientY; knob.style.cssText = `left:${ox}px;top:${oy}px;opacity:1`; } else if (look < 0) { look = e.pointerId; lx = e.clientX; ly = e.clientY; }
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId === move) { const dx = (e.clientX - ox) / 55; const dy = (e.clientY - oy) / 55; const l = Math.max(1, Math.hypot(dx, dy)); stick.x = dx / l; stick.y = dy / l; knob.style.setProperty('--x', `${stick.x * 34}px`); knob.style.setProperty('--y', `${stick.y * 34}px`); }
    if (e.pointerId === look) { lookBy(e.clientX - lx, e.clientY - ly, 0.0062); lx = e.clientX; ly = e.clientY; }
  });
  const end = (e: PointerEvent) => { const b = (e.target as HTMLElement).dataset.k; if (b) input.keyUp(b); if (e.pointerId === move) { move = -1; stick.x = stick.y = 0; knob.style.opacity = '0'; } if (e.pointerId === look) look = -1; };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
}

mover.teleport(city.places.loftRoof!, 0.4);
Object.assign(prev, mover.pos);
resize();
sky.set('clear', true);
crowd.update(1 / 60, mover.pos, 0, false, true);
const loop = new GameLoop({ update: (dt) => { update(dt); if (!playing) hero.update(dt, 'idle'); }, render });
loop.start();
$('start').textContent = 'Start the shift';
$<HTMLButtonElement>('start').disabled = false;
Object.assign(window, { halyard: { mover, input, get stage() { return stage; }, get foes() { return foes; }, get civs() { return civs; }, get fps() { return loop.fps; }, info: renderer.info, begin, look: (y: number, p: number) => { yaw = y; pitch = p; }, setHour: (h: number) => { hour = h; sky.refresh(); }, sky } });
