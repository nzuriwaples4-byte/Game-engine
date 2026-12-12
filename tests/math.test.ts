import { describe, expect, it } from 'vitest';
import {
  Rect,
  Random,
  Vec2,
  angleDelta,
  approach,
  clamp,
  damp,
  inverseLerp,
  lerp,
  remap,
  wrap,
} from '../src/index';

describe('Vec2', () => {
  it('does basic arithmetic in place', () => {
    const v = new Vec2(1, 2).add({ x: 3, y: 4 }).scale(2);
    expect(v).toMatchObject({ x: 8, y: 12 });
    expect(v.clone().sub({ x: 8, y: 12 }).lengthSq).toBe(0);
  });

  it('normalizes, limits and rotates', () => {
    expect(new Vec2(3, 4).length).toBe(5);
    expect(new Vec2(3, 4).normalize().length).toBeCloseTo(1);
    expect(new Vec2(0, 0).normalize()).toMatchObject({ x: 0, y: 0 });
    expect(new Vec2(30, 40).limit(5).length).toBeCloseTo(5);
    expect(new Vec2(1, 1).limit(5)).toMatchObject({ x: 1, y: 1 });
    const r = new Vec2(1, 0).rotate(Math.PI / 2);
    expect(r.x).toBeCloseTo(0);
    expect(r.y).toBeCloseTo(1);
  });

  it('computes dot, cross and angle', () => {
    expect(new Vec2(1, 0).dot({ x: 0, y: 1 })).toBe(0);
    expect(new Vec2(1, 0).cross({ x: 0, y: 1 })).toBe(1);
    expect(Vec2.fromAngle(Math.PI / 2).angle).toBeCloseTo(Math.PI / 2);
    expect(Vec2.distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });
});

describe('Rect', () => {
  it('tests containment and intersection with exclusive edges', () => {
    const a = new Rect(0, 0, 10, 10);
    expect(a.contains(0, 0)).toBe(true);
    expect(a.contains(10, 5)).toBe(false);
    expect(a.intersects(new Rect(10, 0, 5, 5))).toBe(false); // touching edges only
    expect(a.intersects(new Rect(9, 9, 5, 5))).toBe(true);
    expect(a.intersection(new Rect(5, 5, 10, 10))).toMatchObject({ x: 5, y: 5, w: 5, h: 5 });
    expect(a.intersection(new Rect(20, 20, 1, 1))).toBeNull();
  });

  it('builds from center, inflates and unions', () => {
    const r = Rect.fromCenter(10, 10, 4, 6);
    expect([r.left, r.top, r.right, r.bottom]).toEqual([8, 7, 12, 13]);
    expect(r.clone().inflate(1)).toMatchObject({ x: 7, y: 6, w: 6, h: 8 });
    expect(new Rect(0, 0, 1, 1).union(new Rect(5, 5, 1, 1))).toMatchObject({ x: 0, y: 0, w: 6, h: 6 });
  });
});

describe('MathUtils', () => {
  it('clamps, lerps and remaps', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(lerp(0, 10, 0.25)).toBe(2.5);
    expect(inverseLerp(0, 10, 2.5)).toBe(0.25);
    expect(remap(5, 0, 10, 100, 200)).toBe(150);
  });

  it('wraps values and angles', () => {
    expect(wrap(370, 0, 360)).toBe(10);
    expect(wrap(-10, 0, 360)).toBe(350);
    expect(angleDelta(0.1, Math.PI * 2 - 0.1)).toBeCloseTo(-0.2);
    expect(angleDelta(-3, 3)).toBeCloseTo(6 - Math.PI * 2);
  });

  it('approaches without overshooting', () => {
    expect(approach(0, 10, 3)).toBe(3);
    expect(approach(9, 10, 3)).toBe(10);
    expect(approach(10, 0, 3)).toBe(7);
  });

  it('damps by half every half-life, independent of step size', () => {
    expect(damp(0, 100, 1, 1)).toBeCloseTo(50);
    let v = 0;
    for (let i = 0; i < 60; i++) v = damp(v, 100, 1, 1 / 60);
    expect(v).toBeCloseTo(50, 6);
  });
});

describe('Random', () => {
  it('is deterministic for a seed', () => {
    const a = new Random(42);
    const b = new Random(42);
    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());
    expect(seqA).toEqual(seqB);
    expect(new Random(43).next()).not.toBe(seqA[0]);
  });

  it('stays within ranges', () => {
    const r = new Random(7);
    for (let i = 0; i < 1000; i++) {
      const f = r.range(-2, 3);
      expect(f).toBeGreaterThanOrEqual(-2);
      expect(f).toBeLessThan(3);
      const n = r.int(1, 6);
      expect(Number.isInteger(n) && n >= 1 && n <= 6).toBe(true);
    }
  });

  it('covers every integer in an inclusive range', () => {
    const r = new Random(1);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(r.int(1, 6));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('shuffles, picks and weights', () => {
    const r = new Random(3);
    expect(r.shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(['a', 'b']).toContain(r.pick(['a', 'b']));
    const counts = { common: 0, rare: 0 };
    for (let i = 0; i < 2000; i++) counts[r.weighted({ common: 9, rare: 1 })]++;
    expect(counts.common).toBeGreaterThan(counts.rare * 5);
    expect(counts.rare).toBeGreaterThan(0);
  });
});
