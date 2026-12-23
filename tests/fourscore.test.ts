import { describe, expect, it } from 'vitest';
import { Random } from '../src/math/Random';
import { ACTIONS, available, blocked, perform, performWith, personActions, personBlocked } from '../examples/fourscore/actions';
import { scene } from '../examples/fourscore/art';
import { RIBBONS, careerOf } from '../examples/fourscore/content';
import { Ctx, ageUp, apply, budget, buy, canBuy, choose, arrest, bigGame, continueAs, currentEvent, enrol, funding, hasHome, living, mortality, newLife, murder, ribbonFor, upgrade, whyNot } from '../examples/fourscore/sim';
import type { Life } from '../examples/fourscore/types';

function check(s: Life) {
  for (const v of [...Object.values(s.stats), ...Object.values(s.skills), s.fame, s.grades, ...s.people.map((p) => p.bond)]) {
    // Plain checks: this runs a million times, and expect() is slow.
    if (!(v >= 0 && v <= 100)) throw new Error(`out of range at ${s.age}: ${v}`);
  }
  for (const v of [s.money, s.fund, s.studentLoan, s.familyWealth, s.prison]) expect(Number.isFinite(v)).toBe(true);
  expect(living(s, 'partner').length).toBeLessThanOrEqual(1);
  for (const y of s.log) for (const l of y.lines) if (/undefined|NaN|\[object/.test(l.text)) throw new Error(l.text);
}

/** Plays a whole life, answering events at random; `busy` also takes random actions. */
function play(seed: number, busy: boolean): Life {
  const r = new Random(seed);
  const s = newLife(r);
  const answer = () => {
    while (s.pending.length) {
      const now = currentEvent(s, r)!;
      expect(now.text).not.toMatch(/undefined|NaN/);
      expect(now.choices.length).toBeGreaterThan(0);
      expect(typeof choose(s, r, r.int(0, now.choices.length - 1))).toBe('string');
    }
  };
  for (let i = 0; i < 140 && !s.death; i++) {
    ageUp(s, r);
    answer();
    if (busy && !s.death) {
      const open = s.openings.findIndex((o) => !whyNot(s, careerOf(o.career)));
      if (!s.job && !s.prison && open >= 0) apply(new Ctx(s, r), open);
      if (s.age === 18 && !s.study && !s.prison && s.education === 1) enrol(new Ctx(s, r), 'Business', funding(s, 4).ways[0]);
      const home = s.market.find((a) => a.kind === 'home' && canBuy(s, a).mortgage);
      if (home && !hasHome(s) && !s.prison) buy(new Ctx(s, r), home.id, true);
      for (let n = 0; n < 3 && !s.death; n++) {
        const options = available(s).filter((a) => !blocked(s, a) && ((a.group !== 'Crime' && a.group !== 'The family') || r.chance(0.1)));
        if (options.length) perform(r.pick(options), new Ctx(s, r));
        answer();
        const p = living(s).length && !s.death ? r.pick(living(s)) : null;
        const with_ = p ? personActions(s, p).filter((a) => !personBlocked(s, p, a) && (a.id !== 'murder' || r.chance(0.1))) : [];
        if (p && with_.length) performWith(r.pick(with_), new Ctx(s, r, p));
        answer();
      }
    }
    check(s);
  }
  expect(s.death).not.toBeNull();
  expect(RIBBONS).toHaveProperty(s.death!.ribbon);
  return s;
}

describe('Fourscore', () => {
  it('plays the same life from the same seed', () => {
    expect(play(7, true)).toEqual(play(7, true));
  });

  it('survives hundreds of random lives, and people mostly grow old', () => {
    const lives = Array.from({ length: 200 }, (_, i) => play(i + 1, i % 2 === 0));
    const ages = lives.map((s) => s.age).sort((a, b) => a - b);
    const median = ages[100];
    expect(median).toBeGreaterThan(62);
    expect(median).toBeLessThan(90);
    const busy = lives.filter((_, i) => i % 2 === 0);
    const count = (f: (s: Life) => boolean) => busy.filter(f).length;
    expect(count((s) => s.people.some((p) => p.kind === 'child'))).toBeGreaterThan(20);
    expect(new Set(lives.map((s) => s.death!.ribbon)).size).toBeGreaterThan(6);
  });

  it('survives saving and loading', () => {
    const s = newLife(new Random(3));
    for (let i = 0; i < 30; i++) {
      ageUp(s, new Random(i));
      while (s.pending.length) choose(s, new Random(i), 0);
    }
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  it('kills more surely with age and poor health', () => {
    expect(mortality(10, 50)).toBe(0);
    expect(mortality(80, 50)).toBeGreaterThan(mortality(40, 50));
    expect(mortality(60, 10)).toBeGreaterThan(mortality(60, 90));
    expect(mortality(30, 0)).toBe(1);
  });

  it('never ages past a waiting decision', () => {
    const r = new Random(1);
    const s = newLife(r);
    s.pending.push({ id: 'monster' });
    ageUp(s, r);
    expect(s.age).toBe(0);
  });

  it('keeps careers behind their requirements', () => {
    const s = newLife(new Random(5));
    s.age = 30;
    s.stats.smarts = 90;
    expect(whyNot(s, careerOf('doctor'))).toMatch(/Medicine/);
    s.degrees = ['Medicine'];
    s.education = 3;
    expect(whyNot(s, careerOf('doctor'))).toBeNull();
  });

  it('applies exactly the budget it shows', () => {
    const r = new Random(11);
    const s = newLife(r);
    s.age = 30;
    s.money = 50000;
    s.job = { career: 'office', rank: 0, salary: 40000, perf: 60, years: 0, employer: 'X' };
    const expected = s.money + budget(s).reduce((n, l) => n + l.amount, 0);
    s.people = [];
    const alone = s.money + budget(s).reduce((n, l) => n + l.amount, 0);
    expect(alone).toBeLessThanOrEqual(expected);
    // Moments can hand over small change, so allow a little slack.
    ageUp(s, r);
    expect(Math.abs(s.money - alone)).toBeLessThanOrEqual(20);
  });

  it('continues as a child with the estate split between heirs', () => {
    const r = new Random(9);
    const s = newLife(r);
    s.age = 60;
    s.money = 100000;
    const a = { ...living(s)[0], id: 900, kind: 'child' as const, age: 20, surname: s.surname };
    s.people.push(a, { ...a, id: 901, age: 12 });
    s.death = { cause: 'old age', ribbon: ribbonFor(s) };
    const next = continueAs(s, 900, r);
    expect(next.money).toBe(40000);
    expect(next.generation).toBe(2);
    expect(living(next, 'sibling').map((p) => p.id)).toEqual([901]);
    ageUp(next, r);
    expect(next.age).toBe(21);
  });

  it('raises police interest after a murder, and tries you for it', () => {
    const r = new Random(4);
    const s = newLife(r);
    s.age = 40;
    const victim = living(s, 'father')[0];
    murder(new Ctx(s, r, victim), 1, 30, 'done');
    expect(victim.alive).toBe(false);
    expect(s.heat).toBeGreaterThan(20);
    expect(ribbonFor(s)).toBe('Perfect crime');
    arrest(new Ctx(s, r), 'murder', 20);
    const plead = currentEvent(s, r)!.choices.findIndex((c) => c.label === 'Plead guilty');
    choose(s, r, plead);
    expect(s.prison).toBe(12);
    expect(s.charge).toBeNull();
    expect(ribbonFor(s)).toBe('Cold blood');
  });

  it('only lets adults plot, and only against adults', () => {
    const s = newLife(new Random(6));
    const mum = living(s, 'mother')[0];
    const ids = () => personActions(s, mum).map((a) => a.id);
    s.age = 17;
    expect(ids()).not.toContain('murder');
    s.age = 18;
    expect(ids()).toContain('murder');
    mum.age = 17;
    expect(ids()).not.toContain('murder');
  });

  it('wins championships with good shooting, and offers skilled players a contract', () => {
    const r = new Random(8);
    const s = newLife(r);
    s.age = 19;
    s.skills.basketball = 90;
    s.stats.health = 95;
    ageUp(s, r);
    expect(s.openings.some((o) => o.career === 'basketball')).toBe(true);
    s.job = { career: 'basketball', rank: 3, salary: 1e6, perf: 60, years: 0, employer: 'Herons' };
    for (let i = 0; i < 20; i++) bigGame(new Ctx(s, r), 5);
    expect(s.hoops.rings).toBeGreaterThan(5);
    const none = s.hoops.rings;
    for (let i = 0; i < 20; i++) bigGame(new Ctx(s, r), 0);
    expect(s.hoops.rings).toBe(none);
  });

  it('opens lives saved before basketball and the family existed', () => {
    const r = new Random(12);
    const old = JSON.parse(JSON.stringify(newLife(r)));
    for (const k of ['heat', 'charge', 'crew', 'hoops']) delete old[k];
    delete old.skills.basketball;
    const s = upgrade(old);
    for (let i = 0; i < 25; i++) {
      ageUp(s, r);
      while (s.pending.length) choose(s, r, 0);
    }
    check(s);
  });

  it('has unique action ids and draws every age', () => {
    expect(new Set(ACTIONS.map((a) => a.id)).size).toBe(ACTIONS.length);
    const s = newLife(new Random(2));
    for (s.age = 0; s.age < 120; s.age++) expect(scene(s)).not.toMatch(/undefined|NaN/);
  });
});
