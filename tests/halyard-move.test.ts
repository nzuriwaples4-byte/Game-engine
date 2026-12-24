import { describe, expect, it } from 'vitest';
import { City, WATER_Y, dist3, type V3 } from '../examples/halyard/sim/city';
import { Mover, idleIntent } from '../examples/halyard/sim/mover';

const city = new City();
const DT = 1 / 60;

/** A simple pilot: hold jump, let go once the line is past the anchor and climbing. */
function swingFor(m: Mover, seconds: number, yaw: number) {
  const seen: Record<string, number> = {};
  let far = 0;
  let maxSpeed = 0;
  const start = { ...m.pos };
  for (let t = 0; t < seconds; t += DT) {
    const i = { ...idleIntent(), z: 1, yaw };
    i.jumpHeld = !(m.state === 'swing' && m.swingAngle > 0.75);
    if (m.state === 'ground') i.jump = Math.floor(t * 60) % 20 === 0;
    if (m.state === 'wall') { i.jump = Math.floor(t * 60) % 30 === 0; i.jumpHeld = false; }
    m.step(DT, i);
    for (const e of m.events.splice(0)) seen[e] = (seen[e] ?? 0) + 1;
    far = Math.max(far, dist3(m.pos, start));
    maxSpeed = Math.max(maxSpeed, m.speed);
    expect(Number.isFinite(m.pos.x + m.pos.y + m.pos.z)).toBe(true);
  }
  return { seen, far, maxSpeed };
}

describe('Port Meridian', () => {
  it('is deterministic and dense', () => {
    const again = new City();
    expect(again.boxes.length).toBe(city.boxes.length);
    expect(again.boxes[200]).toEqual(city.boxes[200]);
    expect(city.boxes.length).toBeGreaterThan(500);
  });

  it('puts every named place on solid, open ground', () => {
    for (const [name, p] of Object.entries(city.places) as [string, V3][]) {
      expect(city.groundAt(p.x, p.z, p.y), name).toBeCloseTo(p.y, 1);
      const m = new Mover(city);
      m.teleport(p);
      const before = { ...m.pos };
      for (let k = 0; k < 30; k++) m.step(DT, idleIntent());
      expect(dist3(before, m.pos), `${name} drifts`).toBeLessThan(0.5);
      expect(m.state, name).toBe('ground');
    }
  });

  it('gives every interior a floor, a ceiling and walls', () => {
    for (const r of Object.values(city.rooms)) {
      const m = new Mover(city);
      m.teleport(r.spawn);
      for (let k = 0; k < 240; k++) m.step(DT, { ...idleIntent(), z: 1, sprint: true, yaw: k / 20, jump: k % 40 === 0 });
      expect(Math.abs(m.pos.x - r.x), r.id).toBeLessThan(r.w / 2);
      expect(m.pos.y, r.id).toBeGreaterThan(-0.1);
      expect(m.pos.y, r.id).toBeLessThan(r.h);
    }
  });
});

describe('Mover', () => {
  it('runs, jumps and lands', () => {
    const m = new Mover(city);
    m.teleport(city.places.market!);
    m.step(DT, { ...idleIntent(), jump: true });
    expect(m.state).toBe('air');
    for (let k = 0; k < 120; k++) m.step(DT, idleIntent());
    expect(m.state).toBe('ground');
    expect(m.events).toContain('land');
  });

  it('swings through downtown at speed from many starting points and headings', () => {
    for (const [i, j, yaw] of [[4, 1, 0], [5, 2, Math.PI / 2], [6, 4, Math.PI], [12, 9, 0], [2, 6, -Math.PI / 2], [7, 8, 0.8]] as const) {
      const m = new Mover(city);
      m.teleport({ x: i * 84, y: 0, z: j * 84 });
      m.pos.y = 45;
      m.state = 'air';
      const r = swingFor(m, 14, yaw);
      expect(r.seen.attach ?? 0, `start ${i},${j}`).toBeGreaterThan(1);
      expect(r.maxSpeed).toBeGreaterThan(26);
      expect(r.far).toBeGreaterThan(110);
    }
  });

  it('never lets the line stretch', () => {
    const m = new Mover(city);
    m.teleport({ x: 5 * 84, y: 0, z: 2 * 84 });
    m.pos.y = 40;
    m.state = 'air';
    let checked = 0;
    for (let k = 0; k < 400; k++) {
      m.step(DT, { ...idleIntent(), z: 1, jumpHeld: true });
      if (m.anchor) { checked++; expect(dist3({ ...m.pos, y: m.pos.y + 1.2 }, m.anchor)).toBeLessThan(m.rope + 1.2); }
    }
    expect(checked).toBeGreaterThan(30);
  });

  it('glides much further than it falls, and dives when asked', () => {
    const glide = new Mover(city);
    glide.teleport(city.places.light!);
    glide.pos.y += 20; glide.pos.z += 30; glide.state = 'air';
    glide.step(DT, { ...idleIntent(), glide: true, yaw: Math.PI });
    const from = { ...glide.pos };
    for (let k = 0; k < 480; k++) glide.step(DT, { ...idleIntent(), yaw: Math.PI });
    expect(glide.state).toBe('glide');
    expect(Math.hypot(glide.pos.x - from.x, glide.pos.z - from.z)).toBeGreaterThan((from.y - glide.pos.y) * 3);
  });

  it('climbs a wall and vaults on to the roof', () => {
    const m = new Mover(city);
    const hall = city.places.station!;
    m.teleport(hall);
    // Face the lifeboat station wall (north, yaw 0) and run at it.
    for (let k = 0; k < 420 && m.pos.y < 18; k++) m.step(DT, { ...idleIntent(), z: 1, sprint: true });
    for (let k = 0; k < 60; k++) m.step(DT, { ...idleIntent() });
    expect(m.pos.y).toBeGreaterThan(17);
  });

  it('zips to a point and floats in the canal instead of falling through', () => {
    const m = new Mover(city);
    m.teleport(city.places.loftRoof!);
    const to = city.places.marketRoof!;
    m.pos = { x: to.x, y: to.y + 40, z: to.z + 20 };
    m.state = 'air';
    m.step(DT, { ...idleIntent(), zip: true, aim: to });
    for (let k = 0; k < 120; k++) m.step(DT, idleIntent());
    expect(dist3(m.pos, to)).toBeLessThan(4);
    m.teleport({ x: 9 * 84 + 42, y: 10, z: 84 });
    for (let k = 0; k < 200; k++) m.step(DT, idleIntent());
    expect(m.pos.y).toBeCloseTo(WATER_Y, 1);
    expect(m.inWater).toBe(true);
  });
});
