import type { Engine } from '../core/Engine';
import { Transform } from '../ecs/Transform';
import { Body, Collider } from '../physics/components';
import type { Renderer } from '../render/Renderer';

/**
 * Developer overlay: FPS, entity counts, draw calls and collider outlines.
 * Toggle it with the backquote key (`) or `engine.debug.enabled = true`.
 */
export class DebugOverlay {
  enabled: boolean;
  /** Outline colliders in the top scene. */
  showColliders = true;
  toggleKey = 'Backquote';

  constructor(
    private readonly engine: Engine,
    enabled = false,
  ) {
    this.enabled = enabled;
  }

  /** @internal */
  update(): void {
    if (this.engine.input.isPressed(this.toggleKey)) this.enabled = !this.enabled;
  }

  /** @internal */
  render(r: Renderer, alpha: number): void {
    if (!this.enabled) return;
    const engine = this.engine;
    const scene = engine.scenes.current;

    if (scene && this.showColliders) {
      r.withCamera(scene.camera, alpha, () => {
        scene.world.query(Transform, Collider).each((e, t, c) => {
          const body = scene.world.get(e, Body);
          const color = c.trigger ? '#ffd84a' : !body || body.type === 'static' ? '#4aa8ff' : body.type === 'kinematic' ? '#c77dff' : '#5dff8a';
          const x = t.renderX(alpha) + c.offsetX - c.width / 2;
          const y = t.renderY(alpha) + c.offsetY - c.height / 2;
          r.strokeRect(x, y, c.width, c.height, color, 1 / scene.camera.zoom);
        });
      });
    }

    const lines = [
      `${engine.loop.fps.toFixed(0)} fps  ${engine.renderer.drawCalls} draws`,
      `scene ${engine.scenes.all.map((s) => s.constructor.name).join(' > ') || '-'}`,
      `entities ${scene?.world.entityCount ?? 0}  tweens ${scene?.tweens.count ?? 0}`,
      scene ? `camera ${scene.camera.x.toFixed(0)},${scene.camera.y.toFixed(0)} x${scene.camera.zoom.toFixed(2)}` : '',
    ].filter(Boolean);
    // Bottom-left, where game HUDs rarely are.
    const lh = 8;
    const width = Math.max(...lines.map((l) => r.measureText(l, { size: 7 }))) + 6;
    const height = lines.length * lh + 4;
    const top = r.height - height - 2;
    r.fillRect(2, top, width, height, '#000000', 0.6);
    lines.forEach((line, i) => r.text(line, 5, top + 2 + i * lh, { size: 7, color: '#d6ffe0' }));
  }
}
