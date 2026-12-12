import { Transform } from '../ecs/Transform';
import type { Entity, System, World } from '../ecs/World';
import type { Camera } from './Camera';
import { Shape, Sprite } from './components';
import type { Renderer } from './Renderer';

interface DrawItem {
  entity: Entity;
  layer: number;
  y: number;
  sprite: Sprite | null;
  shape: Shape | null;
  transform: Transform;
}

export interface RenderSystemOptions {
  /** Camera used for culling. Off-screen entities are skipped when provided. */
  camera?: Camera;
  /** Within a layer, draw entities with larger y on top (top-down games). Default false. */
  ySort?: boolean;
  /** Extra margin in pixels around the view before an entity counts as off-screen. Default 32. */
  cullMargin?: number;
}

/** Draws every entity with a Transform and a Sprite or Shape, sorted by layer. */
export class RenderSystem implements System {
  priority = 100;
  camera: Camera | null;
  ySort: boolean;
  cullMargin: number;
  /** Entities drawn last frame (after culling). */
  drawn = 0;

  private readonly items: DrawItem[] = [];

  constructor(options: RenderSystemOptions = {}) {
    this.camera = options.camera ?? null;
    this.ySort = options.ySort ?? false;
    this.cullMargin = options.cullMargin ?? 32;
  }

  render(renderer: Renderer, alpha: number, world: World): void {
    const items = this.items;
    items.length = 0;
    const view = this.camera?.view.inflate(this.cullMargin) ?? null;

    world.query(Transform, Sprite).each((entity, t, sprite) => {
      if (!sprite.visible || sprite.alpha <= 0) return;
      const x = t.renderX(alpha);
      const y = t.renderY(alpha);
      if (view) {
        const r = Math.max(sprite.texture.frameWidth, sprite.texture.frameHeight) * Math.max(Math.abs(t.scaleX), Math.abs(t.scaleY));
        if (x + r < view.left || x - r > view.right || y + r < view.top || y - r > view.bottom) return;
      }
      items.push({ entity, layer: sprite.layer, y, sprite, shape: null, transform: t });
    });

    world.query(Transform, Shape).each((entity, t, shape) => {
      if (!shape.visible || shape.alpha <= 0) return;
      const y = t.renderY(alpha);
      if (view) {
        const x = t.renderX(alpha);
        const r = Math.max(shape.width, shape.height);
        if (x + r < view.left || x - r > view.right || y + r < view.top || y - r > view.bottom) return;
      }
      items.push({ entity, layer: shape.layer, y, sprite: null, shape, transform: t });
    });

    items.sort((a, b) => a.layer - b.layer || (this.ySort ? a.y - b.y : 0) || a.entity - b.entity);

    for (const item of items) {
      const t = item.transform;
      const x = t.renderX(alpha);
      const y = t.renderY(alpha);
      if (item.sprite) {
        const s = item.sprite;
        const tex = s.flashColor ? s.texture.silhouette(s.flashColor) : s.texture;
        renderer.drawTexture(tex, s.frame, x + s.offsetX, y + s.offsetY, {
          anchorX: s.anchorX,
          anchorY: s.anchorY,
          flipX: s.flipX,
          flipY: s.flipY,
          rotation: t.renderRotation(alpha),
          scaleX: t.scaleX,
          scaleY: t.scaleY,
          alpha: s.alpha,
        });
      } else if (item.shape) {
        drawShape(renderer, item.shape, x, y, t);
      }
    }
    this.drawn = items.length;
  }
}

function drawShape(renderer: Renderer, shape: Shape, x: number, y: number, t: Transform): void {
  const w = shape.width * t.scaleX;
  const h = shape.height * t.scaleY;
  if (shape.kind === 'circle') {
    const r = Math.max(w, h) / 2;
    if (shape.color) renderer.fillCircle(x, y, r, shape.color, shape.alpha);
    if (shape.stroke) renderer.strokeCircle(x, y, r, shape.stroke, shape.lineWidth);
    return;
  }
  if (t.rotation !== 0) {
    const ctx = renderer.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t.rotation);
    if (shape.color) renderer.fillRect(-w / 2, -h / 2, w, h, shape.color, shape.alpha);
    if (shape.stroke) renderer.strokeRect(-w / 2, -h / 2, w, h, shape.stroke, shape.lineWidth);
    ctx.restore();
    return;
  }
  if (shape.color) renderer.fillRect(x - w / 2, y - h / 2, w, h, shape.color, shape.alpha);
  if (shape.stroke) renderer.strokeRect(x - w / 2, y - h / 2, w, h, shape.stroke, shape.lineWidth);
}
