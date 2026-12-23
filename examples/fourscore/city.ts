// Draws the Town with Kiln (canvas, camera, input, sound) and puts an HTML heads-up display on top.
import { Engine, Rect, Scene, type Renderer } from '../../src/index';
import { HAIR, SHIRT, SKIN, mix } from './art';
import { countryOf, type Region } from './countries';
import { BLOCK_H, BLOCK_W, COLS, PLACES, ROAD, ROWS, TOWN_H, TOWN_W, Town, WALK, blockAt, type Car, type PlaceId } from './town';
import type { Look } from './types';

interface Palette { road: string; walk: string; grass: string; leaf: string; walls: string[]; roofs: string[]; palm: boolean }
const PALETTES: Record<Region, Palette> = {
  temperate: { road: '#4d5862', walk: '#c9c6bd', grass: '#7fb069', leaf: '#3f7d4e', walls: ['#b5563c', '#d9c8a5', '#8f6b57', '#cfd3d1', '#a8443a', '#e4d6b8'], roofs: ['#6b4a43', '#59666f', '#7a5648', '#4c5a66', '#6f4038', '#66707a'], palm: false },
  northern: { road: '#4a5663', walk: '#d3d8da', grass: '#86ab86', leaf: '#2f6655', walls: ['#c94f3d', '#e8c15a', '#4d86a3', '#ece7dc', '#d98a4e', '#7ba08a'], roofs: ['#39434e', '#4a5560', '#2f3a45', '#55616c', '#434e59', '#3b4752'], palm: false },
  mediterranean: { road: '#6a655f', walk: '#e2d6be', grass: '#a3b06a', leaf: '#5d7a45', walls: ['#f2e6cf', '#eec894', '#e5a67c', '#f7efdf', '#e8b9a0', '#f0d8a8'], roofs: ['#c8623f', '#b9553a', '#d0754c', '#bf5d3e', '#c96b48', '#ad4f36'], palm: true },
  desert: { road: '#77705f', walk: '#e6d6b2', grass: '#b9b56f', leaf: '#6d8a4a', walls: ['#e9cf9f', '#dcb885', '#f1dfb9', '#cfa977', '#e6c592', '#f4e6c8'], roofs: ['#d9bd8c', '#c9a873', '#e2caa0', '#bf9c68', '#d3b581', '#e8d4ae'], palm: true },
  tropical: { road: '#55605f', walk: '#d9ceb4', grass: '#6fb56b', leaf: '#2f8557', walls: ['#f0a35e', '#4fa9a6', '#f4d27a', '#e2788a', '#f3ead6', '#7fb8d6'], roofs: ['#8d6a55', '#a85f45', '#76808a', '#93694d', '#6d7f7a', '#b0704f'], palm: true },
  eastasia: { road: '#48515c', walk: '#cfcfcb', grass: '#86b27c', leaf: '#3c7a56', walls: ['#e8e6df', '#b9c2c7', '#d6c4a8', '#9aa7b0', '#efe9dc', '#c98f77'], roofs: ['#4b5866', '#6b7681', '#3e4a57', '#58646f', '#7b8690', '#525f6b'], palm: false },
};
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
  /** The place picked in the list, pointed at until you get there. */
  goal: PlaceId | '' = '';
  private anchor: { x: number; y: number } | null = null;

  constructor(private readonly town: Town, private readonly host: CityHost, private readonly tick: () => void) {
    super();
    this.palette = PALETTES[countryOf(host.country).region];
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
    this.tick();
  }

  override renderWorld(r: Renderer): void {
    const { palette: p, town: t } = this;
    const v = this.camera.view;
    const inView = (x: number, y: number, m: number) => x > v.x - m && x < v.right + m && y > v.y - m && y < v.bottom + m;
    r.fillRect(v.x - 20, v.y - 20, v.w + 40, v.h + 40, p.road);
    const line = mix(p.road, '#ffffff', 0.45);
    for (let i = 0; i <= COLS; i++) for (let y = 4; y < TOWN_H; y += 24) if ((y % (BLOCK_H + ROAD)) > ROAD) r.fillRect(i * (BLOCK_W + ROAD) + ROAD / 2 - 1, y, 2, 12, line);
    for (let j = 0; j <= ROWS; j++) for (let x = 4; x < TOWN_W; x += 24) if ((x % (BLOCK_W + ROAD)) > ROAD) r.fillRect(x, j * (BLOCK_H + ROAD) + ROAD / 2 - 1, 12, 2, line);

    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const b = blockAt(i, j);
      if (!inView(b.x + b.w / 2, b.y + b.h / 2, 190)) continue;
      for (const side of [-1, 1]) for (let k = 0; k < 5; k++) {
        r.fillRect(side < 0 ? b.x - ROAD + 9 + k * 9 : b.x + b.w + 9 + k * 9, b.y + 4, 5, 14, line, 0.8);
      }
      r.fillRect(b.x, b.y, b.w, b.h, mix(p.walk, '#000000', 0.16));
      r.fillRect(b.x + 1, b.y + 1, b.w - 2, b.h - 3, p.walk);
      r.fillRect(b.x + WALK, b.y + WALK, b.w - WALK * 2, b.h - WALK * 2, mix(p.walk, '#3a4048', 0.35));
    }
    for (const g of t.plan.parks) r.fillRect(g.x, g.y, g.w, g.h, p.grass);
    const court = t.plan.doors.find((d) => d.place === 'court')!;
    r.fillRect(court.x - 52, court.y - 34, 104, 68, '#b5532f');
    r.strokeRect(court.x - 48, court.y - 30, 96, 60, '#ffe3c2', 2);
    r.line(court.x, court.y - 30, court.x, court.y + 30, '#ffe3c2', 2);
    r.strokeCircle(court.x, court.y, 11, '#ffe3c2', 2);
    for (const s of [-1, 1]) {
      r.fillRect(court.x + s * 48 - 2, court.y - 9, 4, 18, '#f6f1e4');
      r.strokeCircle(court.x + s * 41, court.y, 4, '#d63a20', 2);
    }

    for (const b of t.plan.buildings) {
      if (!inView(b.x + b.w / 2, b.y + b.h / 2, 110)) continue;
      const wall = p.walls[b.tone];
      const face = 25;
      r.fillPolygon([{ x: b.x + b.w, y: b.y + 8 }, { x: b.x + b.w + 9, y: b.y + 17 }, { x: b.x + b.w + 9, y: b.y + b.h }, { x: b.x + b.w, y: b.y + b.h }], '#10202c', 0.24);
      r.fillRect(b.x, b.y, b.w, b.h - face, p.roofs[b.tone]);
      r.fillRect(b.x + 4, b.y + 4, b.w - 8, b.h - face - 8, mix(p.roofs[b.tone], '#ffffff', 0.12));
      if (b.w > 50) {
        r.fillRect(b.x + b.w * 0.62, b.y + 10, 14, 10, mix(p.roofs[b.tone], '#000000', 0.25));
        r.fillRect(b.x + b.w * 0.62, b.y + 8, 14, 7, mix(p.roofs[b.tone], '#ffffff', 0.35));
      }
      const wy = b.y + b.h - face;
      r.fillRect(b.x, wy, b.w, face, wall);
      r.fillRect(b.x, wy, b.w, 3, mix(wall, '#000000', 0.22));
      const n = Math.floor((b.w - 8) / 15);
      const mid = Math.floor(n / 2);
      for (let k = 0; k < n; k++) {
        const x = b.x + (b.w - n * 15) / 2 + k * 15 + 3;
        if (b.place && Math.abs(b.x + b.w / 2 - x - 4) < 13) continue;
        if (!b.place && k === mid) r.fillRect(x, wy + 10, 9, 15, mix(wall, '#2a1a22', 0.65));
        else {
          r.fillRect(x, wy + 7, 9, 10, this.dark > 0.2 ? '#ffd884' : '#35566b');
          r.fillRect(x, wy + 7, 4, 4, '#ffffff', 0.35);
        }
      }
      if (b.place) {
        const x = b.x + b.w / 2;
        r.fillRect(x - 9, wy + 6, 18, 19, '#1c2a33');
        r.fillRect(x - 7, wy + 8, 6, 17, '#e8c15a');
        r.fillRect(x + 1, wy + 8, 6, 17, '#e8c15a');
        const label = PLACES[b.place];
        const w = r.measureText(label, { size: 10, bold: true, font: 'Figtree, sans-serif' }) + 14;
        r.fillRect(x - w / 2, wy - 13, w, 16, b.place === 'home' ? '#d63a20' : '#142a35');
        r.text(label, x, wy - 5, { size: 10, bold: true, font: 'Figtree, sans-serif', align: 'center', baseline: 'middle', color: '#fff' });
      }
    }
    for (const d of t.plan.doors) if (d.place !== 'court') r.fillRect(d.x - 9, d.y - 7, 18, 4, '#d63a20');

    for (const c of t.cars) if (inView(c.x, c.y, 40)) this.car(r, c, CAR_COLOURS[c.colour], c.own);

    type Figure = { y: number; draw: () => void };
    const figures: Figure[] = [];
    for (const w of t.walkers) if (inView(w.x, w.y, 30)) figures.push({ y: w.state === 'walk' || w.state === 'flee' || w.state === 'back' ? w.y : 0, draw: () => {
      if (w.state === 'gone') {
        // A chalk outline is all anyone sees.
        r.strokeCircle(w.x - 9, w.y, 4, '#ffffff', 1.6);
        r.line(w.x - 5, w.y, w.x + 7, w.y, '#ffffff', 1.6);
        r.line(w.x - 2, w.y, w.x + 2, w.y - 7, '#ffffff', 1.6);
        r.line(w.x + 7, w.y, w.x + 13, w.y - 4, '#ffffff', 1.6);
        r.line(w.x + 7, w.y, w.x + 13, w.y + 4, '#ffffff', 1.6);
      } else this.person(r, w.x, w.y, w.look, w.face, w.stride, w.state === 'down', 1, false, w.age);
    } });
    for (const c of t.cops) if (inView(c.x, c.y, 40)) figures.push({ y: c.y, draw: () => {
      if (c.driving) this.car(r, { x: c.x, y: c.y, angle: c.angle }, '#f4f6f7', false, true);
      else this.person(r, c.x, c.y, { skin: 2, hair: 0, style: 5, shirt: 3 }, c.face, c.stride, false, 1, true);
    } });
    if (!t.car) figures.push({ y: t.player.y, draw: () => {
      r.strokeCircle(t.player.x, t.player.y + 1, 9, '#ffffff', 1.6);
      this.person(r, t.player.x, t.player.y, this.host.look, t.player.face, t.player.stride, false, this.host.age < 13 ? 0.8 : 1, false, this.host.age);
    } });
    for (const f of figures.sort((a, b) => a.y - b.y)) f.draw();

    for (const tree of t.plan.trees) if (inView(tree.x, tree.y, 30)) {
      r.fillCircle(tree.x + 6, tree.y + 6, tree.r, '#10202c', 0.2);
      if (p.palm) {
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2 + tree.r;
          r.line(tree.x, tree.y, tree.x + Math.cos(a) * tree.r * 1.25, tree.y + Math.sin(a) * tree.r * 1.25, k % 2 ? p.leaf : mix(p.leaf, '#ffffff', 0.18), 5);
        }
        r.fillCircle(tree.x, tree.y, 3, '#6b4a33');
      } else {
        r.fillCircle(tree.x, tree.y, tree.r, p.leaf);
        r.fillCircle(tree.x - tree.r * 0.28, tree.y - tree.r * 0.28, tree.r * 0.62, mix(p.leaf, '#d8f0a0', 0.22));
      }
    }
  }

  /** Old age is evening here too. */
  private get dark(): number {
    return Math.max(0, Math.min(0.42, (this.host.age - 62) / 55));
  }

  private person(r: Renderer, x: number, y: number, look: Look, face: number, stride: number, down: boolean, k: number, cop = false, age = 30): void {
    const { ctx } = r;
    ctx.save();
    ctx.translate(x, y);
    if (down) ctx.rotate(-Math.PI / 2);
    ctx.scale(k * (face < 0 ? -1 : 1), k);
    if (!down) {
      ctx.fillStyle = '#10202c40';
      ctx.beginPath();
      ctx.ellipse(1, 5, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const swing = Math.sin(stride / 5) * 3;
    const hair = age > 48 ? mix(HAIR[look.hair], '#e9e6e2', Math.min(1, (age - 48) / 18)) : HAIR[look.hair];
    const shirt = cop ? '#1d3f78' : SHIRT[look.shirt];
    r.line(-2, 0, -2 + swing, 5, '#26323c', 3);
    r.line(2, 0, 2 - swing, 5, '#26323c', 3);
    if (look.style === 1 && !cop) r.fillRect(-6, -14, 12, 12, mix(hair, '#1a1020', 0.25));
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.roundRect(-5, -8, 10, 10, 3);
    ctx.fill();
    r.fillRect(2, -7, 3, 8, '#10202c', 0.18);
    r.line(5, -5, 6 - swing * 0.6, 0, SKIN[look.skin], 2.4);
    if (look.style === 3 && !cop) r.fillCircle(0, -13, 7.5, hair);
    if (look.style === 4 && !cop) r.fillCircle(-1, -20, 3, hair);
    r.fillCircle(0, -12, 5.6, SKIN[look.skin]);
    ctx.fillStyle = cop ? '#14294f' : hair;
    ctx.beginPath();
    ctx.arc(-0.4, -13.4, 5.8, Math.PI * 0.94, Math.PI * 2.02);
    ctx.fill();
    if (cop) r.fillRect(-1, -14.6, 9, 2, '#0e1d3a');
    r.fillCircle(2.6, -11.4, 0.9, '#20151c');
    ctx.restore();
  }

  private car(r: Renderer, c: Pick<Car, 'x' | 'y' | 'angle'>, colour: string, own: boolean, police = false): void {
    const { ctx } = r;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    const box = (x: number, y: number, w: number, h: number, q: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, q);
      ctx.fill();
    };
    box(-15, -6, 34, 17, 5, '#10202c38');
    for (const [x, y] of [[-12, -9.500], [7, -9.500], [-12, 7.500], [7, 7.500]]) box(x, y, 6, 2.6, 1, '#161b20');
    box(-17, -8.5, 34, 17, 5, colour);
    box(-17, 3, 34, 5.5, 4, '#10202c30');
    box(-8, -7, 16, 14, 3, '#23343f');
    box(-5, -6, 9, 12, 2, police ? '#f4f6f7' : mix(colour, '#ffffff', 0.18));
    box(14, -7, 3, 4, 1, '#ffeeb0');
    box(14, 3, 3, 4, 1, '#ffeeb0');
    if (police) {
      const flash = Math.floor(this.time * 7) % 2;
      box(-2, -5, 3, 5, 1, flash ? '#ff4433' : '#5a1f1a');
      box(-2, 0, 3, 5, 1, flash ? '#1c2f66' : '#4d8dff');
    }
    if (own) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-20, -11, 40, 22);
    }
    ctx.restore();
  }

  override renderUI(r: Renderer): void {
    if (this.dark) r.fillScreen('#0d1a3a', this.dark);
    const t = this.town;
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
