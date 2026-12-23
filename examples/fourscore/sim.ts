// The rules of a life. No DOM in here: every function takes the state (and a seeded Random), so it can be tested.
import { Random } from '../../src/math/Random';
import {
  CREW, CAREERS, CARS, COUNTRIES, GRAD_COURSES, HOMES, ILLNESSES, careerOf, countryOf, illnessOf, type Career,
} from './content';
import { EVENTS, MOMENTS, type GameEvent, type Moment } from './events';
import { LOVE_EVENTS, loveYear } from './love';
import { SCHOOL_EVENTS, honours, leaveSchool, schoolYear, startSchool, uniName } from './school';
import type { Asset, Gender, Kind, Life, Look, Opening, Pending, Person, Sex, SkillName, StatName, Tone } from './types';
import { WORK_EVENTS, endJob, ladder, meetTheTeam, officeYear, pay, promote } from './work';

export const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));
export const money = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
export const article = (s: string) => `${/^[aeiou]/i.test(s) ? 'an' : 'a'} ${s.toLowerCase()}`;
export const pick3 = (sex: Gender) =>
  sex === 'f' ? { they: 'she', them: 'her', their: 'her' } : sex === 'm' ? { they: 'he', them: 'him', their: 'his' } : { they: 'they', them: 'them', their: 'their' };

/** What events and actions use to read and change a life. */
export class Ctx {
  constructor(
    readonly s: Life,
    readonly r: Random,
    readonly p: Person = undefined as unknown as Person,
    /** A pick made on the page, such as the country to move to. */
    readonly choice = '',
    /** The waiting event being answered. */
    readonly q?: Pending,
  ) {}
  stat(name: StatName, by: number): void {
    this.s.stats[name] = clamp(this.s.stats[name] + by);
  }
  skill(name: SkillName, by: number): void {
    this.s.skills[name] = clamp(this.s.skills[name] + by);
  }
  bond(by: number, p: Person = this.p): void {
    if (p) p.bond = clamp(p.bond + by);
  }
  cash(by: number): void {
    this.s.money = Math.round(this.s.money + by);
  }
  perf(by: number): void {
    if (this.s.job) this.s.job.perf = clamp(this.s.job.perf + by);
  }
  log(text: string, tone?: Tone): void {
    note(this.s, text, tone);
    const { p } = this;
    if (p && !p.species && text.includes(p.first)) p.memories = [...(p.memories ?? []), { age: this.s.age, text }].slice(-6);
  }
}

export function note(s: Life, text: string, tone?: Tone): void {
  let year = s.log[s.log.length - 1];
  if (!year || year.age !== s.age) s.log.push((year = { age: s.age, lines: [] }));
  year.lines.push(tone ? { text, tone } : { text });
}

// ---- people ----------------------------------------------------------------

export const living = (s: Life, ...kinds: Kind[]) => s.people.filter((p) => p.alive && (kinds.length === 0 || kinds.includes(p.kind)));
/** People who come with a school or a job, and leave with it. */
const PASSING: Kind[] = ['classmate', 'teacher', 'colleague', 'boss'];
export const isPassing = (p: Person) => PASSING.includes(p.kind);
export const partnerOf = (s: Life) => living(s, 'partner')[0];
export const parentsOf = (s: Life) => living(s, 'mother', 'father');
export const personById = (s: Life, id: number | undefined) => s.people.find((p) => p.id === id);
export const inSchool = (s: Life) => s.age >= 5 && s.age < 18 && !s.droppedOut;

/** King, princess and so on; empty for commoners. */
export function royalTitle(s: Life): string {
  if (!s.flags.royal) return '';
  const [f, m, x] = s.flags.monarch ? ['Queen', 'King', 'Sovereign'] : ['Princess', 'Prince', 'Royal'];
  return s.gender === 'f' ? f : s.gender === 'm' ? m : x;
}

export function relation(p: Person): string {
  if (p.kind === 'sibling') return p.sex === 'f' ? 'sister' : 'brother';
  if (p.kind === 'child') return p.sex === 'f' ? 'daughter' : 'son';
  if (p.kind === 'pet') return p.species ?? 'pet';
  if (p.kind === 'partner') return p.tie === 'married' ? (p.sex === 'f' ? 'wife' : 'husband') : p.tie === 'engaged' ? 'betrothed' : p.sex === 'f' ? 'girlfriend' : 'boyfriend';
  return p.kind;
}

function randomLook(r: Random, skin: number, sex: Sex): Look {
  return { skin, hair: r.int(0, skin > 2 ? 2 : 5), style: sex === 'f' ? r.pick([1, 2, 3, 4]) : r.pick([0, 0, 3, 5]), shirt: r.int(0, 5) };
}

export function makePerson(s: Life, r: Random, kind: Kind, over: Partial<Person> = {}): Person {
  const c = countryOf(s.country);
  const sex = over.sex ?? r.pick<Sex>(['f', 'm']);
  const age = over.age ?? s.age;
  // Two people with one name make the journal hard to follow.
  const names = c[sex].filter((n) => n !== s.first && !s.people.some((p) => p.alive && p.first === n));
  return {
    id: s.nextId++, kind, sex, age, alive: true, met: s.age,
    first: r.pick(names.length ? names : c[sex]), surname: r.pick(c.surnames), bond: r.int(45, 75),
    look: randomLook(r, r.pick(c.skins), sex), smarts: r.int(20, 95), looks: r.int(20, 95),
    income: age >= 22 ? r.int(18, 90) * 1000 : 0, ...over,
  };
}

export function addAcquaintance(c: Ctx, kind: Kind, over: Partial<Person>): Person {
  const p = makePerson(c.s, c.r, kind, over);
  c.s.people.push(p);
  return p;
}

/** Leaving a school or a job: the closest one stays in touch, and the rest are not mentioned again. */
export function dropAcquaintances(c: Ctx, ...kinds: Kind[]): void {
  const { s } = c;
  const close = living(s, ...kinds).filter((p) => p.bond >= 70 && (p.kind === 'classmate' || p.kind === 'colleague')).sort((a, b) => b.bond - a.bond)[0];
  if (close) close.kind = 'friend';
  s.people = s.people.filter((p) => !kinds.includes(p.kind));
  s.pending = s.pending.filter((q) => q.person === undefined || !!personById(s, q.person));
}

/** Children take after both parents. */
function makeChild(s: Life, r: Random, other: Person | undefined, over: Partial<Person> = {}): Person {
  const kid = makePerson(s, r, 'child', { age: 0, surname: s.surname, bond: r.int(70, 95), income: 0, ...over });
  const from = other ? r.pick([s.look, other.look]) : s.look;
  kid.look = { ...kid.look, skin: from.skin, hair: from.hair };
  kid.smarts = clamp((s.stats.smarts + (other?.smarts ?? 50)) / 2 + r.int(-20, 20));
  kid.looks = clamp((s.stats.looks + (other?.looks ?? 50)) / 2 + r.int(-20, 20));
  return kid;
}

// ---- birth -----------------------------------------------------------------

export interface BirthOptions {
  first?: string;
  surname?: string;
  gender?: Gender;
  country?: string;
  look?: Look;
  /** Force or rule out a royal birth; otherwise it is luck, in countries that have a monarchy. */
  royal?: boolean;
}

type Birth = Required<Omit<BirthOptions, 'royal'>>;

export function rollBirth(r: Random, country = r.pick(COUNTRIES).name, gender: Gender = r.pick<Gender>(['f', 'm'])): Birth {
  const c = countryOf(country);
  const sex: Sex = gender === 'x' ? r.pick<Sex>(['f', 'm']) : gender;
  return { country, gender, first: r.pick(c[sex]), surname: r.pick(c.surnames), look: randomLook(r, r.pick(c.skins), sex) };
}

function blankLife(b: Birth, r: Random): Life {
  return {
    version: 1, first: b.first, surname: b.surname, gender: b.gender, country: b.country, city: r.pick(countryOf(b.country).cities),
    birthYear: new Date().getFullYear(), generation: 1, age: 0,
    stats: { happy: r.int(60, 95), health: r.int(70, 100), smarts: r.int(15, 95), looks: r.int(15, 95) },
    skills: { music: r.int(0, 15), sport: r.int(0, 15), basketball: r.int(0, 25), acting: r.int(0, 15), writing: r.int(0, 15) },
    fame: 0, look: b.look, money: 0, fund: 0, studentLoan: 0, familyWealth: 0, people: [], nextId: 1, log: [],
    grades: 50, education: 0, droppedOut: false, degrees: [], study: null, job: null, pension: 0, yearsWorked: 0,
    openings: [], market: [], assets: [], illnesses: [], prison: 0, crimes: 0, heat: 0, charge: null, crew: null, hoops: { team: null, seasons: 0, points: 0, rings: 0, form: -1 }, flags: { countries: 1 }, did: {}, pending: [], death: null,
  };
}

/** Fills in what lives saved by older versions of the game do not have. */
export function upgrade(s: Life): Life {
  s.skills.basketball ??= 10;
  s.heat ??= 0;
  s.charge ??= null;
  s.crew ??= null;
  s.hoops ??= { team: null, seasons: 0, points: 0, rings: 0, form: -1 };
  return s;
}

export function newLife(r: Random, opts: BirthOptions = {}): Life {
  const rolled = rollBirth(r, opts.country, opts.gender);
  const s = blankLife({
    ...rolled,
    ...(opts.look ? { look: opts.look } : {}),
    first: opts.first?.trim() || rolled.first,
    surname: opts.surname?.trim() || rolled.surname,
  }, r);
  s.familyWealth = r.pick([4000, 20000, 60000, 60000, 150000, 400000, 2500000]);
  if (opts.royal ?? (countryOf(s.country).monarchy && r.chance(0.04))) {
    s.flags.royal = 1;
    s.familyWealth = 40_000_000;
    s.fame = 30;
  }
  const kin = { surname: s.surname };
  const skin = s.look.skin;
  const mum = makePerson(s, r, 'mother', { ...kin, sex: 'f', age: r.int(20, 40), bond: r.int(65, 100) });
  const dad = makePerson(s, r, 'father', { ...kin, sex: 'm', age: mum.age + r.int(-2, 8), bond: r.int(50, 100) });
  r.pick([mum, dad]).look.skin = skin;
  s.people.push(mum, dad);
  for (let i = r.pick([0, 0, 1, 1, 2]); i > 0; i--) {
    const sib = makePerson(s, r, 'sibling', { ...kin, age: r.int(1, Math.max(1, Math.min(12, mum.age - 19))) });
    sib.look.skin = skin;
    s.people.push(sib);
  }
  const start = r.pick(['during a thunderstorm', 'two weeks late', 'in the back of a taxi', 'on a very ordinary Tuesday', 'at four in the morning', 'during the football final']);
  note(s, `You were born in ${s.city}, ${s.country}, ${start}.`, 'big');
  if (s.flags.royal) note(s, `There was a gun salute. You are ${royalTitle(s)} ${s.first} of ${s.country}.`, 'big');
  note(s, `Your parents are ${mum.first} (${mum.age}) and ${dad.first} (${dad.age}).`);
  for (const sib of living(s, 'sibling')) note(s, `Your ${relation(sib)} ${sib.first}, aged ${sib.age}, asks when you are going back.`);
  refreshMarkets(s, r);
  return s;
}

/** Carries on as one of the player's children, with a share of the estate. */
export function continueAs(old: Life, childId: number, r: Random): Life {
  const kid = personById(old, childId)!;
  const s = blankLife({ first: kid.first, surname: kid.surname, gender: kid.sex, country: old.country, look: kid.look }, r);
  s.age = kid.age;
  s.birthYear = old.birthYear + old.age - kid.age;
  s.generation = old.generation + 1;
  s.city = old.city;
  s.stats.smarts = kid.smarts;
  s.stats.looks = kid.looks;
  s.stats.happy = 45;
  s.nextId = old.nextId;
  const heirs = Math.max(1, living(old, 'child').length);
  const share = Math.max(0, Math.round((netWorth(old) * 0.8) / heirs));
  const spouse = partnerOf(old);
  if (spouse?.tie === 'married') s.people.push({ ...spouse, kind: spouse.sex === 'f' ? 'mother' : 'father', bond: r.int(50, 90), tie: undefined, memories: undefined, met: undefined });
  for (const sib of living(old, 'child')) if (sib.id !== kid.id) s.people.push({ ...sib, kind: 'sibling', bond: r.int(40, 85), memories: undefined, met: undefined });
  if (s.age >= 18) {
    s.education = 1;
    if (s.age >= 22 && s.stats.smarts > 55) {
      s.education = 2;
      s.degrees.push(r.pick(['Biology', 'Business', 'Engineering', 'Literature']));
    }
  }
  s.money = share;
  note(s, `You are ${s.first} ${s.surname}, child of ${old.first}, who has just died.`, 'big');
  note(s, share > 0 ? `After tax, your share of the estate is ${money(share)}.` : 'There was nothing left to inherit but a box of photographs.', share > 0 ? 'good' : undefined);
  refreshMarkets(s, r);
  if (s.age >= 22) {
    const o = s.openings.find((x) => !careerOf(x.career).partTime && !whyNot(s, careerOf(x.career)));
    if (o) startJob(new Ctx(s, r), o);
  }
  return s;
}

// ---- markets, money --------------------------------------------------------

function refreshMarkets(s: Life, r: Random): void {
  const open = CAREERS.filter((c) => !whyNot(s, c));
  const rest = CAREERS.filter((c) => whyNot(s, c));
  // Talent gets noticed: a skilled player always hears about jobs that want that skill.
  const wanted = open.filter((c) => c.skill);
  const chosen = [...wanted, ...r.shuffle(open.filter((c) => !c.skill)).slice(0, 7), ...r.shuffle(rest).slice(0, 4)];
  s.openings = chosen.map((c) => ({ career: c.id, employer: r.pick(c.employers), salary: Math.round((c.pay * r.range(0.9, 1.15)) / 100) * 100 }));
  const offer = (kind: Asset['kind'], list: [string, number][], n: number) =>
    r.shuffle([...list]).slice(0, n).map(([name, base]): Asset => ({ id: s.nextId++, kind, name, value: Math.round((base * r.range(0.8, 1.3)) / 100) * 100, loan: 0 }));
  s.market = [...offer('home', HOMES, 4), ...offer('car', CARS, 3)].sort((a, b) => a.value - b.value);
}

export const netWorth = (s: Life) => s.money + s.fund - s.studentLoan + s.assets.reduce((n, a) => n + a.value - a.loan, 0);
export const hasHome = (s: Life) => s.assets.some((a) => a.kind === 'home');
const sharesHome = (p: Person | undefined) => !!p && (p.tie === 'married' || !!p.livein);
const livesWithParents = (s: Life) => !hasHome(s) && s.age < 26 && parentsOf(s).length > 0 && !sharesHome(partnerOf(s));

export interface BudgetLine {
  label: string;
  amount: number;
}

/** This year's income and costs, exactly as ageUp will apply them. */
export function budget(s: Life): BudgetLine[] {
  const lines: BudgetLine[] = [];
  const add = (label: string, amount: number) => amount !== 0 && lines.push({ label, amount: Math.round(amount) });
  if (s.prison > 0) return lines;
  if (s.job) add('Salary after tax', pay(s.job) * (s.job.salary < 12000 ? 0.95 : s.job.salary < 120000 ? 0.74 : 0.6));
  add('Pension', s.pension);
  if (s.crew) add('Envelopes of cash', CREW[s.crew.rank][1]);
  if (s.age < 18) return lines;
  if (s.flags.royal) add('Royal allowance', s.flags.monarch ? 900000 : 120000);
  const spouse = partnerOf(s);
  if (sharesHome(spouse)) add(`${spouse.first}'s share`, spouse.income * 0.3);
  add('Food and bills', livesWithParents(s) ? -2500 : s.study ? -5000 : -10500 - Math.max(0, s.job?.salary ?? 0) * 0.08);
  if (!hasHome(s) && !livesWithParents(s)) add('Rent', s.study ? -4000 : -9500);
  add('Children', -5200 * living(s, 'child').filter((c) => c.age < 18).length);
  add('Pets', -700 * living(s, 'pet').length);
  add('Upkeep', -s.assets.reduce((n, a) => n + a.value * (a.kind === 'home' ? 0.012 : 0.05), 0));
  add('Mortgage', -s.assets.reduce((n, a) => n + mortgagePayment(a), 0));
  if (s.studentLoan > 0 && s.job && !s.study) add('Student loan', -Math.min(s.studentLoan, Math.max(1500, s.job.salary * 0.07)));
  return lines;
}

const mortgagePayment = (a: Asset) => (a.loan <= 0 ? 0 : Math.min(a.loan * 1.04, a.loan * 0.04 + a.value * 0.04));

// ---- school and work -------------------------------------------------------

/** Why the player cannot get a job, or null if they can apply. */
export function whyNot(s: Life, c: Career): string | null {
  if (s.age < (c.minAge ?? 18)) return `You must be ${c.minAge ?? 18}`;
  if (c.maxAge && s.age > c.maxAge) return `Only up to age ${c.maxAge}`;
  if (!c.partTime && s.study) return 'Not while you are studying';
  if (c.education > 1 && !c.courses && s.education < 2) return 'Needs a university degree';
  if (c.courses && !c.courses.some((d) => s.degrees.includes(d))) return `Needs ${c.courses.join(' or ')}`;
  if (c.education === 1 && s.education < 1) return 'Needs to finish school';
  if (c.skill && s.skills[c.skill[0]] < c.skill[1]) return `Needs ${c.skill[0]} skill of ${c.skill[1]}`;
  if (c.stat && s.stats[c.stat[0]] < c.stat[1]) return `Needs ${STAT_LABEL[c.stat[0]].toLowerCase()} of ${c.stat[1]}`;
  return null;
}

export const STAT_LABEL: Record<StatName, string> = { happy: 'Happiness', health: 'Health', smarts: 'Smarts', looks: 'Looks' };

/** The highest rank already held in a career, which is where the next job in it starts. */
export const experience = (s: Life, career: string) => Math.max(0, ...(s.cv ?? []).filter((x) => x.career === career).map((x) => x.rank));

function startJob(c: Ctx, { career, employer, salary }: Opening): void {
  const { s } = c;
  endJob(c);
  const rank = experience(s, career);
  s.job = { career, employer, salary: Math.round((salary * careerOf(career).step ** rank) / 100) * 100, rank, perf: 55, years: 0, hours: 1, stress: 30, since: s.age };
  s.pension = 0;
  meetTheTeam(c);
}

export function jobTitle(s: Life): string {
  return s.job ? careerOf(s.job.career).ranks[s.job.rank] : '';
}

/** Applies without an interview. */
export function apply(c: Ctx, index: number): string {
  return decide(c, c.s.openings.splice(index, 1)[0], 0);
}

/** Do they want you? `bonus` is how well the interview went. */
export function decide(c: Ctx, o: Opening, bonus: number): string {
  const { s, r } = c;
  const career = careerOf(o.career);
  const edge = career.stat ? (s.stats[career.stat[0]] - career.stat[1]) / 100 : 0.1;
  const odds = 0.62 + edge + (s.stats.smarts - 50) / 300 - Math.min(0.35, s.crimes * 0.08) + bonus + (s.flags.intern ? 0.1 : 0) + (s.flags.honours ? 0.08 : 0) + experience(s, o.career) * 0.1;
  if (!r.chance(clamp(odds, 0.15, 0.95))) {
    c.stat('happy', -3);
    return `${o.employer} went with someone else. ${r.pick(['They said you were "a lot".', 'They will keep your details on file, by which they mean the bin.', 'You did call the interviewer "Mum".'])}`;
  }
  startJob(c, o);
  const { salary } = s.job!;
  c.stat('happy', 6);
  c.log(`You started work as ${article(jobTitle(s))} at ${o.employer} for ${money(salary)} a year.`, 'good');
  return `You got the job. You are now ${article(jobTitle(s))} at ${o.employer}, on ${money(salary)} a year.`;
}

export function leaveJob(c: Ctx): string {
  const job = c.s.job!;
  const title = jobTitle(c.s).toLowerCase();
  endJob(c);
  if (c.s.age >= 60) {
    c.s.pension = Math.round(job.salary * 0.45 * Math.min(1, c.s.yearsWorked / 25));
    c.stat('happy', 10);
    c.log(`You retired after ${c.s.yearsWorked} years of work.`, 'big');
    return `You hand in your lanyard. Your pension is ${money(c.s.pension)} a year, and Monday no longer means anything.`;
  }
  c.stat('happy', 3);
  c.log(`You quit your job as ${article(title)}.`);
  return `You quit. ${job.employer} wishes you well in an email with your name spelled wrong.`;
}

export type Funding = 'scholarship' | 'parents' | 'cash' | 'loan' | 'free';

export function funding(s: Life, years: number): { fee: number; ways: Funding[] } {
  if (countryOf(s.country).freeUniversity) return { fee: 0, ways: ['free'] };
  const fee = 14000;
  const ways: Funding[] = [];
  if (s.grades >= 82 || s.skills.basketball >= 55) ways.push('scholarship');
  if (parentsOf(s).some((p) => p.bond >= 55) && s.familyWealth >= fee * years) ways.push('parents');
  if (s.money >= fee * years) ways.push('cash');
  ways.push('loan');
  return { fee, ways };
}

export function enrol(c: Ctx, course: string, way: Funding): string {
  const { s } = c;
  const grad = GRAD_COURSES.find((g) => g.name === course);
  const years = grad?.years ?? 4;
  if (s.stats.smarts < (grad ? 62 : 32) || !c.r.chance(clamp((s.stats.smarts + s.grades) / 110, 0, 1))) {
    c.stat('happy', -6);
    return `The admissions office regrets to inform you. It does not sound very regretful.`;
  }
  const total = funding(s, years).fee * years;
  if (way === 'parents') s.familyWealth -= total;
  if (way === 'cash') c.cash(-total);
  if (way === 'loan') s.studentLoan += total;
  s.study = { kind: grad ? 'graduate' : 'university', course, left: years, fee: total };
  if (s.job && !careerOf(s.job.career).partTime) endJob(c);
  startSchool(c, uniName(s, s.nextId), 'university');
  s.pending.push({ id: 'halls' });
  c.stat('happy', 6);
  c.log(`You enrolled to study ${course.toLowerCase()}.`, 'good');
  return `You're in. ${years} years of ${course.toLowerCase()} lie ahead${way === 'loan' ? `, and ${money(total)} of debt` : way === 'scholarship' ? ', fully paid by a scholarship' : ''}.`;
}

// ---- assets ----------------------------------------------------------------

export function canBuy(s: Life, a: Asset): { cash: boolean; mortgage: boolean } {
  const salary = (s.job?.salary ?? 0) + (partnerOf(s)?.tie === 'married' ? partnerOf(s).income * 0.5 : 0);
  return { cash: s.money >= a.value, mortgage: a.kind === 'home' && s.money >= a.value * 0.15 && salary * 6 >= a.value };
}

export function buy(c: Ctx, id: number, mortgage: boolean): string {
  const { s } = c;
  const a = s.market.find((x) => x.id === id)!;
  s.market = s.market.filter((x) => x !== a);
  const down = mortgage ? Math.round(a.value * 0.15) : a.value;
  c.cash(-down);
  a.loan = a.value - down;
  s.assets.push(a);
  c.stat('happy', a.kind === 'home' ? 12 : 7);
  c.log(`You bought ${article(a.name)} for ${money(a.value)}.`, 'good');
  return a.kind === 'home' ? `The keys are yours. ${mortgage ? 'So is the mortgage.' : 'No mortgage. The bank is almost disappointed.'}` : 'You drive it home with the windows down, regardless of the weather.';
}

export function sell(c: Ctx, id: number): string {
  const a = c.s.assets.find((x) => x.id === id)!;
  c.s.assets = c.s.assets.filter((x) => x !== a);
  c.cash(a.value - a.loan);
  c.log(`You sold your ${a.name.toLowerCase()} for ${money(a.value)}.`);
  return `Sold for ${money(a.value)}${a.loan > 0 ? `, of which ${money(a.loan)} went straight to the bank` : ''}.`;
}

// ---- love and family -------------------------------------------------------

export function meetSomeone(c: Ctx, seek: Sex | 'any'): void {
  const { s, r } = c;
  const lo = Math.max(18, s.age - 8);
  const stranger = makePerson(s, r, 'partner', { age: r.int(lo, Math.max(lo, s.age + 7)), bond: r.int(50, 75), tie: 'dating', ...(seek === 'any' ? {} : { sex: seek }) });
  s.pending.unshift({ id: 'date', stranger });
}

export const canConceive = (s: Life, p: Person | undefined) => {
  if (!p || p.sex === s.gender) return false;
  const mother = p.sex === 'f' ? p.age : s.gender === 'f' ? s.age : 30;
  return s.age >= 18 && mother < 46;
};

export function haveChild(c: Ctx, other: Person | undefined, adopted = false): Person {
  const kid = makeChild(c.s, c.r, other, adopted ? { age: c.r.int(0, 6) } : {});
  if (adopted) kid.look = makePerson(c.s, c.r, 'child', { sex: kid.sex, age: kid.age }).look;
  c.s.people.push(kid);
  c.stat('happy', 14);
  if (!adopted) c.s.pending.push({ id: 'name-baby', person: kid.id });
  new Ctx(c.s, c.r, kid).log(adopted ? `You adopted ${kid.first}, aged ${kid.age}.` : `Your ${relation(kid)} ${kid.first} was born.`, 'big');
  return kid;
}

export function endRelationship(c: Ctx, p: Person): string {
  const married = p.tie === 'married';
  p.kind = 'ex';
  p.tie = undefined;
  p.bond = clamp(p.bond - 45);
  c.stat('happy', -12);
  c.s.flags.marriedAt = 0;
  c.s.flags.breakups = (c.s.flags.breakups ?? 0) + 1;
  p.livein = false;
  p.romance = true;
  let settlement = 0;
  if (married && !p.prenup && c.s.money > 0) {
    settlement = Math.round(c.s.money * 0.4);
    c.cash(-settlement);
  }
  c.log(married ? `You and ${p.first} divorced.` : `You and ${p.first} broke up.`, 'bad');
  return married ? `The divorce is final. ${settlement ? `${p.first} leaves with ${money(settlement)} and the good saucepan.` : p.prenup ? 'The prenup held. Your money stays yours.' : 'There was nothing to divide but the cutlery.'}` : `It's over. You get custody of the playlist.`;
}

export function sendToPrison(c: Ctx, years: number, why: string): void {
  const { s } = c;
  s.prison = years;
  s.charge = null;
  s.hoops.team = null;
  endJob(c);
  leaveSchool(c);
  s.pending = [];
  c.stat('happy', -25);
  c.log(`You were sentenced to ${years} ${years === 1 ? 'year' : 'years'} in prison for ${why}.`, 'bad');
}

/** Everything that ends in handcuffs goes through a trial, except as a minor. */
export function arrest(c: Ctx, name: string, years: number): string {
  c.s.charge = { name, years };
  c.s.pending.unshift({ id: 'trial' });
  c.stat('happy', -8);
  c.log(`You were arrested for ${name}.`, 'bad');
  return `You are arrested for ${name}. The trial is set.`;
}

/** What a death leaves you, whoever caused it. */
function inherit(c: Ctx): void {
  const { s } = c;
  if (parentsOf(s).length > 0 || s.familyWealth <= 1000) return;
  const share = Math.round((s.familyWealth * 0.9) / (1 + living(s, 'sibling').length));
  c.cash(share);
  s.familyWealth = 0;
  c.log(`You inherited ${money(share)}.`);
}

/** Resolves an attempt on `c.p`. `skill` is the chance it works, `noise` how much the police notice. */
export function murder(c: Ctx, skill: number, noise: number, win: string): string {
  const { s, r, p } = c;
  s.crimes++;
  if (!r.chance(skill)) {
    p.bond = 0;
    c.stat('happy', -10);
    if (r.chance(0.5)) return `${p.first} survived, and knew exactly who to blame. ${arrest(c, 'attempted murder', r.int(6, 12))}`;
    s.heat = clamp(s.heat + noise);
    c.log(`${p.first} had a narrow escape, and has stopped returning your calls.`, 'bad');
    return `It went wrong. ${p.first} survived, and suspects you, but cannot prove it.`;
  }
  const who = relation(p);
  const married = p.tie === 'married';
  p.alive = false;
  s.flags.kills = (s.flags.kills ?? 0) + 1;
  s.flags.unsolved = (s.flags.unsolved ?? 0) + 1;
  s.heat = clamp(s.heat + noise + (married ? 15 : 0));
  c.stat('happy', -Math.round(6 + p.bond / 5));
  for (const other of living(s)) if (other.kind !== 'pet' && other.kind !== 'ex') c.bond(-r.int(2, 10), other);
  c.log(`You murdered your ${who}, ${p.first}, aged ${p.age}.`, 'bad');
  if (p.kind === 'partner') s.flags.marriedAt = 0;
  if (p.kind === 'mother' || p.kind === 'father') inherit(c);
  if (married && p.income > 0) {
    c.cash(p.income * 2);
    c.log(`The life insurance paid ${money(p.income * 2)}. The insurer took notes.`);
  }
  return win;
}

// ---- basketball ------------------------------------------------------------

export const isPro = (s: Life) => s.job?.career === 'basketball';

/** The year's big game: five shots, `made` of which went in. */
export function bigGame(c: Ctx, made: number): string {
  const { s, r } = c;
  s.hoops.form = made;
  c.skill('basketball', 2 + made);
  c.stat('happy', made * 3 - 6);
  const line = `You made ${made} of 5.`;
  if (s.prison > 0) return `${line} ${made >= 3 ? 'The whole block is wearing your number, in marker pen.' : 'The guards won. They will never stop mentioning it.'}`;
  if (isPro(s)) {
    c.perf(made * 6 - 12);
    if (r.chance(made * 0.17 - 0.25 + s.job!.rank * 0.05)) {
      s.hoops.rings++;
      s.fame = clamp(s.fame + 8);
      c.cash(s.job!.salary * 0.25);
      c.log(`You won the championship with the ${s.job!.employer}.`, 'big');
      return `${line} The last one dropped as the buzzer went. You are champions, and the bonus is ${money(s.job!.salary * 0.25)}.`;
    }
    c.log(`You made ${made} of 5 in the play-offs, and went home without the ring.`);
    return `${line} ${made >= 3 ? 'You were brilliant. The other lot were better.' : 'The highlights will not include you.'}`;
  }
  if (s.hoops.team) {
    const won = made >= 3;
    c.log(`You ${won ? 'won' : 'lost'} the ${s.hoops.team} final, making ${made} of 5.`, won ? 'good' : undefined);
    return `${line} ${won ? 'They carried you off the court, and only dropped you once.' : 'The bus home was very quiet.'}`;
  }
  return `${line} ${made >= 4 ? 'Someone at the park asked who you play for.' : made >= 2 ? 'Next basket wins, you all agreed, nine times.' : 'A child gave you advice. It was good advice.'}`;
}

function yearOfHoops(c: Ctx): void {
  const { s, r } = c;
  const h = s.hoops;
  if ((h.team === 'school' && !inSchool(s)) || (h.team === 'college' && !s.study)) h.team = null;
  if (h.team || isPro(s)) {
    const minutes = isPro(s) ? 0.35 + s.job!.rank * 0.17 : 0.8;
    const average = Math.max(0.4, s.skills.basketball * 0.31 * minutes + Math.max(0, h.form) + r.range(-2, 2));
    if (isPro(s)) {
      h.seasons++;
      h.points += Math.round(average * 70);
    }
    c.skill('basketball', s.age < 30 ? 3 : 0);
    c.log(`You averaged ${average.toFixed(1)} points a game${isPro(s) ? ` for the ${s.job!.employer}` : ` for your ${h.team} team`}.`);
  }
  if (s.age > 31) c.skill('basketball', -r.int(1, 3));
  h.form = -1;
}

// ---- time ------------------------------------------------------------------

/** Chance of dying at a given age and health, before accidents. */
export function mortality(age: number, health: number): number {
  if (health <= 0) return 1;
  if (age < 18) return 0;
  return Math.min(0.95, 0.00022 * Math.exp(0.092 * (age - 25)) * clamp(1.9 - health / 55, 0.35, 1.9));
}

export function die(s: Life, cause: string): void {
  if (s.death) return;
  s.pending = [];
  s.death = { cause, ribbon: ribbonFor(s) };
  note(s, `You died of ${cause}, aged ${s.age}.`, 'big');
}

export function ribbonFor(s: Life): string {
  const worth = netWorth(s);
  const kids = s.people.filter((p) => p.kind === 'child').length;
  const c = s.job ? careerOf(s.job.career) : null;
  const checks: [string, boolean][] = [
    ['Crowned head', !!s.flags.monarch],
    ['Cold blood', !!s.flags.murderer],
    ['Perfect crime', !!s.flags.kills],
    ['The boss', s.crew?.rank === CREW.length - 1],
    ['Hall of fame', s.hoops.rings >= 3],
    ['Old lag', s.prison > 0],
    ['Long gone', s.age >= 100],
    ['Household name', s.fame >= 70],
    ['House of plenty', worth >= 1e7],
    ['Light fingers', s.crimes >= 5],
    ['Family tree', kids >= 4],
    ['Top of the ladder', (s.flags.topRank ?? 0) > 0 || (!!c && c.ranks.length > 1 && s.job!.rank === c.ranks.length - 1)],
    ['Never settled', (s.flags.countries ?? 1) >= 3],
    ['Gone too soon', s.age < 40],
    ['Ever after', !!s.flags.marriedAt && s.age - s.flags.marriedAt >= 40],
    ['Heartbreaker', (s.flags.breakups ?? 0) >= 5],
    ['Animal person', (s.flags.pets ?? 0) >= 3],
    ['Lifelong student', s.education === 3],
    ['Comfortable', worth >= 1e6],
    ['Never clocked in', s.age >= 60 && s.yearsWorked === 0],
    ['In the red', worth < 0],
    ['Beloved', living(s).filter((p) => p.kind !== 'pet' && p.kind !== 'ex' && !isPassing(p) && p.bond >= 75).length >= 5],
    ['Contented', s.stats.happy >= 80],
  ];
  return checks.find(([, ok]) => ok)?.[0] ?? 'A quiet life';
}

/** Runs after every action or choice: a life can end in the middle of a year. */
export function settle(s: Life): void {
  if (!s.death && s.stats.health <= 0) die(s, s.illnesses.length ? illnessOf(s.illnesses[s.illnesses.length - 1].id).name.replace(/^a stubborn /, '') : s.age > 60 ? 'old age' : 'complete exhaustion');
}

export function ageUp(s: Life, r: Random): void {
  if (s.death || s.pending.length) return;
  const c = new Ctx(s, r);
  const costs = budget(s);
  loveYear(c);
  s.age++;
  s.did = {};
  s.log.push({ age: s.age, lines: [] });
  yearOfPeople(c);
  if (s.prison > 0) {
    s.prison--;
    c.stat('happy', -4);
    if (s.prison === 0) {
      c.stat('happy', 25);
      c.log('You walked out of the prison gates, free, with a bus ticket and a clear plastic bag.', 'big');
    }
  } else {
    yearOfSchool(c);
    yearOfWork(c);
    yearOfHoops(c);
  }
  yearOfMoney(c, costs);
  yearOfBody(c);
  if (!s.death && r.chance(mortality(s.age, s.stats.health))) {
    const worst = s.illnesses.map((i) => illnessOf(i.id)).sort((a, b) => b.toll - a.toll)[0];
    die(s, worst && worst.toll >= 4 && worst.id !== 'flu' ? worst.name : s.age >= 72 ? 'old age' : r.pick(['a heart attack', 'a stroke', 'a road accident', 'a freak umbrella accident']));
  }
  if (s.crew && !s.prison && r.chance(0.004 * (s.crew.rank + 1))) die(s, 'a disagreement with a rival family');
  settle(s);
  if (s.death) return;
  if (!s.prison && s.flags.unsolved && r.chance(s.heat / 220)) s.pending.push({ id: 'detective' });
  s.heat = clamp(s.heat * 0.93 - 1);
  yearOfEvents(c);
  refreshMarkets(s, r);
  if (!s.pending.length && s.log[s.log.length - 1].lines.length === 0) note(s, r.pick(['A quiet year.', 'Nothing much happened, and it was rather nice.', 'The year went by faster than the last one.']));
}

function yearOfPeople(c: Ctx): void {
  const { s, r } = c;
  for (const p of living(s)) {
    p.age++;
    if (isPassing(p)) {
      c.bond(r.int(-3, 2), p);
      continue;
    }
    if (p.kind !== 'child' || p.age > 16) c.bond(-r.int(0, p.kind === 'friend' || p.kind === 'partner' ? 4 : 2), p);
    const dies = p.kind === 'pet' ? p.age > 9 && r.chance((p.age - 8) * 0.07) : p.age > 25 && r.chance(mortality(p.age, 62));
    if (dies) {
      p.alive = false;
      c.stat('happy', -Math.round(4 + p.bond / 7));
      c.log(`Your ${relation(p)} ${p.first} died, aged ${p.age}.`, 'bad');
      if (p.kind === 'partner') s.flags.marriedAt = 0;
      if (p.kind === 'mother' || p.kind === 'father') inherit(c);
      continue;
    }
    if (p.kind === 'child') {
      if (p.age === 5) c.log(`${p.first} started school and did not look back.`);
      if (p.age === 18) c.log(`${p.first} turned 18 and moved out${p.bond > 60 ? ', then came back with laundry' : ''}.`, 'big');
      if (p.age === 23) p.income = Math.round((22 + p.smarts * r.range(0.3, 1.1)) * 1000);
      if (p.age > 23 && p.age < 42 && r.chance(0.07)) {
        s.flags.grandkids = (s.flags.grandkids ?? 0) + 1;
        c.stat('happy', 9);
        c.log(`${p.first} had a baby. You are a grandparent${s.flags.grandkids > 1 ? `, ${s.flags.grandkids} times over` : ''}.`, 'big');
      }
    }
    if (p.kind === 'friend' && p.bond < 12) {
      p.kind = 'ex';
      c.log(`You and ${p.first} lost touch.`);
    }
    if (p.kind === 'partner' && p.bond < 18 && r.chance(0.45)) {
      c.log(`${p.first} said they had been unhappy for a while.`);
      endRelationship(c, p);
    }
  }
  if (s.flags.royal && !s.flags.monarch && !parentsOf(s).length && !living(s, 'sibling').some((p) => p.age > s.age)) {
    s.flags.monarch = 1;
    s.fame = clamp(s.fame + 40);
    c.log(`You were crowned ${royalTitle(s)} of ${s.country}.`, 'big');
  }
  const mum = living(s, 'mother')[0];
  if (mum && mum.age < 42 && s.age < 12 && r.chance(0.06)) {
    const sib = makePerson(s, r, 'sibling', { surname: s.surname, age: 0 });
    sib.look.skin = s.look.skin;
    s.people.push(sib);
    c.log(`You have a new baby ${relation(sib)}, ${sib.first}.`, 'big');
  }
}

function yearOfSchool(c: Ctx): void {
  const { s } = c;
  schoolYear(c);
  if (s.age === 5) c.log(`You started school. Your teacher says you ${s.stats.smarts > 60 ? 'ask excellent questions' : 'are very good at snack time'}.`, 'big');
  if (s.age === 11 && !s.droppedOut) {
    c.log('You moved up to secondary school.', 'big');
    s.pending.push({ id: 'new-school' });
  }
  if (s.age === 18 && !s.droppedOut) {
    s.education = 1;
    c.log(`You finished school with ${s.grades > 80 ? 'top marks' : s.grades > 50 ? 'decent marks' : 'marks best left undiscussed'}.`, 'big');
    s.pending.push({ id: 'leave-school' });
  }
  if (s.study) {
    c.stat('smarts', 2);
    if (--s.study.left <= 0) {
      const { kind, course } = s.study;
      leaveSchool(c);
      if (s.grades >= 78) s.flags.honours = 1;
      s.degrees.push(course);
      s.education = kind === 'graduate' ? 3 : (Math.max(2, s.education) as 2 | 3);
      c.stat('happy', 12);
      c.log(`You graduated in ${course.toLowerCase()}, with ${honours(s.grades)}.`, 'big');
    }
  }
}

function yearOfWork(c: Ctx): void {
  const { s, r } = c;
  const job = s.job;
  if (!job) return;
  const career = careerOf(job.career);
  s.yearsWorked++;
  job.years++;
  c.perf(r.int(-7, 6) + (s.stats.happy - 50) / 25);
  const edge = officeYear(c);
  if (career.fame) s.fame = clamp(s.fame + career.fame * (job.rank + 1));
  if (career.maxAge && s.age > career.maxAge + 6) {
    endJob(c);
    c.log(`${job.employer} let you go. Your knees had already told you.`, 'bad');
  } else if (job.perf < 14) {
    endJob(c);
    c.stat('happy', -12);
    c.log(`You were fired from ${job.employer}.`, 'bad');
  } else if (ladder(s)?.needs.every((n) => n.ok) && r.chance(0.1 + edge + (job.perf - 62) / 90)) {
    promote(c);
  } else {
    job.salary = Math.round(job.salary * 1.015);
  }
}

function yearOfMoney(c: Ctx, costs: BudgetLine[]): void {
  const { s, r } = c;
  if (s.fund > 0) s.fund = Math.round(s.fund * r.range(0.88, 1.27));
  for (const a of s.assets) {
    a.loan = Math.max(0, Math.round(a.loan * 1.04 - (s.prison ? 0 : mortgagePayment(a))));
    a.value = Math.round(a.value * (a.kind === 'home' ? r.range(0.97, 1.08) : 0.88));
  }
  if (s.studentLoan > 0) {
    const paid = -(costs.find((l) => l.label === 'Student loan')?.amount ?? 0);
    s.studentLoan = Math.max(0, Math.round(s.studentLoan - paid));
    if (paid > 0 && s.studentLoan === 0) c.log('You paid off your student loan.', 'good');
  }
  c.cash(costs.reduce((n, l) => n + l.amount, 0));
  if (s.money < 0 && s.fund > 0) {
    const need = Math.min(s.fund, -s.money);
    s.fund -= need;
    c.cash(need);
  }
  if (s.money < -45000) {
    s.money = 0;
    s.assets = [];
    c.stat('happy', -18);
    c.log('You went bankrupt. The debts are gone, and so is everything else.', 'bad');
  } else if (s.money < 0) c.stat('happy', -4);
}

function yearOfBody(c: Ctx): void {
  const { s, r } = c;
  const close = living(s).filter((p) => p.bond > 65 && !isPassing(p)).length;
  const base = 46 + Math.min(16, close * 3);
  c.stat('happy', Math.round((base - s.stats.happy) * 0.14) + r.int(-4, 4));
  c.stat('health', s.age < 45 ? r.int(-3, 2) : -r.int(0, 1 + Math.floor((s.age - 40) / 14)));
  if (s.age < 18) c.stat('smarts', r.int(-1, 2));
  if (s.age > 72) c.stat('smarts', -r.int(0, 2));
  c.stat('looks', s.age >= 13 && s.age < 21 ? r.int(-3, 5) : s.age > 42 ? -r.int(0, 2) : r.int(-1, 1));
  if (!careerOf(s.job?.career ?? 'paper').fame) s.fame = clamp(s.fame - 1.5);
  for (const i of [...s.illnesses]) {
    i.years++;
    const def = illnessOf(i.id);
    c.stat('health', -def.toll);
    if (i.id === 'depression') c.stat('happy', -9);
    if (i.id === 'flu') {
      s.illnesses.splice(s.illnesses.indexOf(i), 1);
      c.log('You shook off the flu at last.');
    }
  }
  const risk = 0.025 + Math.max(0, s.age - 35) * 0.0016 + (s.stats.health < 40 ? 0.05 : 0);
  if (s.age > 0 && r.chance(risk)) {
    const options = ILLNESSES.filter((d) => s.age >= d.minAge && !s.illnesses.some((i) => i.id === d.id));
    if (options.length) {
      const def = illnessOf(r.weighted(Object.fromEntries(options.map((d) => [d.id, d.weight]))));
      s.illnesses.push({ id: def.id, years: 0 });
      c.stat('happy', -4);
      c.log(`You were diagnosed with ${def.name}.`, 'bad');
    }
  }
}

const allEvents = (): GameEvent[] => (every ??= [...EVENTS, ...SCHOOL_EVENTS, ...WORK_EVENTS, ...LOVE_EVENTS]);
let every: GameEvent[] | undefined;

// ---- events ----------------------------------------------------------------

function candidate(c: Ctx, e: GameEvent | Moment): Ctx | null {
  const { s } = c;
  if ((s.prison > 0) !== !!e.prison) return null;
  if (s.age < e.ages[0] || s.age > e.ages[1]) return null;
  if (e.once && s.flags[`seen:${e.id}`]) return null;
  if (s.flags[`last:${e.id}`] && s.age - s.flags[`last:${e.id}`] < 6) return null;
  let cc = c;
  if (e.who) {
    const people = e.who(s);
    if (!people.length) return null;
    cc = new Ctx(s, c.r, c.r.pick(people));
  }
  return e.when && !e.when(cc) ? null : cc;
}

function yearOfEvents(c: Ctx): void {
  const { s, r } = c;
  const mark = (e: GameEvent | Moment) => {
    s.flags[`last:${e.id}`] = s.age;
    if (e.once) s.flags[`seen:${e.id}`] = 1;
  };
  if (r.chance(0.6)) {
    const all = MOMENTS.map((m) => ({ m, cc: candidate(c, m) })).filter((x) => x.cc);
    if (all.length) {
      const { m, cc } = r.pick(all);
      mark(m);
      cc!.log(m.run(cc!));
    }
  }
  if (!s.pending.length && s.age >= 3 && r.chance(0.72)) {
    const all = allEvents().filter((e) => !e.manual).map((e) => ({ e, cc: candidate(c, e) })).filter((x) => x.cc);
    if (all.length) {
      const { e, cc } = r.pick(all);
      mark(e);
      s.pending.push({ id: e.id, ...(cc!.p ? { person: cc!.p.id } : {}) });
    }
  }
}

export function currentEvent(s: Life, r: Random): { event: GameEvent; ctx: Ctx; text: string; choices: { label: string; run: (c: Ctx) => string }[] } | null {
  const q = s.pending[0];
  if (!q) return null;
  const event = allEvents().find((e) => e.id === q.id);
  // Work events can outlive the job they were about.
  if (!event || ((q.id === 'shift' || q.id === 'burnout') && !s.job) || (q.person !== undefined && !personById(s, q.person))) {
    s.pending.shift();
    return currentEvent(s, r);
  }
  const ctx = new Ctx(s, r, q.stranger ?? personById(s, q.person), '', q);
  return { event, ctx, text: event.text(ctx), choices: event.choices.filter((ch) => !ch.when || ch.when(ctx)).map((ch) => ({ label: typeof ch.label === 'string' ? ch.label : ch.label(ctx), run: ch.run })) };
}

/** Picks a choice in the event on screen; returns what happened. */
export function choose(s: Life, r: Random, index: number): string {
  const now = currentEvent(s, r)!;
  s.pending.shift();
  const before = s.log.reduce((n, y) => n + y.lines.length, 0);
  const result = now.choices[index].run(now.ctx);
  const logged = s.log.reduce((n, y) => n + y.lines.length, 0) > before;
  if (!logged && !now.event.silent) note(s, `${now.event.title}: ${result}`);
  settle(s);
  return result;
}
