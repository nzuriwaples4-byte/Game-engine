import { AnimationSystem, Animator, RenderSystem, Scene, Sprite, Transform, type Renderer } from '../../../src/index';
import { C } from '../art';
import { Backdrop } from '../backdrop';
import { FONT, getArt } from '../shared';
import { THEME } from '../sounds';
import { Game } from './Game';

export class Title extends Scene {
  private backdrop!: Backdrop;
  private blob = 0;

  override create(): void {
    const art = getArt();
    this.backdrop = new Backdrop(this.width, this.height);
    this.camera.lookAt(this.width / 2, this.height / 2);
    this.world.addSystem(new AnimationSystem());
    this.world.addSystem(new RenderSystem());

    // Cinder idles center stage, a soot blob wanders past below.
    this.world.create(
      new Transform(this.width / 2, 112),
      new Sprite(art.player, { anchorY: 1, offsetY: 7 }),
      new Animator({ idle: { frames: [0, 1], fps: 4 } }),
    );
    this.blob = this.world.create(
      new Transform(-20, 150),
      new Sprite(art.blob, { anchorY: 1, offsetY: 5 }),
      new Animator({ walk: { frames: [0, 1], fps: 4 } }),
    );
    // Starts as soon as the player first presses a key or taps (browsers block audio before that).
    this.audio.playTune(THEME);
  }

  override update(dt: number): void {
    this.backdrop.update(dt);
    const t = this.world.require(this.blob, Transform);
    t.x += 18 * dt;
    if (t.x > this.width + 20) t.teleport(-20, t.y);
    if (this.input.isPressed('mute')) this.audio.muted = !this.audio.muted;
    if (this.input.isPressed('confirm') && !this.scenes.transitioning) {
      this.audio.play('blip');
      this.scenes.switch(new Game(), undefined, { fade: 0.6 });
    }
  }

  override renderBackground(r: Renderer): void {
    this.backdrop.render(r, this.time * 14, 0);
    // The ground strip the characters stand on.
    r.fillRect(0, 155, this.width, 25, C.stoneDark);
    r.fillRect(0, 155, this.width, 2, C.moss);
    // A soft glow behind Cinder.
    const pulse = 0.18 + Math.sin(this.time * 3) * 0.05;
    r.fillCircle(this.width / 2, 104, 18, C.ember, pulse);
    r.fillCircle(this.width / 2, 104, 10, C.gold, pulse);
  }

  override renderUI(r: Renderer): void {
    const cx = this.width / 2;
    const t = { font: FONT, align: 'center' as const, shadow: C.ink };
    r.text('cinder', cx + 2, 30, { ...t, size: 32, color: C.ink, shadow: undefined });
    r.text('cinder', cx, 28, { ...t, size: 32, color: C.gold, shadow: undefined });
    r.text("a tiny ember's way home", cx, 66, { ...t, size: 8, color: C.white });

    if (Math.floor(this.time * 2) % 2 === 0) r.text('press space or tap to start', cx, 128, { ...t, size: 8, color: C.white });
    r.text('made with the kiln engine', cx, 166, { ...t, size: 8, color: '#b5a0aa', shadow: undefined });
  }
}
