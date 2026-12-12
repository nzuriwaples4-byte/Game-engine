import { describe, expect, it, vi } from 'vitest';
import { EventEmitter, GameLoop } from '../src/index';

describe('EventEmitter', () => {
  it('delivers typed payloads and unsubscribes', () => {
    const events = new EventEmitter<{ score: number; reset: void }>();
    const seen: number[] = [];
    const off = events.on('score', (n) => seen.push(n));
    events.emit('score', 1);
    off();
    events.emit('score', 2);
    expect(seen).toEqual([1]);
    expect(events.listenerCount('score')).toBe(0);
  });

  it('supports once and listeners removing themselves mid-dispatch', () => {
    const events = new EventEmitter<{ ping: void }>();
    const once = vi.fn();
    const other = vi.fn();
    events.once('ping', once);
    events.on('ping', other);
    events.emit('ping');
    events.emit('ping');
    expect(once).toHaveBeenCalledTimes(1);
    expect(other).toHaveBeenCalledTimes(2);
  });
});

describe('GameLoop', () => {
  function makeLoop(step = 1 / 60) {
    const updates: number[] = [];
    const alphas: number[] = [];
    const loop = new GameLoop({ step, update: (dt) => updates.push(dt), render: (a) => alphas.push(a) });
    return { loop, updates, alphas };
  }

  it('runs a whole number of fixed steps and carries the remainder', () => {
    const { loop, updates, alphas } = makeLoop(0.01);
    expect(loop.advance(0.035)).toBe(3);
    expect(updates).toEqual([0.01, 0.01, 0.01]);
    expect(alphas[0]).toBeCloseTo(0.5);
    expect(loop.advance(0.005)).toBe(1); // 0.005 left over + 0.005
    expect(loop.steps).toBe(4);
    expect(loop.frames).toBe(2);
  });

  it('does not lose steps to floating point error', () => {
    const { loop } = makeLoop(1 / 60);
    let steps = 0;
    for (let i = 0; i < 600; i++) steps += loop.advance(1 / 60);
    expect(steps).toBe(600);
  });

  it('clamps huge frame times to avoid a spiral of death', () => {
    const { loop } = makeLoop(1 / 60);
    expect(loop.advance(10)).toBe(15); // 0.25s max = 15 steps
  });

  it('scales time and can freeze the simulation while still rendering', () => {
    const { loop, alphas } = makeLoop(0.01);
    loop.timeScale = 0.5;
    expect(loop.advance(0.04)).toBe(2);
    loop.timeScale = 0;
    expect(loop.advance(1)).toBe(0);
    expect(alphas.length).toBe(2);
  });

  it('rejects a non-positive step', () => {
    expect(() => new GameLoop({ step: 0, update() {}, render() {} })).toThrow();
  });
});
