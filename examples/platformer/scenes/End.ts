import { ParticleSystem, Scene, type Renderer } from '../../../src/index';
import { C } from '../art';
import { Backdrop } from '../backdrop';
import { FONT } from '../shared';
import { Game, type RunResult } from './Game';

/** Result screen after reaching the hearth or running out of hearts. */
export class End extends Scene {
  private result: RunResult = { won: false, sparks: 0, total: 0, time: 0 };
  private backdrop!: Backdrop;
  private particles!: ParticleSystem;
  private ready = false;

  override create(data?: unknown): void {
    this.result = data as RunResult;
    this.backdrop = new Backdrop(this.width, this.height);
    this.particles = this.world.addSystem(new ParticleSystem());
    this.camera.lookAt(this.width / 2, this.height / 2);
    // Ignore input for a moment so a held jump doesn't skip the screen.
    this.timers.after(0.6, () => (this.ready = true));
  }

  override update(dt: number): void {
    this.backdrop.update(dt);
    if (this.result.won && this.time % 0.25 < dt) {
      this.particles.emit(this.engine.random.range(40, this.width - 40), this.height + 4, {
        count: 6,
        speed: [60, 120],
        angle: [-Math.PI * 0.6, -Math.PI * 0.4],
        life: [1, 1.8],
        color: [C.ember, C.gold, C.white, C.teal],
        size: [1, 3],
        gravity: 30,
      });
    }
    if (this.ready && this.input.isPressed('confirm')) {
      this.audio.play('blip');
      this.scenes.switch(new Game(), undefined, { fade: 0.6 });
    }
  }

  override renderBackground(r: Renderer): void {
    this.backdrop.render(r, this.time * 12, 0);
  }

  override renderUI(r: Renderer): void {
    const { won, sparks, total, time } = this.result;
    const cx = this.width / 2;
    const t = { font: FONT, shadow: C.ink, align: 'center' as const };
    r.text(won ? 'home at last' : 'the ember went out', cx, 40, { ...t, size: 16, color: won ? C.gold : '#ff8a8a' });
    r.text(won ? 'cinder reached the hearth' : 'rest, and try the cave again', cx, 62, { ...t, size: 8, color: C.white });

    const secs = Math.floor(time);
    const rows: [string, string][] = [
      ['sparks', `${sparks} / ${total}`],
      ['time', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`],
    ];
    rows.forEach(([label, value], i) => {
      const y = 88 + i * 14;
      r.text(label, cx - 6, y, { ...t, size: 8, align: 'right', color: '#b5a0aa' });
      r.text(value, cx + 6, y, { ...t, size: 8, align: 'left', color: C.white });
    });
    if (won && sparks === total) r.text('every spark found!', cx, 120, { ...t, size: 8, color: C.teal });

    const blink = Math.floor(this.time * 2) % 2 === 0;
    if (this.ready && blink) r.text('press space to play again', cx, 146, { ...t, size: 8, color: C.white });
  }
}
