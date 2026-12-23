// Draws the Town with Kiln (canvas, camera, input, sound) and puts an HTML heads-up display on top.
import { Engine, Rect, Scene, type Renderer } from '../../src/index';
import { FACE, PALETTES, TILE_H, TILE_W, drawBird, drawCar, drawDog, drawLamp, drawPerson, drawTree, paintBlock, type Livery, type Palette, type Weather } from './cityart';
import { Random } from '../../src/index';
import { countryOf } from './countries';
import { COLS, PLACES, ROWS, TOWN_H, TOWN_W, Town, blockAt, type PlaceId } from './town';
import type { Look } from './types';

/** Painted blocks kept in memory; more than ever fit on a screen at once. */
const KEEP = 16;
const LIVERIES: Livery[] = ['plain', 'van', 'hatch', 'plain', 'taxi', 'hatch'];
const CAR_COLOURS = ['#d64a33', '#e9e6dd', '#2f6f91', '#2b3138', '#e3b23c', '#5b8f6b'];

export interface Option { id: string; label: string; bad?: boolean }

export interface CityHost {
  city: string;
  country: string;
  look: Look;
  age: number;
  cars: number;
  muted: boolean;
  /** What the player can do right now, most useful first. */
  options(town: Town): Option[];
  /** Returns a line to show, or nothing if a panel opened. */
  run(id: string, town: Town): string;
  busted(town: Town): void;
  leave(): void;
  money(): string;
}

class CityScene extends Scene {
  override background = '#4d5862';
  private readonly palette: Palette;
  private readonly weather: Weather;
  private readonly blocks = new Map<string, HTMLCanvasElement>();
  private readonly lamps: { x: number; y: number }[] = [];
  private readonly birds: { x: number; y: number; hx: number; hy: number; air: number; face: number }[] = [];
  /** The place picked in the list, pointed at until you get there. */
  goal: PlaceId | '' = '';
  private anchor: { x: number; y: number } | null = null;

  constructor(private readonly town: Town, private readonly host: CityHost, private readonly tick: () => void) {
    super();
    const { region } = countryOf(host.country);
    this.palette = PALETTES[region];
    // The weather belongs to the place and the year, so coming back in does not change it.
    const sky = new Random(host.age * 53 + host.city.length * 911 + host.city.charCodeAt(0));
    const wet = sky.chance(region === 'desert' ? 0.03 : 0.24);
    const snow = region === 'northern' ? sky.chance(0.35) : region === 'temperate' && sky.chance(0.08);
    this.weather = { rain: wet && !snow, snow, lit: this.dark > 0.12 };
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const b = blockAt(i, j);
      for (const x of [b.x + 20, b.x + b.w - 20]) this.lamps.push({ x, y: b.y + 3 }, { x, y: b.y + b.h - 1.5 });
    }
    for (const [n, q] of town.plan.parks.entries()) for (let k = 0; k < 7; k++) {
      const hx = q.x + (n % 2 ? 22 : q.w - 24) + sky.range(-17, 17);
      const hy = q.y + q.h / 2 + sky.range(-5, 6);
      this.birds.push({ x: hx, y: hy, hx, hy, air: 0, face: sky.sign() });
    }
  }

  override create(): void {
    this.input.bindAll({
      left: ['ArrowLeft', 'KeyA', 'PadStickLeft', 'PadLeft'], right: ['ArrowRight', 'KeyD', 'PadStickRight', 'PadRight'],
      up: ['ArrowUp', 'KeyW', 'PadStickUp', 'PadUp'], down: ['ArrowDown', 'KeyS', 'PadStickDown', 'PadDown'],
    });
    this.camera.bounds = new Rect(0, 0, TOWN_W, TOWN_H);
    this.camera.follow(this.town.player, { halfLife: 0.08 });
    this.camera.snapToTarget();
  }

  override update(dt: number): void {
    let x = this.input.axis('left', 'right');
    let y = this.input.axis('up', 'down');
    // Drag anywhere to walk: a joystick that appears under your thumb.
    const { pointer } = this.input;
    if (this.input.isPressed('Mouse0')) this.anchor = { x: pointer.x, y: pointer.y };
    if (!this.input.isDown('Mouse0')) this.anchor = null;
    if (this.anchor) {
      x = (pointer.x - this.anchor.x) / 32;
      y = (pointer.y - this.anchor.y) / 32;
    }
    this.town.step(dt, x, y);
    this.stepBirds(dt);
    this.tick();
  }

  /** The painted picture of one block, made the first time it comes into view. */
  private block(i: number, j: number, ratio: number): HTMLCanvasElement {
    const key = `${i},${j}`;
    let pic = this.blocks.get(key);
    if (pic) this.blocks.delete(key);
    else {
      pic = document.createElement('canvas');
      pic.width = Math.ceil((TILE_W + 1) * ratio);
      pic.height = Math.ceil((TILE_H + 1) * ratio);
      const g = pic.getContext('2d')!;
      g.scale(pic.width / (TILE_W + 1), pic.height / (TILE_H + 1));
      g.translate(0.5 - i * TILE_W, 0.5 - j * TILE_H);
      paintBlock(g, this.town.plan, i, j, this.palette, this.weather, this.host.city.length * 977);
      if (this.blocks.size >= KEEP) this.blocks.delete(this.blocks.keys().next().value!);
    }
    // Last in the map means most recently used.
    this.blocks.set(key, pic);
    return pic;
  }

  /** Repaint everything, for when the web font arrives after the first signs were painted. */
  repaint(): void {
    this.blocks.clear();
  }

  override renderWorld(r: Renderer): void {
    const { palette: p, town: t, weather, time } = this;
    const g = r.ctx;
    const v = this.camera.view;
    const inView = (x: number, y: number, m: number) => x > v.x - m && x < v.right + m && y > v.y - m && y < v.bottom + m;
    const ratio = Math.min(4, Math.max(2, r.pixelRatio));
    for (let j = Math.max(0, Math.floor(v.y / TILE_H)); j <= Math.min(ROWS, Math.floor(v.bottom / TILE_H)); j++) {
      for (let i = Math.max(0, Math.floor(v.x / TILE_W)); i <= Math.min(COLS, Math.floor(v.right / TILE_W)); i++) {
        g.drawImage(this.block(i, j, ratio), i * TILE_W - 0.5, j * TILE_H - 0.5, TILE_W + 1, TILE_H + 1);
      }
    }
    g.lineCap = 'round';

    // Moving water, casino bulbs and club neon.
    t.plan.water.forEach((w, n) => {
      const cx = w.x + w.w / 2;
      const cy = w.y + w.h / 2;
      if (!inView(cx, cy, 60)) return;
      if (n === 0) for (let k = 0; k < 6; k++) {
        const x = w.x + 12 + ((k * 23 + time * 5) % (w.w - 30));
        r.line(x, w.y + 11 + k * 6, x + 8, w.y + 11 + k * 6, '#ffffff66', 0.9);
      } else {
        for (let k = 0; k < 3; k++) r.strokeCircle(cx, cy, 6 + ((time * 9 + k * 4) % 11), '#ffffff66', 0.7);
        for (let k = 0; k < 18; k++) {
          const s = (time * 1.3 + k / 18) % 1;
          const a = k * 2.4;
          r.fillCircle(cx + Math.cos(a) * s * 11, cy - 4 - Math.sin(s * Math.PI) * 15 + Math.sin(a) * s * 7, 1.2, '#e8fbff', 0.9 - s * 0.6);
        }
      }
    });
    for (const b of t.plan.buildings) if ((b.place === 'casino' || b.place === 'club') && inView(b.x + b.w / 2, b.y + b.h, 90)) {
      const y = b.y + b.h - FACE;
      const casino = b.place === 'casino';
      const sign = casino ? 34 : 42;
      for (let k = 0; k * 7 < b.w - 4; k++) if (Math.abs(b.x + 3 + k * 7 - b.x - b.w / 2) > sign) r.fillCircle(b.x + 3 + k * 7, y + 1.5, 1.3, casino ? ((k + Math.floor(time * 5)) % 3 ? '#8a5a2a' : '#ffe27a') : ['#ff5fc4', '#58d8ff', '#a77bff'][(k + Math.floor(time * 4)) % 3]);
    }

    for (const d of t.plan.doors) if (d.place !== 'court') {
      r.fillRect(d.x - 10, d.y - 7, 20, 5, '#a82a16');
      r.fillRect(d.x - 9, d.y - 6.4, 18, 3.6, '#d63a20');
    }

    for (const [n, c] of t.cars.entries()) if (inView(c.x, c.y, 60)) drawCar(g, c.x, c.y, c.angle, CAR_COLOURS[c.colour], c.own ? 'plain' : c.colour === 4 ? 'taxi' : LIVERIES[(n + c.colour) % 6] === 'taxi' ? 'plain' : LIVERIES[(n + c.colour) % 6], time, c.own, this.dark > 0.12 && c.kind !== 'parked');

    const figures: { y: number; draw: () => void }[] = [];
    for (const w of t.walkers) if (inView(w.x, w.y, 34)) {
      const up = w.state !== 'gone' && w.state !== 'down';
      figures.push({ y: up ? w.y : 0, draw: () => {
        if (w.state === 'gone') {
          // A chalk outline is all anyone sees.
          r.strokeCircle(w.x - 9, w.y, 4, '#ffffff', 1.6);
          r.line(w.x - 5, w.y, w.x + 7, w.y, '#ffffff', 1.6);
          r.line(w.x - 2, w.y, w.x + 2, w.y - 7, '#ffffff', 1.6);
          r.line(w.x + 7, w.y, w.x + 13, w.y - 4, '#ffffff', 1.6);
          r.line(w.x + 7, w.y, w.x + 13, w.y + 4, '#ffffff', 1.6);
          return;
        }
        if (up && w.id % 8 === 2) {
          const dx = w.x + w.face * 15;
          r.line(w.x + w.face * 4, w.y - 1, dx + w.face * 2, w.y - 0.5, '#d63a20', 0.7);
          drawDog(g, dx, w.y + 1, w.face, w.stride * 1.4, w.id);
        }
        drawPerson(g, w.x, w.y, { look: w.look, age: w.age, face: w.face, stride: w.stride, down: w.state === 'down', seed: w.id });
        if (up && weather.rain && w.id % 2) this.umbrella(r, w.x, w.y, w.id);
        if (w.state === 'flee') r.text('!', w.x, w.y - 24, { size: 13, bold: true, font: 'Figtree, sans-serif', align: 'center', baseline: 'middle', color: '#ffd35c' });
      } });
    }
    for (const c of t.cops) if (inView(c.x, c.y, 60)) figures.push({ y: c.y, draw: () => {
      if (c.driving) drawCar(g, c.x, c.y, c.angle, '#f4f6f7', 'police', time, false, this.dark > 0.12);
      else drawPerson(g, c.x, c.y, { look: { skin: 2, hair: 0, style: 5, shirt: 3 }, age: 35, face: c.face, stride: c.stride, cop: true });
    } });
    if (!t.car) figures.push({ y: t.player.y, draw: () => {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(t.player.x, t.player.y + 5, 9, 4.6, 0, 0, Math.PI * 2);
      g.stroke();
      drawPerson(g, t.player.x, t.player.y, { look: this.host.look, age: this.host.age, face: t.player.face, stride: t.player.stride, scale: this.host.age < 13 ? 0.8 : 1.06, seed: 1 });
    } });
    for (const l of this.lamps) if (inView(l.x, l.y, 40)) figures.push({ y: l.y, draw: () => drawLamp(g, l.x, l.y, this.dark > 0.12) });
    for (const f of this.birds) if (inView(f.x, f.y, 60)) figures.push({ y: f.air > 0 ? 1e6 : f.y, draw: () => drawBird(g, f.x, f.y, f.air, time, f.face) });
    for (const tree of t.plan.trees) if (inView(tree.x, tree.y, 40)) figures.push({ y: tree.y + 6, draw: () => drawTree(g, tree.x, tree.y, tree.r, p, weather.snow, time) });
    for (const f of figures.sort((a, b) => a.y - b.y)) f.draw();

    // Cloud shadows drift over everything.
    if (!weather.rain && !weather.snow && this.dark < 0.1) for (let k = 0; k < 4; k++) {
      const x = ((k * 517 + time * 9) % (TOWN_W + 500)) - 250;
      const y = (k * 389) % TOWN_H;
      if (!inView(x, y, 170)) continue;
      g.fillStyle = '#10203018';
      g.beginPath();
      for (const [dx, dy, q] of [[0, 0, 70], [62, 14, 52], [-60, 16, 46]]) {
        g.moveTo(x + dx + q, y + dy);
        g.ellipse(x + dx, y + dy, q, q * 0.55, 0, 0, Math.PI * 2);
      }
      g.fill();
    }
  }

  private umbrella(r: Renderer, x: number, y: number, seed: number): void {
    const { ctx } = r;
    r.line(x, y - 8, x, y - 22, '#2b3138', 0.9);
    const colour = ['#d64a33', '#1c2a33', '#2f6f91', '#f2b632'][seed % 4];
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y - 19, 11, Math.PI, 0);
    for (const d of [7.3, 0, -7.3]) ctx.arc(x + d, y - 19, 3.6, 0, Math.PI, true);
    ctx.fill();
    r.line(x, y - 30, x - 5, y - 20, '#ffffff59', 0.7);
    r.line(x, y - 30, x + 5, y - 20, '#00000033', 0.7);
  }

  /** Old age is evening here too. */
  private get dark(): number {
    return Math.max(0, Math.min(0.46, (this.host.age - 62) / 50));
  }

  private stepBirds(dt: number): void {
    const p = this.town.player;
    for (const f of this.birds) {
      if (f.air <= 0) {
        if (Math.hypot(f.x - p.x, f.y - p.y) < 34) f.air = 1;
        continue;
      }
      f.air += dt * 38;
      f.x += f.face * dt * 95;
      f.y -= dt * 22;
      if (f.air > 110) Object.assign(f, { x: f.hx, y: f.hy, air: Math.hypot(f.hx - p.x, f.hy - p.y) < 260 ? 109 : 0 });
    }
  }

  override renderUI(r: Renderer): void {
    const t = this.town;
    const g = r.ctx;
    const { rain, snow } = this.weather;
    if (rain) r.fillScreen('#1c3346', 0.16);
    if (this.dark) {
      r.fillScreen('#0d1a3a', this.dark);
      // Pools of lamplight, on top of the dark.
      g.save();
      g.globalCompositeOperation = 'lighter';
      const glow = (x: number, y: number, q: number, rgb: string) => {
        const at = this.camera.worldToScreen(x, y);
        if (at.x < -q || at.y < -q || at.x > r.width + q || at.y > r.height + q) return;
        const light = g.createRadialGradient(at.x, at.y, 0, at.x, at.y, q);
        light.addColorStop(0, `rgba(${rgb},${this.dark * 0.95})`);
        light.addColorStop(1, `rgba(${rgb},0)`);
        g.fillStyle = light;
        g.fillRect(at.x - q, at.y - q, q * 2, q * 2);
      };
      if (this.dark > 0.12) {
        for (const l of this.lamps) glow(l.x, l.y - 12, 46, '255,190,96');
        for (const d of t.plan.doors) if (d.place !== 'court') glow(d.x, d.y - 14, 34, d.place === 'club' ? '255,80,200' : d.place === 'police' ? '80,140,255' : '255,200,110');
      }
      g.restore();
    }
    if (rain) for (let k = 0; k < 90; k++) {
      const x = (k * 97.3 + this.time * 60) % (r.width + 20) - 10;
      const y = (k * 61.7 + this.time * (420 + (k % 5) * 40)) % (r.height + 20) - 10;
      r.line(x, y, x + 1.6, y + 9, '#dcefff6b', 0.8);
    }
    if (snow) for (let k = 0; k < 80; k++) {
      const y = (k * 47.9 + this.time * (26 + (k % 4) * 9)) % (r.height + 10) - 5;
      r.fillCircle((k * 83.1 + Math.sin(this.time + k) * 9) % r.width, y, 1 + (k % 3) * 0.5, '#ffffff', 0.85);
    }
    if (t.wanted >= 1 && t.seen) r.strokeRect(2, 2, r.width - 4, r.height - 4, Math.floor(this.time * 5) % 2 ? '#ff4433' : '#4d8dff', 4);
    // The map: where the doors are, you, and anyone chasing you.
    const k = 84 / TOWN_W;
    const mx = r.width - 94;
    const my = 50;
    r.fillRect(mx - 4, my - 4, 92, TOWN_H * k + 8, '#142a35', 0.85);
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const b = blockAt(i, j);
      r.fillRect(mx + b.x * k, my + b.y * k, b.w * k, b.h * k, '#5b7480');
    }
    for (const g of t.plan.parks) r.fillRect(mx + g.x * k, my + g.y * k, g.w * k, g.h * k, '#7fb069');
    for (const d of t.plan.doors) if (d.place === 'home') r.fillCircle(mx + d.x * k, my + d.y * k, 2.6, '#ff7a5c');
    const door = t.plan.doors.find((d) => d.place === this.goal);
    if (door) {
      r.strokeCircle(mx + door.x * k, my + door.y * k, 3.5 + Math.sin(this.time * 6), '#ffd35c', 2);
      const p = this.camera.worldToScreen(t.player.x, t.player.y);
      const a = Math.atan2(door.y - t.player.y, door.x - t.player.x);
      const at = (d: number, turn: number) => ({ x: p.x + Math.cos(a + turn) * d, y: p.y + Math.sin(a + turn) * d });
      if (Math.hypot(door.x - t.player.x, door.y - t.player.y) < 26) this.goal = '';
      else r.fillPolygon([at(40, 0), at(29, 0.26), at(29, -0.26)], '#ffd35c');
    }
    for (const c of t.cops) r.fillCircle(mx + c.x * k, my + c.y * k, 1.8, '#6fa8ff');
    r.fillCircle(mx + t.player.x * k, my + t.player.y * k, 2.6, '#fff');
    if (this.anchor) {
      const a = this.anchor;
      const { pointer } = this.input;
      const d = Math.min(26, Math.hypot(pointer.x - a.x, pointer.y - a.y));
      const g = Math.atan2(pointer.y - a.y, pointer.x - a.x);
      r.fillCircle(a.x, a.y, 30, '#142a35', 0.3);
      r.fillCircle(a.x + Math.cos(g) * d, a.y + Math.sin(g) * d, 13, '#ffffff', 0.75);
    }
  }
}

/** The city screen: create it to open, `close()` to leave, `pause()` while a dialog is up. */
export class City {
  readonly town: Town;
  private readonly engine: Engine;
  private readonly keys: (e: KeyboardEvent) => void;
  private shown = '';
  private paused = false;
  private options: Option[] = [];
  private toastTimer = 0;
  private chased = false;

  constructor(private readonly root: HTMLElement, private readonly host: CityHost, town: Town) {
    this.town = town;
    root.hidden = false;
    root.innerHTML = `<div class="view"></div><div class="hud"><div class="where"><b></b><span class="purse"></span></div><div class="stars" role="status"></div><select id="goal" aria-label="Find a place"></select><button class="leave"></button></div><p class="toast" role="status" hidden></p><div class="acts"></div><p class="how">Drag, or use the arrow keys, to walk. Red mats are doors.</p>`;
    this.find('.where b').textContent = host.city;
    const view = this.find('.view');
    // A fixed amount of street on the short side, whatever the shape of the screen.
    const k = 330 / Math.min(view.clientWidth, view.clientHeight);
    this.engine = new Engine({ width: Math.round(view.clientWidth * k), height: Math.round(view.clientHeight * k), parent: view, pixelArt: false, background: '#4d5862' });
    this.engine.renderer.canvas.setAttribute('aria-label', `The streets of ${host.city}`);
    this.engine.audio.muted = host.muted;
    this.engine.audio.defineAll({
      ok: { wave: 'triangle', freq: 520, duration: 0.16, arpeggio: [1, 1.5], arpeggioStep: 0.06, volume: 0.3 },
      siren: { wave: 'triangle', freq: 620, duration: 1.2, vibratoRate: 1.7, vibratoDepth: 0.3, volume: 0.16 },
      caught: { wave: 'sawtooth', freq: [300, 90], duration: 0.6, volume: 0.2 },
    });
    root.addEventListener('click', this.click);
    this.keys = (e) => {
      if (this.paused || e.repeat) return;
      const n = e.code === 'KeyE' || e.code === 'Enter' ? 0 : /^Digit[1-6]$/.test(e.code) ? Number(e.code[5]) - 1 : -1;
      // Enter on a focused button already clicks it.
      if (n >= 0 && this.options[n] && !(e.code === 'Enter' && document.activeElement instanceof HTMLButtonElement)) this.run(this.options[n].id);
    };
    window.addEventListener('keydown', this.keys);
    const streets = new CityScene(this.town, host, () => this.refresh());
    const goal = this.find('#goal') as HTMLSelectElement;
    goal.innerHTML = `<option value="">Find…</option>${Object.entries(PLACES).sort((a, b) => a[1].localeCompare(b[1])).map(([id, name]) => `<option value="${id}">${name}</option>`).join('')}`;
    goal.addEventListener('change', () => {
      streets.goal = goal.value as PlaceId;
      goal.value = '';
      this.engine.renderer.canvas.focus({ preventScroll: true });
    });
    this.engine.start(streets);
    void document.fonts?.ready.then(() => streets.repaint());
    // For tests that drive the page.
    (root as unknown as { town: Town }).town = this.town;
  }

  private find(q: string): HTMLElement {
    return this.root.querySelector<HTMLElement>(q)!;
  }

  private readonly click = (e: Event) => {
    const b = (e.target as Element).closest('button');
    if (!b || this.paused) return;
    if (b.classList.contains('leave')) this.town.wanted >= 1 ? this.host.busted(this.town) : this.host.leave();
    else if (b.dataset.act) this.run(b.dataset.act);
    if (!this.paused && !this.root.hidden) this.engine.renderer.canvas.focus({ preventScroll: true });
  };

  private run(id: string): void {
    const text = this.host.run(id, this.town);
    // Whatever just happened may have closed the city.
    if (this.root.hidden) return;
    if (text) {
      this.engine.audio.play('ok');
      this.toast(text);
    }
    this.shown = '';
  }

  toast(text: string): void {
    const t = this.find('.toast');
    t.textContent = text;
    t.hidden = false;
    this.toastTimer = 60 * Math.max(2.6, text.length / 17);
  }

  /** Once per step: hand news to the page, and redraw the display only when it changed. */
  private refresh(): void {
    const t = this.town;
    if (t.busted) {
      this.engine.audio.play('caught');
      // Outside the engine's own step, because this closes the engine.
      t.busted = false;
      queueMicrotask(() => this.host.busted(t));
      return;
    }
    const line = t.news.shift();
    if (line) this.toast(line);
    if (this.toastTimer > 0 && --this.toastTimer <= 0) this.find('.toast').hidden = true;
    const chased = t.wanted >= 1;
    if (chased && !this.chased) this.engine.audio.play('siren');
    this.chased = chased;
    this.options = this.host.options(t);
    const stars = Math.floor(t.wanted);
    const key = JSON.stringify([this.options, stars, t.seen, this.host.money()]);
    if (key === this.shown) return;
    this.shown = key;
    this.find('.purse').textContent = this.host.money();
    this.find('.stars').textContent = stars ? `${'★'.repeat(stars)}${'☆'.repeat(5 - stars)} ${t.seen ? 'Run!' : 'Stay out of sight'}` : '';
    this.find('.leave').textContent = stars ? 'Give up' : 'Leave';
    const acts = this.find('.acts');
    acts.replaceChildren(...this.options.map((o, i) => {
      const b = document.createElement('button');
      b.dataset.act = o.id;
      b.className = o.bad ? 'bad' : '';
      b.innerHTML = `<kbd>${i ? i + 1 : 'E'}</kbd>`;
      b.append(o.label);
      return b;
    }));
    if (t.player.stride > 260) this.find('.how').hidden = true;
  }

  pause(on: boolean): void {
    if (on === this.paused) return;
    this.paused = on;
    const { input, renderer } = this.engine;
    if (on) {
      this.engine.stop();
      // Otherwise the game would swallow the Space key that presses a dialog's buttons.
      input.detach();
      input.reset();
    } else {
      input.attach(renderer.canvas);
      this.engine.start();
    }
  }

  close(): void {
    window.removeEventListener('keydown', this.keys);
    this.root.removeEventListener('click', this.click);
    this.engine.destroy();
    this.root.replaceChildren();
    this.root.hidden = true;
  }
}
