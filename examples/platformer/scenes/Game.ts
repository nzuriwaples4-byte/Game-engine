import {
  AnimationSystem,
  Animator,
  Body,
  Collider,
  Ease,
  ParticleSystem,
  PhysicsSystem,
  Rect,
  RenderSystem,
  Scene,
  Sprite,
  Tilemap,
  Transform,
  approach,
  damp,
  type Entity,
  type Renderer,
} from '../../../src/index';
import { C, TILE } from '../art';
import { Backdrop } from '../backdrop';
import { Blob, Checkpoint, Hearth, JumpPad, Layer, Mover, Player, Spark } from '../game-components';
import { LEVEL } from '../level';
import { getArt, FONT } from '../shared';
import { End } from './End';
import { Pause } from './Pause';

// Movement tuning (pixels and seconds).
const RUN_SPEED = 100;
const GROUND_ACCEL = 900;
const GROUND_DECEL = 1100;
const AIR_ACCEL = 620;
const GRAVITY = 900;
const FALL_GRAVITY_SCALE = 1.5;
const JUMP_SPEED = 330;
const STOMP_BOUNCE = 260;
const PAD_LAUNCH = 560;
const COYOTE_TIME = 0.09;
const JUMP_BUFFER = 0.12;
const MAX_FALL_SPEED = 380;
const MAX_HEARTS = 3;

export interface RunResult {
  won: boolean;
  sparks: number;
  total: number;
  time: number;
}

/** The level: Cinder runs right through the cave to reach the hearth. */
export class Game extends Scene {
  private map!: Tilemap;
  private physics!: PhysicsSystem;
  private particles!: ParticleSystem;
  private backdrop!: Backdrop;
  private player!: Entity;
  private spawn = { x: 0, y: 0 };
  private hearthPos = { x: 0, y: 0 };
  private hearts = MAX_HEARTS;
  private sparks = 0;
  private totalSparks = 0;
  private playTime = 0;
  private finished = false;
  private hintTime = 6;

  override create(): void {
    const art = getArt();
    this.backdrop = new Backdrop(this.width, this.height);

    // ----- level geometry
    const { map, markers } = Tilemap.fromStrings(
      LEVEL,
      { '#': TILE.fill, '=': TILE.oneWay, '^': TILE.spikes },
      { tileSize: 16, solid: [TILE.top, TILE.fill], oneWay: [TILE.oneWay], tileset: art.tiles },
    );
    // Simple autotiling: stone with open air above it gets the glowing moss top.
    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        if (map.get(tx, ty) === TILE.fill && !map.isSolid(tx, ty - 1) && ty > 0) map.set(tx, ty, TILE.top);
      }
    }
    this.map = map;

    // ----- systems
    this.physics = this.world.addSystem(new PhysicsSystem({ gravityY: GRAVITY, tilemap: map }));
    this.world.addSystem(new AnimationSystem());
    this.world.addSystem(new RenderSystem({ camera: this.camera }));
    this.particles = this.world.addSystem(new ParticleSystem());

    // ----- entities from the map's markers
    const start = markers.P![0]!;
    this.spawn = { x: start.x, y: start.y };
    this.player = this.world.create(
      new Player(),
      new Transform(start.x, start.y),
      // No maxVy here: it caps both directions and would clip the mushroom launch. Falls are capped in updatePlayer.
      new Body(),
      new Collider(8, 12, { offsetY: 1, layer: Layer.player }),
      new Sprite(art.player, { anchorY: 1, offsetY: 7, layer: 10 }),
      new Animator(
        {
          idle: { frames: [0, 1], fps: 4 },
          run: { frames: [2, 3, 4, 3], fps: 12 },
          jump: { frames: [5] },
          fall: { frames: [6] },
        },
        'idle',
      ),
    );

    for (const m of markers.s ?? []) {
      const e = this.world.create(
        new Spark(),
        new Transform(m.x, m.y),
        new Collider(8, 8, { trigger: true, layer: Layer.item, mask: Layer.player }),
        new Sprite(art.spark, { layer: 5 }),
        new Animator({ spin: { frames: [0, 1, 2, 1], fps: 8 } }),
      );
      // Spin and bob gently, each spark slightly out of phase with its neighbours.
      this.world.require(e, Animator).frameIndex = m.tx % 4;
      const sprite = this.world.require(e, Sprite);
      sprite.offsetY = -1.5;
      this.tweens.to(sprite, { offsetY: 1.5 }, 0.8, { ease: Ease.sineInOut, yoyo: true, repeat: -1, delay: (m.tx % 5) * 0.15 });
      this.totalSparks++;
    }

    for (const m of markers.b ?? []) {
      this.world.create(
        new Blob(m.tx % 2 ? 1 : -1),
        new Transform(m.x, m.y),
        new Body({ maxVy: 380 }),
        new Collider(12, 9, { offsetY: 0.5, trigger: true, layer: Layer.enemy, mask: Layer.player }),
        new Sprite(art.blob, { anchorY: 1, offsetY: 5, layer: 8 }),
        new Animator({ walk: { frames: [0, 1], fps: 4 } }),
      );
    }

    for (const m of markers.J ?? []) {
      this.world.create(
        new JumpPad(),
        new Transform(m.x, m.y),
        new Collider(14, 6, { offsetY: 4, trigger: true, layer: Layer.item, mask: Layer.player }),
        new Sprite(art.pad, { anchorY: 1, offsetY: 8, layer: 4 }),
        new Animator({ rest: { frames: [0] }, boing: { frames: [1, 0], fps: 8, loop: false } }, 'rest'),
      );
    }

    for (const m of markers.C ?? []) {
      this.world.create(
        new Checkpoint(),
        new Transform(m.x, m.y),
        new Collider(10, 16, { trigger: true, layer: Layer.item, mask: Layer.player }),
        new Sprite(art.lantern, { layer: 3 }),
      );
    }

    for (const m of markers.H ?? []) {
      this.hearthPos = { x: m.x, y: m.y - 8 };
      this.world.create(
        new Hearth(),
        new Transform(m.x, m.y - 8),
        new Collider(18, 24, { offsetY: 4, trigger: true, layer: Layer.item, mask: Layer.player }),
        new Sprite(art.hearth, { layer: 3 }),
      );
    }

    const left = markers.M?.[0];
    const right = markers.m?.[0];
    if (left && right) {
      const width = 48;
      this.world.create(
        new Mover(left.x, right.x, 42),
        new Transform(left.x, left.y - 4),
        new Body({ type: 'kinematic', vx: 42 }),
        new Collider(width, 8, { layer: Layer.solid, mask: Layer.player }),
        new Sprite(art.plank, { layer: 2 }),
      );
    }

    // ----- interactions
    this.physics.onTriggerEnter(Player, Spark, (_p, spark) => this.collectSpark(spark));
    this.physics.onTriggerEnter(Player, Blob, (_p, blob) => this.touchBlob(blob));
    this.physics.onTriggerStay(Player, Blob, (_p, blob) => this.touchBlob(blob));
    this.physics.onTriggerEnter(Player, JumpPad, (_p, pad) => this.bounceOnPad(pad));
    this.physics.onTriggerEnter(Player, Checkpoint, (_p, cp) => this.lightCheckpoint(cp));
    this.physics.onTriggerEnter(Player, Hearth, () => this.reachHearth());

    // ----- camera
    this.camera.bounds = map.bounds;
    this.camera.follow(this.world.get(this.player, Transform)!, { halfLife: 0.12, deadzone: { w: 24, h: 48 }, offsetY: -8 });
    this.camera.snapToTarget();
  }

  override update(dt: number): void {
    this.backdrop.update(dt);
    if (!this.finished) this.playTime += dt;
    this.hintTime -= dt;

    if (this.input.isPressed('pause')) this.scenes.push(new Pause());
    if (this.input.isPressed('mute')) this.audio.muted = !this.audio.muted;

    this.updatePlayer(dt);
    this.updateBlobs();
    this.updateMovers();

    // The hearth breathes fire.
    if (this.time % 0.05 < dt) {
      this.particles.emit(this.hearthPos.x, this.hearthPos.y + 6, {
        count: 1,
        speed: [10, 30],
        angle: [-Math.PI * 0.65, -Math.PI * 0.35],
        life: [0.4, 0.8],
        size: [2, 3],
        endSize: 0,
        color: [C.ember, C.gold, '#ff9a3a'],
        gravity: -40,
        spreadX: 4,
      });
    }
  }

  // ------------------------------------------------------------------ player

  private updatePlayer(dt: number): void {
    const w = this.world;
    const p = w.require(this.player, Player);
    const t = w.require(this.player, Transform);
    const b = w.require(this.player, Body);
    const sprite = w.require(this.player, Sprite);
    const anim = w.require(this.player, Animator);
    const grounded = b.touching.down;

    const dir = p.frozen ? 0 : this.input.axis('left', 'right');
    if (dir !== 0) {
      p.facing = dir > 0 ? 1 : -1;
      this.hintTime = Math.min(this.hintTime, 1.5);
    }

    // Run: accelerate towards the target speed, decelerate faster than we speed up.
    const accel = grounded ? (dir !== 0 ? GROUND_ACCEL : GROUND_DECEL) : AIR_ACCEL;
    b.vx = approach(b.vx, dir * RUN_SPEED, accel * dt);

    // Jump with coyote time and input buffering.
    p.coyote = grounded ? COYOTE_TIME : p.coyote - dt;
    p.jumpBuffer = !p.frozen && this.input.isPressed('jump') ? JUMP_BUFFER : p.jumpBuffer - dt;
    if (p.jumpBuffer > 0 && p.coyote > 0) {
      b.vy = -JUMP_SPEED;
      p.jumpBuffer = 0;
      p.coyote = 0;
      p.jumping = true;
      this.squash(t, 0.7, 1.3);
      this.dust(t.x, t.y + 7, 6);
      this.audio.play('jump', { rateVariance: 0.05 });
    }
    // Releasing the button early cuts the jump short.
    if (p.jumping && b.vy < 0 && !this.input.isDown('jump')) {
      b.vy *= 0.5;
      p.jumping = false;
    }
    if (b.vy >= 0) p.jumping = false;
    // Fall faster than we rise (snappier, less floaty), up to a terminal speed.
    b.gravityScale = b.vy > 0 ? FALL_GRAVITY_SCALE : 1;
    if (b.vy > MAX_FALL_SPEED) b.vy = MAX_FALL_SPEED;

    if (b.justLanded) {
      this.squash(t, 1.3, 0.72);
      this.dust(t.x, t.y + 7, 4);
      this.audio.play('land', { volume: 0.6 });
    }

    // Recover from squash and stretch.
    t.scaleX = damp(t.scaleX, 1, 0.06, dt);
    t.scaleY = damp(t.scaleY, 1, 0.06, dt);

    if (!grounded) anim.play(b.vy < 0 ? 'jump' : 'fall');
    else anim.play(Math.abs(b.vx) > 12 ? 'run' : 'idle');
    sprite.flipX = p.facing < 0;

    // Embers trail off a running Cinder.
    if (grounded && Math.abs(b.vx) > 60 && this.time % 0.12 < dt) {
      this.particles.emit(t.x - p.facing * 4, t.y - 4, {
        count: 1,
        speed: [5, 15],
        angle: [-Math.PI * 0.75, -Math.PI * 0.25],
        life: [0.3, 0.5],
        size: 1,
        color: [C.ember, C.gold],
        gravity: -30,
      });
    }

    // Invulnerability blink and hit flash.
    if (p.invulnerable > 0) {
      p.invulnerable -= dt;
      sprite.alpha = Math.floor(p.invulnerable * 16) % 2 === 0 ? 1 : 0.25;
    } else {
      sprite.alpha = 1;
    }
    p.flash -= dt;
    sprite.flashColor = p.flash > 0 ? '#ffffff' : null;

    // Camera looks ahead in the direction we face.
    this.camera.follow(t, { halfLife: 0.12, deadzone: { w: 24, h: 48 }, offsetX: p.facing * 24, offsetY: -8 });

    // Hazards.
    if (!p.frozen && this.touchingSpikes(t)) this.hurt(t.x - p.facing, true);
    if (t.y > this.map.pixelHeight + 32) {
      this.hurt(t.x, false);
      this.respawn();
    }
  }

  private touchingSpikes(t: Transform): boolean {
    // Only the lower, pointy part of a spike tile hurts.
    const feet = new Rect(t.x - 3, t.y - 4, 6, 11);
    let hit = false;
    this.map.forEachIn(feet, (tx, ty, id) => {
      if (id === TILE.spikes && feet.bottom > this.map.toWorldY(ty) + 9 && feet.right > this.map.toWorldX(tx)) hit = true;
    });
    return hit;
  }

  private squash(t: Transform, sx: number, sy: number): void {
    t.scaleX = sx;
    t.scaleY = sy;
  }

  private dust(x: number, y: number, count: number): void {
    this.particles.emit(x, y, {
      count,
      speed: [15, 45],
      angle: [Math.PI, Math.PI * 2],
      life: [0.25, 0.45],
      size: [2, 3],
      endSize: 0,
      color: ['#8a6a7a', '#b5a0aa'],
      gravity: 60,
      drag: 3,
    });
  }

  private hurt(fromX: number, knockUp: boolean): void {
    const p = this.world.require(this.player, Player);
    if (p.invulnerable > 0 || p.frozen) return;
    const t = this.world.require(this.player, Transform);
    const b = this.world.require(this.player, Body);
    this.hearts--;
    p.invulnerable = 1.4;
    p.flash = 0.12;
    p.jumping = false;
    b.vx = (t.x < fromX ? -1 : 1) * 160;
    if (knockUp) b.vy = -280;
    this.camera.shake(0.5);
    this.audio.play('hurt');
    this.particles.emit(t.x, t.y, { count: 14, speed: [40, 110], life: [0.3, 0.6], color: [C.ember, C.white, C.heart], size: 2 });
    if (this.hearts <= 0) this.lose();
  }

  private respawn(): void {
    const t = this.world.require(this.player, Transform);
    const b = this.world.require(this.player, Body);
    t.teleport(this.spawn.x, this.spawn.y);
    b.vx = b.vy = 0;
    this.camera.snapToTarget();
  }

  // ------------------------------------------------------------------ the rest of the cast

  private updateBlobs(): void {
    this.world.query(Blob, Transform, Body, Sprite).each((_e, blob, t, b, sprite) => {
      if (b.touching.left) blob.dir = 1;
      else if (b.touching.right) blob.dir = -1;
      else if (b.touching.down) {
        // Turn around at ledges and before spikes.
        const aheadX = t.x + blob.dir * 8;
        const ahead = this.map.getAt(aheadX, t.y);
        const below = this.map.toTileY(t.y + 8);
        const tx = this.map.toTileX(aheadX);
        if (!this.map.isSolid(tx, below) || ahead === TILE.spikes) blob.dir = blob.dir === 1 ? -1 : 1;
      }
      b.vx = blob.dir * blob.speed;
      sprite.flipX = blob.dir < 0;
    });
  }

  private updateMovers(): void {
    this.world.query(Mover, Transform, Body).each((_e, m, t, b) => {
      if (t.x <= m.minX) b.vx = m.speed;
      else if (t.x >= m.maxX) b.vx = -m.speed;
    });
  }

  private collectSpark(spark: Entity): void {
    const t = this.world.get(spark, Transform);
    if (!t) return;
    this.particles.emit(t.x, t.y, { count: 10, speed: [30, 80], life: [0.3, 0.6], color: [C.gold, C.white], size: [1, 2], drag: 2 });
    this.world.destroy(spark);
    this.sparks++;
    this.audio.play('coin', { rateVariance: 0.03 });
  }

  private touchBlob(blob: Entity): void {
    const p = this.world.require(this.player, Player);
    const pt = this.world.require(this.player, Transform);
    const pb = this.world.require(this.player, Body);
    const bt = this.world.get(blob, Transform);
    if (!bt || p.frozen) return;
    const playerFeet = pt.y + 7;
    const blobTop = bt.y - 4;
    if (pb.vy > 0 && playerFeet - blobTop < 8) {
      // Stomp!
      this.world.destroy(blob);
      const held = this.input.isDown('jump');
      pb.vy = held ? -JUMP_SPEED * 1.15 : -STOMP_BOUNCE;
      p.jumping = held;
      this.squash(pt, 1.25, 0.8);
      this.camera.shake(0.3);
      this.audio.play('stomp');
      this.particles.emit(bt.x, bt.y, { count: 18, speed: [30, 120], life: [0.3, 0.7], color: ['#2f2838', '#4a4157', '#120c17'], size: [2, 4], gravity: 200 });
    } else {
      this.hurt(bt.x, true);
    }
  }

  private bounceOnPad(pad: Entity): void {
    const pb = this.world.require(this.player, Body);
    const pt = this.world.require(this.player, Transform);
    const p = this.world.require(this.player, Player);
    if (pb.vy < 0) return; // only when coming down or walking on
    pb.vy = -PAD_LAUNCH;
    p.jumping = false;
    this.squash(pt, 0.6, 1.45);
    this.world.get(pad, Animator)?.play('boing', true);
    this.audio.play('boing');
    const t = this.world.require(pad, Transform);
    this.particles.emit(t.x, t.y, { count: 12, speed: [40, 90], angle: [-Math.PI, 0], life: [0.3, 0.5], color: [C.teal, '#c4fff7'], size: 2 });
  }

  private lightCheckpoint(cp: Entity): void {
    const c = this.world.require(cp, Checkpoint);
    if (c.lit) return;
    c.lit = true;
    this.world.require(cp, Sprite).frame = 1;
    const t = this.world.require(cp, Transform);
    this.spawn = { x: t.x, y: t.y };
    this.audio.play('checkpoint');
    this.particles.emit(t.x, t.y - 4, { count: 16, speed: [20, 70], life: [0.4, 0.8], color: [C.gold, C.white], size: [1, 2], gravity: -20 });
  }

  private reachHearth(): void {
    if (this.finished) return;
    this.finished = true;
    const p = this.world.require(this.player, Player);
    p.frozen = true;
    this.audio.play('win');
    const { x, y } = this.hearthPos;
    this.timers.every(0.1, () => this.particles.emit(x, y, { count: 8, speed: [40, 140], life: [0.5, 1], color: [C.ember, C.gold, C.white], size: [2, 3], endSize: 0, gravity: -30 }), 8);
    this.timers.after(1.6, () => this.scenes.switch(new End(), this.result(true), { fade: 1 }));
  }

  private lose(): void {
    this.finished = true;
    this.world.require(this.player, Player).frozen = true;
    this.audio.play('lose');
    this.timers.after(1.2, () => this.scenes.switch(new End(), this.result(false), { fade: 1 }));
  }

  private result(won: boolean): RunResult {
    return { won, sparks: this.sparks, total: this.totalSparks, time: this.playTime };
  }

  // ------------------------------------------------------------------ drawing

  override renderBackground(r: Renderer, alpha: number): void {
    const cam = this.camera.renderPosition(alpha);
    this.backdrop.render(r, cam.x, cam.y);
  }

  override renderWorld(r: Renderer): void {
    this.map.render(r, this.camera.view);
  }

  override renderUI(r: Renderer): void {
    const art = getArt();
    const text = { font: FONT, size: 8, color: C.white, shadow: C.ink };

    for (let i = 0; i < MAX_HEARTS; i++) r.drawTexture(art.heart, i < this.hearts ? 0 : 1, 8 + i * 10, 8, { anchorX: 0, anchorY: 0 });

    const label = `${this.sparks}/${this.totalSparks}`;
    const lw = r.measureText(label, text);
    r.text(label, this.width - 8, 7, { ...text, align: 'right' });
    r.drawTexture(art.spark, 0, this.width - 14 - lw, 11);

    const secs = Math.floor(this.playTime);
    r.text(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, this.width / 2, 7, { ...text, align: 'center' });

    if (this.audio.muted) r.text('muted', this.width - 8, 18, { ...text, size: 8, align: 'right', color: '#b5a0aa' });

    if (this.hintTime > 0) {
      const a = Math.min(1, this.hintTime);
      r.text('arrows move  ·  space jump  ·  esc pause', this.width / 2, this.height - 14, { ...text, align: 'center', alpha: a });
    }
  }
}
