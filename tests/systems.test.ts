import { describe, expect, it, vi } from 'vitest';
import {
  AnimationSystem,
  Animator,
  Camera,
  Ease,
  Input,
  ParticleSystem,
  Rect,
  Sprite,
  Tilemap,
  Timers,
  TweenManager,
  World,
  lerpColor,
  noteToFrequency,
  parseHex,
  synthesize,
  toHex,
  withAlpha,
  type Texture,
} from '../src/index';
import { parseTrack } from '../src/audio/AudioManager';
import { parsePixelArt } from '../src/render/Texture';

describe('Easing', () => {
  it('maps 0 to 0 and 1 to 1', () => {
    for (const [name, fn] of Object.entries(Ease)) {
      expect(fn(0), name).toBeCloseTo(0, 5);
      expect(fn(1), name).toBeCloseTo(1, 5);
    }
  });
});

describe('TweenManager', () => {
  it('tweens numeric properties and resolves when done', async () => {
    const tweens = new TweenManager();
    const obj = { x: 0, y: 10 };
    const done = vi.fn();
    const tween = tweens.to(obj, { x: 100, y: 0 }, 1, { onComplete: done });
    tweens.update(0.5);
    expect(obj).toEqual({ x: 50, y: 5 });
    tweens.update(0.6);
    expect(obj).toEqual({ x: 100, y: 0 });
    expect(done).toHaveBeenCalledOnce();
    expect(tweens.count).toBe(0);
    await expect(Promise.resolve(tween)).resolves.toBeUndefined();
  });

  it('supports delays, easing, yoyo and repeats', () => {
    const tweens = new TweenManager();
    const obj = { v: 0 };
    tweens.to(obj, { v: 10 }, 1, { delay: 0.5, ease: Ease.quadIn, yoyo: true, repeat: 1 });
    tweens.update(0.5);
    expect(obj.v).toBe(0);
    tweens.update(0.5);
    expect(obj.v).toBeCloseTo(2.5); // quadIn(0.5) = 0.25
    tweens.update(0.5); // end of first play
    expect(obj.v).toBe(10);
    tweens.update(0.5); // halfway back
    expect(obj.v).toBeCloseTo(2.5);
    tweens.update(0.5);
    expect(obj.v).toBe(0);
    expect(tweens.count).toBe(0);
  });

  it('kills tweens of a target, optionally completing them', () => {
    const tweens = new TweenManager();
    const a = { v: 0 };
    tweens.to(a, { v: 10 }, 1);
    tweens.update(0.25);
    tweens.killTweensOf(a, true);
    expect(a.v).toBe(10);
    expect(tweens.count).toBe(0);
  });
});

describe('Timers', () => {
  it('runs after, every and limited repeats in game time', () => {
    const timers = new Timers();
    const log: string[] = [];
    timers.after(1, () => log.push('after'));
    timers.every(0.5, () => log.push('tick'), 3);
    timers.update(0.5);
    timers.update(0.5);
    timers.update(1);
    expect(log).toEqual(['tick', 'after', 'tick', 'tick']);
    expect(timers.count).toBe(0);
  });

  it('catches up on several intervals in one long step and can be cancelled', () => {
    const timers = new Timers();
    let n = 0;
    const h = timers.every(0.1, () => n++);
    timers.update(0.35);
    expect(n).toBe(3);
    h.cancel();
    timers.update(1);
    expect(n).toBe(3);
    expect(h.active).toBe(false);
  });

  it('resolves wait() promises', async () => {
    const timers = new Timers();
    const p = timers.wait(0.2);
    timers.update(0.25);
    await expect(p).resolves.toBeUndefined();
  });
});

describe('Animator', () => {
  const tex = { frames: [{}, {}, {}, {}], frameWidth: 8, frameHeight: 8 } as unknown as Texture;

  it('loops clips and writes frames to the sprite', () => {
    const world = new World();
    world.addSystem(new AnimationSystem());
    const e = world.create(new Sprite(tex), new Animator({ run: { frames: [1, 2, 3], fps: 10 } }));
    const frames: number[] = [];
    for (let i = 0; i < 4; i++) {
      world.update(0.1);
      frames.push(world.get(e, Sprite)!.frame);
    }
    expect(frames).toEqual([2, 3, 1, 2]);
  });

  it('stops non-looping clips and reports completion', () => {
    const anim = new Animator({ idle: { frames: [0] }, attack: { frames: [1, 2], fps: 10, loop: false } });
    const done = vi.fn();
    anim.onComplete = done;
    anim.play('attack');
    anim.update(0.1);
    anim.update(0.1);
    anim.update(0.1);
    expect(anim.frame).toBe(2);
    expect(anim.finished).toBe(true);
    expect(done).toHaveBeenCalledWith('attack');
    anim.play('attack'); // already on it: ignored unless restart
    expect(anim.frame).toBe(2);
    anim.play('attack', true);
    expect(anim.frame).toBe(1);
    expect(() => anim.play('nope')).toThrow();
  });
});

describe('Input', () => {
  it('reports pressed for exactly one step and ignores key repeat', () => {
    const input = new Input();
    input.keyDown('Space');
    input.keyDown('Space'); // OS repeat
    expect(input.isPressed('Space')).toBe(true);
    expect(input.isDown('Space')).toBe(true);
    input.endStep();
    expect(input.isPressed('Space')).toBe(false);
    expect(input.isDown('Space')).toBe(true);
    input.keyUp('Space');
    expect(input.isReleased('Space')).toBe(true);
    input.endStep();
    expect(input.isReleased('Space')).toBe(false);
  });

  it('never loses a tap shorter than a step', () => {
    const input = new Input();
    input.keyDown('KeyZ');
    input.keyUp('KeyZ');
    expect(input.isPressed('KeyZ')).toBe(true);
    expect(input.isDown('KeyZ')).toBe(false);
  });

  it('maps actions and axes to several codes', () => {
    const input = new Input();
    input.bindAll({ left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], jump: ['Space', 'PadA'] });
    expect(input.axis('left', 'right')).toBe(0);
    input.keyDown('KeyD');
    expect(input.axis('left', 'right')).toBe(1);
    input.keyDown('ArrowLeft');
    expect(input.axis('left', 'right')).toBe(0);
    input.keyDown('PadA');
    expect(input.isPressed('jump')).toBe(true);
    expect(input.bindings('jump')).toEqual(['Space', 'PadA']);
  });

  it('releases every key on reset and fires the first-gesture hook once', () => {
    const input = new Input();
    const gesture = vi.fn();
    input.onFirstGesture = gesture;
    input.keyDown('KeyA');
    input.keyDown('KeyB');
    input.endStep();
    input.reset();
    expect(input.isDown('KeyA')).toBe(false);
    expect(input.isReleased('KeyA')).toBe(true);
    expect(gesture).toHaveBeenCalledOnce();
  });
});

describe('Camera', () => {
  it('converts between world and screen space', () => {
    const cam = new Camera(320, 180);
    cam.lookAt(100, 50);
    cam.zoom = 2;
    const s = cam.worldToScreen(110, 60);
    expect(s).toEqual({ x: 180, y: 110 });
    expect(cam.screenToWorld(s.x, s.y)).toEqual({ x: 110, y: 60 });
    expect(cam.view).toMatchObject({ x: 20, y: 5, w: 160, h: 90 });
  });

  it('follows a target with a deadzone and clamps to bounds', () => {
    const cam = new Camera(100, 100);
    const target = { x: 0, y: 0 };
    cam.follow(target, { halfLife: 0, deadzone: { w: 20, h: 20 } });
    target.x = 5;
    cam.update(1 / 60);
    expect(cam.x).toBe(0); // inside the deadzone
    target.x = 30;
    cam.update(1 / 60);
    expect(cam.x).toBe(20); // target sits on the deadzone edge

    cam.bounds = new Rect(0, 0, 200, 200);
    target.x = -500;
    cam.update(1 / 60);
    expect(cam.x).toBe(50); // half the view width from the left bound
  });

  it('interpolates between steps and decays shake', () => {
    const cam = new Camera(100, 100);
    const target = { x: 0, y: 0 };
    cam.follow(target, { halfLife: 0 });
    target.x = 10;
    cam.update(1 / 60);
    expect(cam.renderPosition(0.5).x).toBeCloseTo(5);
    cam.shake(1);
    for (let i = 0; i < 120; i++) cam.update(1 / 60);
    expect(cam.shakeAmount).toBe(0);
    expect(cam.renderPosition(1).x).toBeCloseTo(10);
  });
});

describe('Tilemap', () => {
  it('parses ASCII maps with legend and markers', () => {
    const { map, markers } = Tilemap.fromStrings(['#P.#', '####'], { '#': 1 }, { tileSize: 8, solid: [1] });
    expect(map.width).toBe(4);
    expect(map.height).toBe(2);
    expect(map.get(0, 0)).toBe(1);
    expect(map.get(1, 0)).toBe(0);
    expect(markers.P).toEqual([{ tx: 1, ty: 0, id: 0, x: 12, y: 4 }]);
    expect(map.isSolidAt(1, 12)).toBe(true);
    expect(map.isSolid(-1, 0)).toBe(false);
    map.boundsSolid = true;
    expect(map.isSolid(-1, 0)).toBe(true);
  });

  it('finds tiles, edits them and checks rect overlap', () => {
    const map = new Tilemap({ width: 3, height: 3, tileSize: 10, solid: [1] });
    map.set(1, 1, 1);
    expect(map.findAll(1)).toEqual([{ tx: 1, ty: 1, id: 1, x: 15, y: 15 }]);
    expect(map.overlapsSolid(new Rect(0, 0, 10, 10))).toBe(false); // touches the tile's corner only
    expect(map.overlapsSolid(new Rect(5, 5, 10, 10))).toBe(true);
    expect(() => new Tilemap({ width: 2, height: 2, tileSize: 8, data: [1] })).toThrow();
  });
});

describe('ParticleSystem', () => {
  it('spawns, moves and recycles particles', () => {
    const ps = new ParticleSystem({ seed: 1, maxParticles: 50 });
    ps.emit(0, 0, { count: 100, life: 0.5, speed: 100, gravity: 100 });
    expect(ps.count).toBe(50);
    ps.update(0.25);
    expect(ps.count).toBe(50);
    ps.update(0.3);
    expect(ps.count).toBe(0);
    ps.emit(0, 0, { count: 5 });
    expect(ps.count).toBe(5);
  });
});

describe('Color', () => {
  it('parses and blends hex colors', () => {
    expect(parseHex('#fff')).toEqual([255, 255, 255]);
    expect(parseHex('#102030')).toEqual([16, 32, 48]);
    expect(toHex([255, 0, 128])).toBe('#ff0080');
    expect(lerpColor('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(withAlpha('#ff0000', 0.5)).toBe('rgba(255,0,0,0.5)');
    expect(() => parseHex('#12')).toThrow();
  });
});

describe('Audio synthesis', () => {
  it('renders the requested length within [-1, 1]', () => {
    const samples = synthesize({ wave: 'square', freq: [200, 800], duration: 0.1, volume: 0.5 }, 8000);
    expect(samples.length).toBe(800);
    let peak = 0;
    for (const s of samples) peak = Math.max(peak, Math.abs(s));
    expect(peak).toBeLessThanOrEqual(0.5);
    expect(peak).toBeGreaterThan(0.3);
  });

  it('is deterministic for noise with the same seed', () => {
    const a = synthesize({ wave: 'noise', seed: 5, duration: 0.05 }, 8000);
    const b = synthesize({ wave: 'noise', seed: 5, duration: 0.05 }, 8000);
    expect([...a]).toEqual([...b]);
  });

  it('converts note names to frequencies', () => {
    expect(noteToFrequency('A4')).toBeCloseTo(440);
    expect(noteToFrequency('A5')).toBeCloseTo(880);
    expect(noteToFrequency('C4')).toBeCloseTo(261.63, 1);
    expect(noteToFrequency('C#4')).toBeCloseTo(noteToFrequency('Db4'));
    expect(() => noteToFrequency('H2')).toThrow();
  });

  it('parses tracker notation with holds and rests', () => {
    const notes = parseTrack('C4 - . E4 - -');
    expect(notes.map((n) => n.steps)).toEqual([2, 1, 3]);
    expect(notes[1]!.freq).toBe(0);
  });
});

describe('pixel art parsing', () => {
  it('splits frames on blank lines and trims indentation', () => {
    const frames = parsePixelArt(`
      .a.
      aaa

      a.a
      .a.
    `);
    expect(frames).toEqual([
      ['.a.', 'aaa'],
      ['a.a', '.a.'],
    ]);
    expect(parsePixelArt(['ab', 'ba'])).toEqual([['ab', 'ba']]);
    expect(() => parsePixelArt('   ')).toThrow();
  });
});

describe('Tween cancellation', () => {
  it('does not resume awaiting code when killed without completing', async () => {
    const tweens = new TweenManager();
    let resumed = false;
    void tweens.to({ v: 0 }, { v: 1 }, 1).then(() => (resumed = true));
    tweens.clear();
    await new Promise((r) => setTimeout(r, 0));
    expect(resumed).toBe(false);
  });
});
