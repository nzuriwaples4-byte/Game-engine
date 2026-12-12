// The smallest useful Kiln game: a square you move around that bounces off the screen edges.
import { Body, Collider, Engine, PhysicsSystem, Rect, RenderSystem, Scene, Shape, Transform, type Renderer } from '../../src/index';

class Player {}

class Hello extends Scene {
  override create() {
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

  override update() {
    const speed = 900;
    this.world.query(Player, Body).each((_e, _p, body) => {
      body.ax = this.input.axis('left', 'right') * speed;
      body.ay = this.input.axis('up', 'down') * speed;
    });
  }

  override renderUI(r: Renderer) {
    r.text('arrow keys or WASD', 8, 8, { size: 10, color: '#fbe3cf' });
  }
}

const engine = new Engine({ width: 320, height: 180, parent: document.getElementById('game')!, background: '#1b0f1d' });
engine.input.bindAll({
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
});
engine.start(new Hello());
