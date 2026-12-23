import { describe, expect, it } from 'vitest';
import { Random } from '../src/math/Random';
import { ACTIONS, PERSON_ACTIONS, available, blocked, perform, performWith, personActions, personBlocked } from '../examples/fourscore/actions';
import { scene } from '../examples/fourscore/art';
import { RIBBONS, careerOf } from '../examples/fourscore/content';
import { Ctx, ageUp, apply, budget, buy, canBuy, choose, arrest, bigGame, continueAs, currentEvent, enrol, funding, hasHome, living, mortality, newLife, murder, ribbonFor, upgrade, whyNot } from '../examples/fourscore/sim';
import { GIFTS, interestOf, loveYear, traitOf } from '../examples/fourscore/love';
import { CLUBS, learning, schoolYear, startSchool, toggleClub } from '../examples/fourscore/school';
import { addAcquaintance, leaveJob, makePerson, partnerOf } from '../examples/fourscore/sim';
import type { Life, Person } from '../examples/fourscore/types';
import { bossOf, interview, ladder, officeYear, pay } from '../examples/fourscore/work';

function check(s: Life) {
  for (const v of [...Object.values(s.stats), ...Object.values(s.skills), s.fame, s.grades, ...s.people.flatMap((p) => [p.bond, p.trust ?? 0, p.spark ?? 0, p.smarts]), s.job?.perf ?? 0, s.job?.stress ?? 0, s.school?.pop ?? 0, s.school?.conduct ?? 0]) {
    // Plain checks: this runs a million times, and expect() is slow.
    if (!(v >= 0 && v <= 100)) throw new Error(`out of range at ${s.age}: ${v}`);
  }
  for (const v of [s.money, s.fund, s.studentLoan, s.familyWealth, s.prison]) expect(Number.isFinite(v)).toBe(true);
  expect(living(s, 'partner').length).toBeLessThanOrEqual(1);
  // Bosses and classmates come with the job or the course, and leave with it.
  if (!s.job && living(s, 'boss', 'colleague').length) throw new Error(`a boss without a job at ${s.age}`);
  if (living(s, 'boss').length > 1) throw new Error('two bosses');
  if (!learning(s) && !s.pending.length && living(s, 'classmate', 'teacher').length) throw new Error(`classmates without a class at ${s.age}`);
  for (const y of s.log) for (const l of y.lines) if (/undefined|NaN|\[object/.test(l.text)) throw new Error(l.text);
}

/** Plays a whole life, answering events at random; `busy` also takes random actions. */
function play(seed: number, busy: boolean): Life {
  const r = new Random(seed);
  const s = newLife(r);
  const answer = () => {
    while (s.pending.length) {
      const now = currentEvent(s, r);
      if (!now) break;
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
      if (!s.job && !s.prison && open >= 0) { interview(new Ctx(s, r), open); answer(); }
      if (s.job) s.job.hours = r.pick([0, 1, 1, 2] as const);
      if (s.school && learning(s)) {
        s.school.effort = r.pick([0, 1, 2] as const);
        s.school.focus = r.int(-1, 5);
        const club = r.pick(CLUBS).id;
        if (s.school.clubs.length < 2 || s.school.clubs.some((x) => x.id === club)) toggleClub(new Ctx(s, r), club);
      }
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

describe('Fourscore: school, work and people in depth', () => {
  /** An adult with no surprises waiting. */
  const adult = (seed = 1, age = 30) => {
    const r = new Random(seed);
    const s = newLife(r, { country: 'United States', gender: 'f' });
    s.age = age;
    s.education = 1;
    s.pending = [];
    return { s, r, c: new Ctx(s, r) };
  };
  const hire = (c: Ctx, career = 'office') => {
    c.s.openings = [{ career, employer: 'Test Ltd', salary: 40000 }];
    c.s.degrees = ['Business'];
    c.s.education = 2;
    // Odds are never certain, so keep trying.
    for (let i = 0; i < 60 && !c.s.job; i++) apply(new Ctx(c.s, c.r), (c.s.openings.push({ career, employer: 'Test Ltd', salary: 40000 }), c.s.openings.length - 1));
    expect(c.s.job).not.toBeNull();
  };

  it('fills a school with people, and keeps one close friend from it', () => {
    const { s, c } = adult(2, 12);
    startSchool(c, 'Test High', 'secondary');
    expect(living(s, 'classmate')).toHaveLength(5);
    expect(living(s, 'teacher')).toHaveLength(2);
    const [mate] = living(s, 'classmate');
    mate.bond = 90;
    s.age = 18;
    schoolYear(c);
    expect(s.school).toBeNull();
    expect(living(s, 'classmate', 'teacher')).toHaveLength(0);
    expect(mate.kind).toBe('friend');
  });

  it('rewards effort with marks', () => {
    const after = (effort: 0 | 2) => {
      const { s, c } = adult(3, 12);
      startSchool(c, 'Test High', 'secondary');
      s.grades = 50;
      for (let i = 0; i < 3; i++) { s.school!.effort = effort; schoolYear(c); }
      return s.grades;
    };
    expect(after(2)).toBeGreaterThan(after(0) + 15);
  });

  it('puts you in charge of a club after three years', () => {
    const { s, c } = adult(4, 12);
    startSchool(c, 'Test High', 'secondary');
    toggleClub(c, 'drama');
    const before = s.skills.acting;
    for (let i = 0; i < 3; i++) schoolYear(c);
    expect(s.school!.clubs[0].lead).toBe(true);
    expect(s.skills.acting).toBeGreaterThan(before);
  });

  it('has exactly one right answer to every exam question', () => {
    const { s, r, c } = adult(5, 16);
    startSchool(c, 'Test High', 'secondary');
    for (let n = 0; n < 18; n++) {
      let right = 0;
      for (let i = 0; i < 3; i++) {
        s.pending = [{ id: 'exam', n, score: 0, step: 0 }];
        expect(new Set(currentEvent(s, r)!.choices.map((x) => x.label)).size).toBe(3);
        if (choose(s, r, i).startsWith('Correct')) right++;
      }
      expect(right).toBe(1);
    }
  });

  it('interviews for a career, and hires on a good one more often', () => {
    const hired = (best: boolean) => {
      let n = 0;
      for (let seed = 1; seed <= 150; seed++) {
        const { s, r, c } = adult(seed);
        s.degrees = ['Business'];
        s.education = 2;
        s.openings = [{ career: 'office', employer: 'Test Ltd', salary: 40000 }];
        interview(c, 0);
        expect(s.pending[0].id).toBe('interview');
        while (s.pending.length) {
          const scores = currentEvent(s, r)!.choices.map((_, i) => {
            const copy = JSON.parse(JSON.stringify(s)) as Life;
            choose(copy, new Random(1), i);
            return copy.pending[0]?.score ?? i;
          });
          choose(s, r, scores.indexOf(best ? Math.max(...scores) : Math.min(...scores)));
        }
        if (s.job) n++;
      }
      return n;
    };
    expect(hired(true)).toBeGreaterThan(hired(false) + 15);
  });

  it('gives a job a boss and a team, and takes them away again', () => {
    const { s, c } = adult(6);
    hire(c);
    expect(bossOf(s)).toBeDefined();
    expect(living(s, 'colleague')).toHaveLength(3);
    leaveJob(c);
    expect(living(s, 'boss', 'colleague')).toHaveLength(0);
    expect(s.cv).toHaveLength(1);
  });

  it('pays for long hours, in money and in stress', () => {
    const { s, c } = adult(7);
    hire(c);
    const job = s.job!;
    const stress = (hours: 0 | 2) => { job.hours = hours; job.stress = 40; officeYear(c); return job.stress!; };
    expect(stress(2)).toBeGreaterThan(stress(0));
    job.hours = 2;
    const long = pay(job);
    job.hours = 0;
    expect(long).toBeGreaterThan(pay(job));
  });

  it('picks a career up where it was left', () => {
    const { s, c } = adult(8);
    s.cv = [{ career: 'office', rank: 2, employer: 'Old Co', from: 22, to: 29 }];
    hire(c);
    expect(s.job!.rank).toBe(2);
    expect(ladder(s)!.needs[0].ok).toBe(false);
  });

  it('knows a good present from an expensive one', () => {
    const { s, r } = adult(9);
    s.money = 5000;
    const p = makePerson(s, r, 'friend', { bond: 40 });
    s.people.push(p);
    const give = PERSON_GIFT();
    const bondAfter = (id: string) => { p.bond = 40; s.did = {}; performWith(give, new Ctx(s, r, p, id)); return p.bond; };
    const loved = GIFTS.find((g) => g.for.includes(interestOf(p)))!;
    const other = GIFTS.find((g) => !g.for.includes(interestOf(p)))!;
    expect(bondAfter(loved.id)).toBeGreaterThan(bondAfter(other.id));
    const cash = s.money;
    bondAfter(loved.id);
    expect(cash - s.money).toBe(loved.cost);
  });

  it('lets a relationship fade when a partner goes without', () => {
    const { s, r, c } = adult(10);
    // Somebody who wants a night out.
    let p: Person;
    do p = makePerson(s, r, 'partner', { tie: 'dating', bond: 60 }); while (traitOf(p).name !== 'Romantic');
    s.people.push(p);
    loveYear(c);
    expect(p.bond).toBeLessThan(60);
    const low = p.bond;
    s.did[`date-night:${p.id}`] = 1;
    loveYear(c);
    expect(p.bond).toBeGreaterThan(low);
  });

  it('plans a wedding, then a honeymoon, and lets you name the baby', () => {
    const { s, r } = adult(11);
    s.money = 100000;
    const p = addAcquaintance(new Ctx(s, r), 'partner', { tie: 'engaged', bond: 90, sex: 'm', age: 31 });
    performWith(personActions(s, p).find((a) => a.id === 'wed')!, new Ctx(s, r, p));
    expect(currentEvent(s, r)!.event.id).toBe('wedding');
    choose(s, r, 1);
    expect(partnerOf(s)!.tie).toBe('married');
    expect(currentEvent(s, r)!.event.id).toBe('honeymoon');
    choose(s, r, 0);
    expect(p.memories!.length).toBeGreaterThan(0);
    const baby = personActions(s, p).find((a) => a.id === 'baby')!;
    for (let i = 0; i < 20 && !living(s, 'child').length; i++) performWith(baby, new Ctx(s, r, p));
    const names = currentEvent(s, r)!.choices.map((x) => x.label);
    choose(s, r, 1);
    expect(living(s, 'child')[0].first).toBe(names[1]);
    expect(JSON.stringify(s.log)).toContain(`${names[1]} was born`);
  });

  it('can gossip with the only person you know', () => {
    const { s, r } = adult(13);
    s.people = [];
    const p = makePerson(s, r, 'friend', { bond: 60 });
    s.people.push(p);
    for (let i = 0; i < 30; i++) expect(performWith(personActions(s, p).find((a) => a.id === 'gossip')!, new Ctx(s, r, p))).toBeTruthy();
  });

  it('never offers romance with anyone under 18, or to them', () => {
    const { s, r } = adult(12, 17);
    const mate = addAcquaintance(new Ctx(s, r), 'classmate', { age: 17, bond: 90 });
    const ids = () => personActions(s, mate).map((a) => a.id);
    expect(ids()).not.toContain('flirt');
    s.age = 18;
    expect(ids()).not.toContain('flirt');
    mate.age = 18;
    expect(ids()).toContain('flirt');
  });
});

const PERSON_GIFT = () => PERSON_ACTIONS.find((a) => a.id === 'gift')!;
