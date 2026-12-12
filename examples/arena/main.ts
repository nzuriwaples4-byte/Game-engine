/**
 * Arena: a top-down survival shooter built from flat shapes, no art assets at all.
 * Shows zero-gravity physics, crowds of bodies pushing each other, mouse aiming,
 * triggers, waves driven by timers, tweens and particles.
 */
import {
  Body,
  Collider,
  Ease,
  Engine,
  ParticleSystem,
  PhysicsSystem,
  Rect,
  RenderSystem,
  Scene,
  Sfx,
  Shape,
  Transform,
  Vec2,
  type Entity,
  type Renderer,
} from '../../src/index';

const ARENA = new Rect(0, 0, 960, 640);
const COLORS = { floor: '#0d1321', grid: '#18223a', edge: '#3bd6c6', ship: '#3bd6c6', bullet: '#ffe66d', text: '#e8f1ff', dim: '#7d8bb0' };
const Layer = { ship: 1, enemy: 2, bullet: 4 };

class Ship {
  cooldown = 0;
  hp = 5;
  invulnerable = 0;
  aim = new Vec2(1, 0);
}

type EnemyKind = 'chaser' | 'swarm' | 'brute';
const KINDS: Record<EnemyKind, { size: number; speed: number; hp: number; color: string; shape: 'rect' | 'circle'; score: number }> = {
  chaser: { size: 14, speed: 70, hp: 2, color: '#ff5d73', shape: 'rect', score: 10 },
  swarm: { size: 8, speed: 115, hp: 1, color: '#ffa552', shape: 'circle', score: 5 },
  brute: { size: 26, speed: 38, hp: 8, color: '#b48cff', shape: 'rect', score: 40 },
};

class Enemy {
  constructor(
    public kind: EnemyKind,
    public hp: number,
  ) {}
}

class Bullet {
  life = 0.9;
}

class Arena extends Scene {
  private physics!: PhysicsSystem;
  private particles!: ParticleSystem;
  private ship!: Entity;
  private score = 0;
  private wave = 0;
  private best = 0;
  private over = false;
  private telegraphs: { x: number; y: number; r: number; alpha: number }[] = [];

  override create(): void {
    this.background = COLORS.floor;
    this.physics = this.world.addSystem(new PhysicsSystem({ worldBounds: ARENA, cellSize: 48 }));
    this.world.addSystem(new RenderSystem({ camera: this.camera }));
    this.particles = this.world.addSystem(new ParticleSystem({ maxParticles: 3000 }));
    try {
      this.best = Number(localStorage.getItem('kiln-arena-best') ?? 0);
    } catch {
      this.best = 0;
    }

    this.ship = this.world.create(
      new Ship(),
      new Transform(ARENA.centerX, ARENA.centerY),
      new Body({ dragX: 8, dragY: 8, maxVx: 220, maxVy: 220 }),
      new Collider(14, 14, { layer: Layer.ship, mask: Layer.enemy }),
      Shape.circle(8, COLORS.ship, { layer: 10 }),
    );

    this.physics.onTriggerEnter(Bullet, Enemy, (bullet, enemy) => this.hitEnemy(bullet, enemy));
    this.physics.onCollision(Ship, Enemy, (_s, enemy) => this.hitShip(enemy));

    this.camera.bounds = ARENA.clone().inflate(40);
    this.camera.follow(this.world.require(this.ship, Transform), { halfLife: 0.15 });
    this.camera.snapToTarget();
    this.nextWave();
  }

  override update(dt: number): void {
    const input = this.input;
    if (this.over) {
      if (input.isPressed('fire') || input.isPressed('confirm')) this.scenes.start(new Arena(), undefined, { fade: 0.4 });
      return;
    }
    const ship = this.world.require(this.ship, Ship);
    const t = this.world.require(this.ship, Transform);
    const body = this.world.require(this.ship, Body);

    // Move: keyboard or left stick, with acceleration and drag for a weighty feel.
    const move = new Vec2(input.axis('left', 'right') + input.stick.x, input.axis('up', 'down') + input.stick.y).limit(1);
    body.ax = move.x * 1400;
    body.ay = move.y * 1400;

    // Aim: right stick if it is being used, else towards the mouse.
    const stick = input.rightStick;
    if (Math.hypot(stick.x, stick.y) > 0.3) ship.aim.set(stick.x, stick.y).normalize();
    else {
      const m = this.camera.screenToWorld(input.pointer.x, input.pointer.y);
      ship.aim.set(m.x - t.x, m.y - t.y).normalize();
    }
    t.rotation = ship.aim.angle;

    ship.cooldown -= dt;
    const firing = input.isDown('fire') || Math.hypot(stick.x, stick.y) > 0.3;
    if (firing && ship.cooldown <= 0) {
      ship.cooldown = 0.11;
      this.fire(t, ship.aim);
    }

    if (ship.invulnerable > 0) ship.invulnerable -= dt;
    const shape = this.world.require(this.ship, Shape);
    shape.alpha = ship.invulnerable > 0 && Math.floor(ship.invulnerable * 20) % 2 ? 0.3 : 1;

    // Enemies steer towards the ship.
    this.world.query(Enemy, Transform, Body).each((_e, enemy, et, eb) => {
      const k = KINDS[enemy.kind];
      const dir = new Vec2(t.x - et.x, t.y - et.y).normalize();
      eb.vx += (dir.x * k.speed - eb.vx) * Math.min(1, dt * 4);
      eb.vy += (dir.y * k.speed - eb.vy) * Math.min(1, dt * 4);
    });

    this.world.query(Bullet, Transform).each((e, b, bt) => {
      b.life -= dt;
      if (b.life <= 0 || !ARENA.contains(bt.x, bt.y)) this.world.destroy(e);
    });

    if (this.world.query(Enemy).size === 0 && this.telegraphs.length === 0 && !this.timers.count) {
      this.timers.after(1.2, () => this.nextWave());
    }
  }

  private fire(t: Transform, aim: Vec2): void {
    const spread = (this.engine.random.next() - 0.5) * 0.08;
    const dir = aim.clone().rotate(spread);
    this.world.create(
      new Bullet(),
      new Transform(t.x + dir.x * 12, t.y + dir.y * 12),
      new Body({ vx: dir.x * 520, vy: dir.y * 520, type: 'kinematic' }),
      new Collider(6, 6, { trigger: true, layer: Layer.bullet, mask: Layer.enemy }),
      Shape.circle(2.5, COLORS.bullet, { layer: 5 }),
    );
    this.audio.play('laser', { volume: 0.35, rateVariance: 0.08 });
  }

  private nextWave(): void {
    this.wave++;
    const rng = this.engine.random;
    const count = 4 + this.wave * 3;
    for (let i = 0; i < count; i++) {
      const kind: EnemyKind = this.wave >= 3 && rng.chance(0.12) ? 'brute' : rng.chance(0.4) ? 'swarm' : 'chaser';
      // Spawn somewhere in the arena but away from the ship.
      const ship = this.world.require(this.ship, Transform);
      let x = 0;
      let y = 0;
      do {
        x = rng.range(ARENA.x + 30, ARENA.right - 30);
        y = rng.range(ARENA.y + 30, ARENA.bottom - 30);
      } while (Math.hypot(x - ship.x, y - ship.y) < 160);
      this.telegraph(x, y, kind, rng.range(0, 0.8));
    }
  }

  /** Shows a shrinking ring, then spawns the enemy inside it. */
  private telegraph(x: number, y: number, kind: EnemyKind, delay: number): void {
    const ring = { x, y, r: 30, alpha: 0 };
    this.telegraphs.push(ring);
    this.tweens.to(ring, { r: KINDS[kind].size / 2, alpha: 1 }, 0.6, { delay, ease: Ease.quadIn }).then(() => {
      this.telegraphs.splice(this.telegraphs.indexOf(ring), 1);
      if (this.over) return;
      const k = KINDS[kind];
      const e = this.world.create(
        new Enemy(kind, k.hp),
        new Transform(x, y, 0, 0.2, 0.2),
        new Body({ mass: k.size / 10 }),
        new Collider(k.size, k.size, { layer: Layer.enemy, mask: Layer.enemy | Layer.ship | Layer.bullet }),
        k.shape === 'rect' ? Shape.rect(k.size, k.size, k.color, { layer: 6 }) : Shape.circle(k.size / 2, k.color, { layer: 6 }),
      );
      this.tweens.to(this.world.require(e, Transform), { scaleX: 1, scaleY: 1 }, 0.25, { ease: Ease.backOut });
    });
  }

  private hitEnemy(bullet: Entity, enemy: Entity): void {
    const e = this.world.get(enemy, Enemy);
    const bt = this.world.get(bullet, Transform);
    if (!e || !bt) return;
    this.world.destroy(bullet);
    e.hp--;
    const et = this.world.require(enemy, Transform);
    const k = KINDS[e.kind];
    this.particles.emit(bt.x, bt.y, { count: 4, speed: [40, 120], life: [0.1, 0.3], color: [COLORS.bullet, '#ffffff'], size: 2 });
    if (e.hp > 0) {
      // Knock back and squash briefly.
      const eb = this.world.require(enemy, Body);
      const push = new Vec2(et.x - bt.x, et.y - bt.y).normalize().scale(120 / (k.size / 10));
      eb.vx += push.x;
      eb.vy += push.y;
      et.scaleX = et.scaleY = 1.25;
      this.tweens.to(et, { scaleX: 1, scaleY: 1 }, 0.12);
      this.audio.play('blip', { volume: 0.3, rate: 1.6 });
      return;
    }
    this.world.destroy(enemy);
    this.score += k.score;
    this.camera.shake(e.kind === 'brute' ? 0.45 : 0.15);
    this.audio.play(e.kind === 'brute' ? 'explosion' : 'pop', { volume: 0.5, rateVariance: 0.1 });
    this.particles.emit(et.x, et.y, {
      count: e.kind === 'brute' ? 60 : 18,
      speed: [40, e.kind === 'brute' ? 260 : 160],
      life: [0.3, 0.8],
      size: [2, 4],
      endSize: 0,
      color: [k.color, '#ffffff'],
      drag: 3,
    });
  }

  private hitShip(enemy: Entity): void {
    const ship = this.world.require(this.ship, Ship);
    if (ship.invulnerable > 0 || this.over) return;
    ship.hp--;
    ship.invulnerable = 1.2;
    const t = this.world.require(this.ship, Transform);
    const et = this.world.require(enemy, Transform);
    const b = this.world.require(this.ship, Body);
    const away = new Vec2(t.x - et.x, t.y - et.y).normalize().scale(380);
    b.vx = away.x;
    b.vy = away.y;
    this.camera.shake(0.6);
    this.audio.play('hurt');
    this.particles.emit(t.x, t.y, { count: 24, speed: [60, 200], life: [0.3, 0.7], color: [COLORS.ship, '#ffffff'], size: 3, drag: 2 });
    if (ship.hp <= 0) this.gameOver();
  }

  private gameOver(): void {
    this.over = true;
    const t = this.world.require(this.ship, Transform);
    this.particles.emit(t.x, t.y, { count: 120, speed: [40, 320], life: [0.5, 1.4], color: [COLORS.ship, '#ffffff', COLORS.bullet], size: [2, 5], endSize: 0, drag: 2 });
    this.world.destroy(this.ship);
    this.audio.play('explosion');
    this.camera.follow(null);
    if (this.score > this.best) {
      this.best = this.score;
      try {
        localStorage.setItem('kiln-arena-best', String(this.best));
      } catch {
        /* storage unavailable */
      }
    }
  }

  override renderWorld(r: Renderer): void {
    const view = this.camera.view;
    const step = 40;
    for (let x = Math.ceil(view.left / step) * step; x < view.right; x += step) {
      if (x >= ARENA.x && x <= ARENA.right) r.line(x, Math.max(ARENA.y, view.top), x, Math.min(ARENA.bottom, view.bottom), COLORS.grid);
    }
    for (let y = Math.ceil(view.top / step) * step; y < view.bottom; y += step) {
      if (y >= ARENA.y && y <= ARENA.bottom) r.line(Math.max(ARENA.x, view.left), y, Math.min(ARENA.right, view.right), y, COLORS.grid);
    }
    r.strokeRect(ARENA.x - 2, ARENA.y - 2, ARENA.w + 4, ARENA.h + 4, COLORS.edge, 2);
    for (const ring of this.telegraphs) {
      r.ctx.globalAlpha = ring.alpha;
      r.strokeCircle(ring.x, ring.y, ring.r, '#ff5d73', 1.5);
      r.ctx.globalAlpha = 1;
    }
    // Aim line from the ship.
    if (!this.over && this.world.isAlive(this.ship)) {
      const t = this.world.require(this.ship, Transform);
      const aim = this.world.require(this.ship, Ship).aim;
      r.line(t.x + aim.x * 11, t.y + aim.y * 11, t.x + aim.x * 20, t.y + aim.y * 20, '#ffffff', 2);
    }
  }

  override renderUI(r: Renderer): void {
    const text = { font: 'ui-monospace, monospace', size: 12, color: COLORS.text, bold: true };
    r.text(`score ${this.score}`, 12, 10, text);
    r.text(`wave ${this.wave}`, this.width / 2, 10, { ...text, align: 'center' });
    r.text(`best ${Math.max(this.best, this.score)}`, this.width - 12, 10, { ...text, align: 'right', color: COLORS.dim });
    const hp = this.world.get(this.ship, Ship)?.hp ?? 0;
    for (let i = 0; i < 5; i++) r.fillRect(12 + i * 12, 28, 9, 5, i < hp ? COLORS.ship : '#26324d');
    if (this.over) {
      r.fillScreen('#000000', 0.5);
      r.text('game over', this.width / 2, this.height / 2 - 20, { ...text, size: 28, align: 'center' });
      r.text('click or press space to play again', this.width / 2, this.height / 2 + 18, { ...text, color: COLORS.dim, align: 'center' });
    } else if (this.time < 4) {
      r.text('wasd move · mouse aim · hold click to fire', this.width / 2, this.height - 22, {
        ...text,
        color: COLORS.dim,
        align: 'center',
        alpha: Math.min(1, 4 - this.time),
      });
    }
  }
}

const engine = new Engine({
  width: 480,
  height: 270,
  parent: document.getElementById('game')!,
  pixelArt: false,
  background: '#070b14',
});
engine.input.bindAll({
  left: ['KeyA', 'ArrowLeft', 'PadLeft'],
  right: ['KeyD', 'ArrowRight', 'PadRight'],
  up: ['KeyW', 'ArrowUp', 'PadUp'],
  down: ['KeyS', 'ArrowDown', 'PadDown'],
  fire: ['Mouse0', 'Space', 'PadRT'],
  confirm: ['Enter', 'PadA', 'PadStart'],
});
engine.audio.defineAll({
  laser: Sfx.laser,
  blip: Sfx.blip,
  hurt: Sfx.hurt,
  explosion: Sfx.explosion,
  pop: { wave: 'noise', freq: [900, 200], duration: 0.15, volume: 0.25 },
});
engine.start(new Arena());
(window as unknown as { engine: Engine }).engine = engine;
