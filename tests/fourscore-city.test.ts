import { describe, expect, it } from 'vitest';
import { Random } from '../src/math/Random';
import { performWith, perform, personActions, ACTIONS, PERSON_ACTIONS } from '../examples/fourscore/actions';
import { COUNTRIES, countryOf } from '../examples/fourscore/countries';
import { Ctx, ageUp, budget, endRelationship, living, makePerson, newLife, royalTitle } from '../examples/fourscore/sim';
import { STREET_LIMIT, attack, caught, pickpocket, raid } from '../examples/fourscore/street';
import { PLACES, TOWN_H, TOWN_W, Town, makePlan } from '../examples/fourscore/town';

const DT = 1 / 60;
const run = (t: Town, seconds: number, x = 0, y = 0) => {
  for (let i = 0; i < seconds * 60 && !t.busted; i++) t.step(DT, x, y);
};
const adult = (seed = 1) => {
  const s = newLife(new Random(seed), { country: 'Kenya' });
  s.age = 30;
  return s;
};

describe('countries', () => {
  it('has every country once, each with cities and full name lists', () => {
    expect(COUNTRIES.length).toBeGreaterThanOrEqual(195);
    expect(new Set(COUNTRIES.map((c) => c.name)).size).toBe(COUNTRIES.length);
    for (const c of COUNTRIES) {
      expect(c.cities.length, c.name).toBeGreaterThan(0);
      for (const list of [c.f, c.m, c.surnames]) {
        expect(list.length, c.name).toBe(10);
        expect(list.every((n) => n.trim().length > 1), c.name).toBe(true);
      }
      expect(c.skins.every((n) => n >= 0 && n <= 5)).toBe(true);
    }
  });

  it('starts a life in any of them', () => {
    for (const c of COUNTRIES) expect(countryOf(newLife(new Random(1), { country: c.name }).country).cities).toBeTruthy();
  });
});

describe('town', () => {
  it('is the same every time, differs between cities, and has every place', () => {
    expect(makePlan('Nairobi')).toEqual(makePlan('Nairobi'));
    expect(makePlan('Nairobi')).not.toEqual(makePlan('Oslo'));
    for (const c of COUNTRIES) for (const city of c.cities) expect(new Set(makePlan(city).doors.map((d) => d.place)).size).toBe(Object.keys(PLACES).length);
  });

  it('keeps doors, people and cars out of walls', () => {
    const t = new Town('Mombasa', 'Kenya', new Random(2), 2);
    for (const d of t.plan.doors) expect(t.hits(d.x, d.y, 5), d.place).toBe(false);
    run(t, 40);
    for (const w of t.walkers) expect(t.hits(w.x, w.y, 2)).toBe(false);
    for (const c of t.cars) expect(t.hits(c.x, c.y, 5)).toBe(false);
    expect(t.cars.some((c) => c.kind === 'traffic' && c.speed > 30)).toBe(true);
  });

  it('stops the player at buildings and the edge of town', () => {
    const t = new Town('Oslo', 'Norway', new Random(3));
    for (const [x, y] of [[1, 0], [0, 1], [-1, -0.4], [0.5, -1], [-1, 1]]) {
      run(t, 12, x, y);
      expect(t.hits(t.player.x, t.player.y, 4)).toBe(false);
      expect(t.player.x > 0 && t.player.y > 0 && t.player.x < TOWN_W && t.player.y < TOWN_H).toBe(true);
    }
  });

  it('sends the police, who catch anyone standing still', () => {
    for (let seed = 1; seed < 9; seed++) {
      const t = new Town('Lyon', 'France', new Random(seed));
      t.offend(3, { name: 'robbery', years: 4 }, 100);
      run(t, 40);
      expect(t.busted, `seed ${seed}`).toBe(true);
      expect(t.charge?.name).toBe('robbery');
      expect(t.loot).toBe(100);
    }
  });

  it('forgets you once you stay out of sight, and lets you keep the money', () => {
    const t = new Town('Lyon', 'France', new Random(5));
    t.offend(1.2, { name: 'pickpocketing', years: 1 }, 50);
    for (let i = 0; i < 60 * 9; i++) {
      t.cops = [];
      t.step(DT, 0, 0);
    }
    expect(t.wanted).toBe(0);
    expect(t.charge).toBeNull();
    expect(t.loot).toBe(0);
    expect(t.news.join()).toMatch(/lost them/);
  });

  it('lets you drive faster than you can walk, and get out again', () => {
    const t = new Town('Lyon', 'France', new Random(6));
    const car = t.cars.find((c) => c.kind === 'parked')!;
    t.takeCar(car);
    let far = 0;
    for (const [x, y] of [[1, 0], [-1, 0]]) {
      const from = car.x;
      run(t, 1.5, x, y);
      far = Math.max(far, Math.abs(car.x - from));
    }
    expect(far).toBeGreaterThan(120);
    t.leaveCar();
    expect(t.car).toBeNull();
    expect(t.hits(t.player.x, t.player.y, 5)).toBe(false);
  });
});

describe('street life', () => {
  it('takes the loot back when you are caught, and puts you on trial', () => {
    const s = adult();
    const r = new Random(4);
    const t = new Town(s.city, s.country, r);
    s.money = 500;
    raid(new Ctx(s, r), t, 'bank');
    expect(s.money).toBeGreaterThan(40000);
    expect(t.wanted).toBeGreaterThanOrEqual(4);
    caught(new Ctx(s, r), t.charge, t.loot);
    expect(s.money).toBe(500);
    expect(s.charge).toEqual({ name: 'bank robbery', years: 10 });
    expect(s.pending[0].id).toBe('trial');
  });

  it('drives children home instead', () => {
    const s = adult();
    s.age = 13;
    caught(new Ctx(s, new Random(1)), { name: 'pickpocketing', years: 1 }, 0);
    expect(s.charge).toBeNull();
    expect(s.pending).toEqual([]);
  });

  it('limits street crime each year', () => {
    const s = adult();
    const r = new Random(4);
    const t = new Town(s.city, s.country, r);
    for (let i = 0; i < 30; i++) pickpocket(new Ctx(s, r), t, t.walkers[i]);
    expect(s.crimes).toBe(STREET_LIMIT);
  });

  it('needs two attacks to kill, and the police take an interest', () => {
    const s = adult();
    s.stats.health = 100;
    const r = new Random(4);
    const t = new Town(s.city, s.country, r);
    const w = t.walkers[0];
    for (let i = 0; i < 9 && w.state !== 'down'; i++) attack(new Ctx(s, r), t, w);
    expect(w.state).toBe('down');
    expect(s.flags.kills).toBeUndefined();
    attack(new Ctx(s, r), t, w);
    expect(s.flags.kills).toBe(1);
    expect(s.heat).toBeGreaterThan(20);
    expect(t.charge?.name).toBe('murder');
  });
});

describe('love and royalty', () => {
  it('lets couples move in, sign a prenup, split and reunite', () => {
    const s = adult();
    const r = new Random(4);
    const p = makePerson(s, r, 'partner', { age: 30, bond: 100, tie: 'dating' });
    s.people.push(p);
    const c = () => new Ctx(s, r, p);
    for (let i = 0; i < 20 && !p.livein; i++) (p.bond = 100), performWith(PERSON_ACTIONS.find((a) => a.id === 'move-in')!, c());
    expect(p.livein).toBe(true);
    expect(budget(s).some((l) => l.label.includes(p.first))).toBe(true);
    p.tie = 'married';
    p.prenup = true;
    s.money = 10000;
    endRelationship(c(), p);
    expect(s.money).toBe(10000);
    expect(personActions(s, p).map((a) => a.id)).toContain('reunite');
    for (let i = 0; i < 20 && (p.kind as string) !== 'partner'; i++) (p.bond = 100), performWith(PERSON_ACTIONS.find((a) => a.id === 'reunite')!, c());
    expect(living(s, 'partner')).toEqual([p]);
  });

  it('crowns an heir when the last parent dies', () => {
    const r = new Random(3);
    const s = newLife(r, { country: 'Norway', gender: 'f', royal: true });
    expect(royalTitle(s)).toBe('Princess');
    s.age = 40;
    s.people = [];
    ageUp(s, r);
    expect(royalTitle(s)).toBe('Queen');
    expect(royalTitle(newLife(r, { country: 'France' }))).toBe('');
  });

  it('moves to the country you choose', () => {
    const s = adult();
    s.money = 1e6;
    const go = ACTIONS.find((a) => a.id === 'emigrate')!;
    for (let i = 0; i < 20 && s.country !== 'Iceland'; i++) perform(go, new Ctx(s, new Random(i), undefined, 'Iceland'));
    expect(s.country).toBe('Iceland');
  });
});
