import { Scene, type Renderer } from '../../../src/index';
import { C } from '../art';
import { FONT } from '../shared';
import { Game } from './Game';

/** Overlay pushed on top of the game. The game keeps drawing underneath but stops updating. */
export class Pause extends Scene {
  override transparent = true;

  override create(): void {
    this.audio.play('blip');
  }

  override update(): void {
    if (this.input.isPressed('pause')) {
      this.audio.play('blip');
      this.scenes.pop();
    } else if (this.input.isPressed('restart')) {
      this.scenes.start(new Game(), undefined, { fade: 0.6 });
    } else if (this.input.isPressed('mute')) {
      this.audio.muted = !this.audio.muted;
    }
  }

  override renderUI(r: Renderer): void {
    const cx = this.width / 2;
    const cy = this.height / 2;
    r.fillScreen(C.sky0, 0.72);
    const t = { font: FONT, color: C.white, shadow: C.ink, align: 'center' as const };
    r.text('paused', cx, cy - 28, { ...t, size: 16, color: C.gold });
    r.text('esc  resume', cx, cy - 2, { ...t, size: 8 });
    r.text('r  restart level', cx, cy + 10, { ...t, size: 8 });
    r.text(`m  sound ${this.audio.muted ? 'off' : 'on'}`, cx, cy + 22, { ...t, size: 8 });
  }
}
