# Kiln

A small, batteries-included 2D game engine for the web, written in TypeScript with zero runtime dependencies.

![Cinder, the example platformer, running inside its handheld-console page](docs/cinder.png)

Kiln gives you the pieces most 2D games need, designed to work together:

- **Fixed-timestep game loop** with render interpolation: deterministic simulation, smooth motion at any refresh rate.
- **Entity-component-system** world with cached, auto-updating queries and prioritized systems.
- **Scenes** on a stack (title, level, pause overlay...), with async preloading and fade transitions.
- **Canvas renderer** with a fixed virtual resolution, crisp pixel-art scaling and high-DPI text, plus a **camera** that follows with a deadzone, clamps to bounds, zooms and shakes.
- **Arcade physics**: gravity, drag, bounce, mass, tunnelling-free tilemap collision, one-way platforms, moving platforms that carry riders, triggers with enter/stay/exit events, collision layers and a spatial-hash broadphase.
- **Tilemaps** from ASCII art, with spawn markers, raycasts and culled drawing.
- **Input** for keyboard, mouse/touch and gamepads, with named actions. Presses are never missed or doubled, however many simulation steps run per frame.
- **Audio**: synthesized sound effects (no files needed), decoded samples, and a tiny chiptune sequencer.
- **Tweens, timers, sprite animation, particles**, an **asset loader**, and a **debug overlay** (press <kbd>`</kbd>).
- **Pixel art from text**: `Texture.fromPixels` turns strings into sprite sheets, so prototypes need no image files.

## Quick start

```sh
npm install
npm run dev        # serves the examples at http://localhost:8000
npm test           # unit tests (vitest)
npm run typecheck
npm run build      # library -> dist/, examples -> build/ (plus single-file build/<name>.html)
```

The smallest useful game ([examples/hello/main.ts](examples/hello/main.ts)):

```ts
import { Body, Collider, Engine, PhysicsSystem, Rect, RenderSystem, Scene, Shape, Transform } from 'kiln-engine';

class Player {}

class Hello extends Scene {
  create() {
    this.world.addSystem(new PhysicsSystem({ worldBounds: new Rect(0, 0, this.width, this.height) }));
    this.world.addSystem(new RenderSystem());
    this.world.create(
      new Player(),
      new Transform(this.width / 2, this.height / 2),
      new Body({ dragX: 4, dragY: 4, bounce: 0.6 }),
      new Collider(16, 16),
      Shape.rect(16, 16, '#3bd6c6'),
    );
    this.camera.lookAt(this.width / 2, this.height / 2);
  }

  update() {
    this.world.query(Player, Body).each((_e, _p, body) => {
      body.ax = this.input.axis('left', 'right') * 900;
      body.ay = this.input.axis('up', 'down') * 900;
    });
  }
}

const engine = new Engine({ width: 320, height: 180, parent: document.getElementById('game')! });
engine.input.bindAll({ left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'] });
engine.start(new Hello());
```

## Examples

| Example | What it shows |
| --- | --- |
| [`hello`](examples/hello) | One scene, one entity, physics and input, in about 40 lines. |
| [`platformer`](examples/platformer) | **Cinder**, a complete pixel-art platformer: ASCII level, autotiling, coyote time and jump buffering, squash and stretch, enemies, stomping, spikes, a jump mushroom, a moving platform, checkpoints, parallax, particles, synthesized sound and music, pause/title/end scenes and on-screen touch buttons. |
| [`arena`](examples/arena) | A top-down shooter built from shapes: zero gravity, mouse and twin-stick aiming, crowds of bodies pushing each other, waves on timers, spawn telegraphs with tweens. |
| [`fourscore`](examples/fourscore) | **Fourscore**, a life simulator in the style of BitLife, with a top-down city to walk, drive and be chased through (drawn on Kiln's canvas, with its camera, input and audio): school with marks, clubs and exams, careers with interviews, bosses and stress, money, a playable basketball career, partners with needs and trust, weddings, children, murder trials, the mob and prison, one year at a time, then carry on as your child. The rules are plain, tested functions over a JSON state; the page is HTML and SVG, using Kiln's seeded `Random` for the rest. |

## How it fits together

```
Engine ─┬─ GameLoop      fixed 60 Hz steps + interpolated rendering
        ├─ Renderer      canvas, virtual resolution, draw helpers
        ├─ Input         codes + actions, edge events per step
        ├─ AudioManager  synth / samples / music
        ├─ Assets        images, JSON, text, sounds
        └─ SceneManager ── Scene ─┬─ World (ECS) ── systems: Physics, Animation, Render, Particles, yours
                                  ├─ Camera
                                  └─ Tweens, Timers
```

Every fixed step the engine polls input, then the active scene snapshots transforms (for interpolation), runs your `update(dt)`, runs the world's systems in priority order, advances tweens, timers and the camera, and finally clears input edges. Every frame it draws each visible scene: `renderBackground` (screen space), then `renderWorld` and the systems' `render` inside the camera, then `renderUI` (screen space).

### Scenes

```ts
class Level extends Scene {
  async preload() { this.assets.image('hero', 'hero.png'); await this.assets.load(); } // shows a loading bar
  create(data) {}            // build entities; data comes from start/push/switch
  update(dt) {}              // game logic, once per fixed step
  renderBackground(r, a) {}  // skies, parallax (screen space)
  renderWorld(r, a) {}       // tilemaps, level art (world space, before sprites)
  renderUI(r, a) {}          // HUD and menus (screen space)
  onPause() {} onResume(data) {} destroy() {}
}

engine.scenes.start(new Title());
engine.scenes.push(new Pause());                       // set `transparent = true` to draw the scene below
engine.scenes.pop();
engine.scenes.switch(new Level(), { level: 2 }, { fade: 0.6 });
```

### ECS

Components are plain classes, and an entity is a number.

```ts
class Health { constructor(public hp = 3) {} }

const e = world.create(new Transform(10, 20), new Health());
world.get(e, Health)!.hp--;
world.query(Transform, Health).each((entity, t, health) => { /* typed in query order */ });
world.addSystem({ priority: 10, update(dt, world) { /* ... */ } });
world.destroy(e); // safe while iterating; ids are never reused
```

Built-in components: `Transform`, `Sprite`, `Shape`, `Animator`, `Body`, `Collider`. Built-in systems: `PhysicsSystem` (priority 0), `AnimationSystem` (50), `RenderSystem` (100) and `ParticleSystem` (110).

### Physics

```ts
const physics = world.addSystem(new PhysicsSystem({ gravityY: 900, tilemap }));
world.create(new Transform(x, y), new Body({ maxVx: 120 }), new Collider(10, 14));

physics.onTriggerEnter(Player, Coin, (player, coin) => world.destroy(coin));
physics.onCollision(Player, Enemy, (player, enemy, nx, ny) => { if (ny < 0) stomp(enemy); });
body.touching.down; body.justLanded; physics.raycast(x, y, dx, dy, 200);
```

Bodies are `dynamic` (moved by forces and collisions), `kinematic` (moved by velocity only; they push and carry dynamic bodies) or `static`. A collider without a body is static. Colliders interact only when `(a.layer & b.mask) && (b.layer & a.mask)`. `maxVx`/`maxVy` cap speed in both directions: clamp `vy` yourself for a platformer's terminal fall speed.

### Tilemaps

```ts
const { map, markers } = Tilemap.fromStrings(
  ['#..........#', '#..P....c..#', '############'],
  { '#': 1 },                                    // characters that become tiles
  { tileSize: 16, solid: [1], tileset },         // other characters become markers
);
markers.P[0]; // { tx, ty, x, y } -- spawn the player here
```

### Input

```ts
input.bindAll({ jump: ['Space', 'KeyZ', 'PadA'], left: ['ArrowLeft', 'KeyA', 'PadStickLeft'] });
input.isPressed('jump'); input.isDown('left'); input.axis('left', 'right');
input.pointer.x;                          // virtual pixels; camera.screenToWorld() for world space
input.stick; input.rightStick;            // analog gamepad sticks
input.keyDown('Space');                   // feed it from on-screen buttons
```

### Rendering, animation and effects

```ts
const hero = Texture.fromPixels(`
  .oo.
  oyyo
  .oo.
`, { o: '#5a1a0e', y: '#ffb43a' });
world.create(new Transform(x, y), new Sprite(sheet, { layer: 2 }), new Animator({ run: { frames: [1, 2, 3], fps: 12 } }));

scene.camera.follow(playerTransform, { halfLife: 0.1, deadzone: { w: 24, h: 40 } });
scene.camera.shake(0.4);
await scene.tweens.to(sprite, { alpha: 0 }, 0.3, { ease: Ease.quadOut });
scene.timers.every(0.5, spawnEnemy, 10);
particles.emit(x, y, { count: 12, speed: [40, 120], color: ['#fff', '#ffd25a'], life: [0.3, 0.6] });
```

### Audio

```ts
audio.define('jump', Sfx.jump);                                   // presets, or your own recipe:
audio.define('zap', { wave: 'sawtooth', freq: [1200, 200], duration: 0.15 });
audio.play('jump', { volume: 0.8, rateVariance: 0.05 });
audio.playTune({ bpm: 120, tracks: [{ notes: 'C4 E4 G4 - E4 C4 - -', wave: 'square' }] });
```

Browsers only start audio after a user gesture. The engine unlocks audio on the first key press, click or tap, and music queued before then starts at that moment.

## Project layout

```
src/
  core/      Engine, GameLoop, EventEmitter
  ecs/       World, Query, Transform
  scene/     Scene, SceneManager
  render/    Renderer, Camera, Texture, Sprite/Shape, RenderSystem, Color
  physics/   PhysicsSystem, Body/Collider, Collision helpers, SpatialHash
  tilemap/   Tilemap
  anim/      Ease, Tween, Timers, Animator
  particles/ ParticleSystem
  input/     Input
  audio/     AudioManager, Synth
  assets/    Assets
  debug/     DebugOverlay
tests/       unit tests for the simulation-side modules
examples/    hello, platformer (Cinder), arena
scripts/     dev server and example builds (esbuild)
```

## Design notes

- **Determinism first.** The simulation always advances in fixed steps, so physics behaves the same on a 60 Hz laptop and a 144 Hz monitor. Rendering interpolates between the last two steps, so motion stays smooth. `Random` is seedable for reproducible levels and tests.
- **Input edges per step, not per frame.** A tap shorter than a frame still registers, and a press is never seen twice when two steps run in one frame.
- **Tile collision is resolved axis by axis in sub-steps** no longer than half a tile (or half the collider), so fast bodies cannot pass through walls.
- **No hidden globals.** Each scene owns its world, camera, tweens and timers, and all of it is torn down when the scene exits. A killed tween never resumes code that awaits it, so nothing runs after its scene has gone.
