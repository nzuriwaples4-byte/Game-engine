/**
 * Fourscore: a life simulator. One button makes you a year older; everything else is your fault.
 * The rules live in sim.ts, events.ts and actions.ts and know nothing about the page. This file draws the
 * state as HTML and turns clicks into calls. It uses Kiln's seeded Random and synth audio, without the canvas.
 */
import { AudioManager, Random } from '../../src/index';
import { available, blocked, perform, performWith, personActions, personBlocked, ACTIONS, PERSON_ACTIONS } from './actions';
import { City, type CityHost, type Option } from './city';
import { avatar, court, petAvatar, scene, sky } from './art';
import { CREW, CAREERS, COUNTRIES, COURSES, GRAD_COURSES, RIBBONS, careerOf, illnessOf } from './content';
import {
  Ctx, STAT_LABEL, ageUp, apply, arrest, bigGame, budget, buy, canBuy, choose, continueAs, currentEvent, enrol, funding, inSchool, jobTitle, leaveJob, living,
  money, netWorth, newLife, personById, relation, rollBirth, royalTitle, sell, settle, upgrade, whyNot, type Funding,
} from './sim';
import { room } from './rooms';
import { STREET_LIMIT, askOut, attack, befriend, caught, fenceCar, mug, pickpocket, raid, stealCar, talk } from './street';
import { PLACES, Town, type PlaceId } from './town';
import type { Gender, Life, Person, StatName } from './types';

interface Album {
  lives: { name: string; years: string; age: number; cause: string; ribbon: string }[];
  muted: boolean;
}

const KEY = 'fourscore.v1';
const rng = new Random();
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const dlg = $<HTMLDialogElement>('dlg');
const esc = (t: unknown) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

const audio = new AudioManager();
audio.defineAll({
  tick: { wave: 'triangle', freq: 440, duration: 0.12, arpeggio: [1, 1.5], arpeggioStep: 0.05, volume: 0.3 },
  good: { wave: 'triangle', freq: 523, duration: 0.35, arpeggio: [1, 1.26, 1.5], arpeggioStep: 0.08, volume: 0.3 },
  bad: { wave: 'triangle', freq: [300, 170], duration: 0.3, volume: 0.3 },
  end: { wave: 'sine', freq: 392, duration: 1.8, arpeggio: [1, 0.84, 0.75, 0.5], arpeggioStep: 0.35, volume: 0.35 },
});

let life: Life | null = null;
let album: Album = { lives: [], muted: false };
/** The open panel, e.g. `work` or `person:12`. */
let sheet = '';
/** What just happened, shown before anything else. */
let outcome: { text: string; delta: string } | null = null;

// ---- saving ----------------------------------------------------------------

type Saved = { life: Life | null; album: Album };
const hot = (window as unknown as { claude?: { hot?: { snapshot(f: () => unknown): void; ready?(f: (d: unknown) => void): void; data?: unknown } } }).claude?.hot;

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ life, album }));
  } catch {
    /* storage blocked: the game still works, it just forgets */
  }
}

function load(data: unknown): void {
  let saved = data as Saved | undefined;
  if (!saved?.album) {
    try {
      saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved;
    } catch {
      /* unreadable save */
    }
  }
  if (saved?.album) album = saved.album;
  if (saved?.life?.version === 1) life = upgrade(saved.life);
  audio.muted = album.muted;
  render();
}

// ---- running things --------------------------------------------------------

const tracked = (s: Life) => ({ ...s.stats, money: s.money });

/** Runs something that changes the life, then shows what it did. */
function act(run: (c: Ctx) => string, person?: Person): void {
  const s = life!;
  const before = tracked(s);
  const text = run(new Ctx(s, rng, person));
  const after = tracked(s);
  let mood = 0;
  const delta = (Object.keys(before) as (StatName | 'money')[]).map((k) => {
    const d = Math.round(after[k]) - Math.round(before[k]);
    if (!d) return '';
    if (k !== 'money') mood += d;
    const sign = d > 0 ? '+' : '−';
    return `<span class="${d > 0 ? 'up' : 'down'}">${k === 'money' ? `${sign}${money(Math.abs(d))}` : `${STAT_LABEL[k]} ${sign}${Math.abs(d)}`}</span>`;
  }).join('');
  outcome = text ? { text, delta } : null;
  audio.play(s.death ? 'end' : mood < 0 ? 'bad' : 'good');
  finish();
}

function finish(): void {
  if (city && (life?.death || life?.prison || life?.city !== city.town.city)) closeCity();
  if (life?.death && !life.flags.recorded) {
    life.flags.recorded = 1;
    album.lives.push({ name: `${life.first} ${life.surname}`, years: `${life.birthYear}–${life.birthYear + life.age}`, age: life.age, cause: life.death.cause, ribbon: life.death.ribbon });
  }
  save();
  render();
}

// ---- main screen -----------------------------------------------------------

const face = (p: Person) => `<span class="face">${p.species ? petAvatar(p.species, p.look.shirt) : avatar(p.look, p.age, p.alive, p.bond)}</span>`;
const bar = (v: number, colour = 'var(--ink)') => `<i class="bar"><i style="width:${v}%;--c:${colour}"></i></i>`;

function occupation(s: Life): string {
  if (s.prison > 0) return `In prison, ${s.prison} ${s.prison === 1 ? 'year' : 'years'} left`;
  const parts: string[] = [];
  if (s.flags.royal) parts.push(`${royalTitle(s)} of ${s.country}`);
  if (s.study) parts.push(`Studying ${s.study.course.toLowerCase()}`);
  else if (inSchool(s)) parts.push(s.age < 11 ? 'Primary school' : 'Secondary school');
  if (s.job) parts.push(jobTitle(s));
  if (s.crew) parts.push(`${CREW[s.crew.rank][0].toLowerCase()} in the family`);
  return cap(parts.join(', ') || ' ').trim() || (s.age < 5 ? 'At home' : s.pension ? 'Retired' : s.age < 18 ? 'Out of school' : 'Out of work');
}

const ICONS = {
  work: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  money: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500c2.300.8 3.500 2.800 3.500 5.500',
  todo: 'M12 3l2.600 5.800 6.400.7-4.800 4.300 1.400 6.200L12 16.800 6.400 20l1.400-6.200L3 9.500l6.400-.7z',
};

function renderMain(): void {
  const s = life;
  const tone = sky(s?.age ?? 0);
  document.documentElement.style.setProperty('--sky', tone.top);
  document.documentElement.style.setProperty('--low', tone.low);
  if (!s) return;
  const corner = `<div class="corner"><button data-do="mute" aria-pressed="${album.muted}">${album.muted ? 'Sound off' : 'Sound on'}</button><button data-do="open:album">Album</button></div>`;
  const walk = s.age >= 6 && !s.prison && !s.death ? `<button class="walk" data-do="city">Walk around ${esc(s.city)}</button>` : '';
  $('scene').innerHTML = scene(s) + corner + walk;
  const stat = (label: string, v: number) => `<div class="stat"><span>${label}<b>${Math.round(v)}</b></span>${bar(v, v < 25 ? 'var(--hot)' : 'var(--ink)')}</div>`;
  $('who').innerHTML = `<div class="name"><h1>${esc(s.first)} ${esc(s.surname)}</h1><span class="cash ${s.money < 0 ? 'neg' : ''}">${money(s.money)}</span></div>
<p class="sub">${esc(occupation(s))} · ${esc(s.city)}, ${esc(s.country)}</p>
<div class="stats">${(Object.keys(STAT_LABEL) as StatName[]).map((k) => stat(STAT_LABEL[k], s.stats[k])).join('')}${s.fame >= 1 ? stat('Fame', s.fame) : ''}</div>`;
  const log = $('log');
  log.innerHTML = s.log.map((y) => `<div class="year"><h3 aria-label="Age ${y.age}">${y.age}</h3><div>${y.lines.map((l) => `<p class="${l.tone ? `t-${l.tone}` : ''}">${esc(l.text)}</p>`).join('')}</div></div>`).join('');
  const tab = (id: keyof typeof ICONS, label: string) => `<button data-do="open:${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[id]}"/></svg>${label}</button>`;
  const nav = document.querySelector('nav')!;
  if (!nav.children.length) nav.innerHTML = `${tab('work', 'Work')}${tab('money', 'Money')}<button id="age" data-do="age"></button>${tab('people', 'People')}${tab('todo', 'Do')}`;
  $('age').innerHTML = s.death ? 'The end' : `Age ${s.age + 1}<br><small>next year</small>`;
  // Last, once everything around the journal has its final size.
  log.scrollTop = log.scrollHeight;
}

// ---- panels ----------------------------------------------------------------

const row = (what: string, title: string, sub: string, end = '', off = false) =>
  `<button class="row" data-do="${what}" ${off ? 'disabled' : ''}><span><b>${esc(title)}</b><small>${esc(sub)}</small></span>${end ? `<span class="end">${end}</span>` : ''}</button>`;
const fact = (title: string, end: string, tone = '') => `<div class="row"><span>${esc(title)}</span><span class="end ${tone}">${end}</span></div>`;
const WAY: Record<Funding, string> = { scholarship: 'Scholarship', parents: 'Ask your parents to pay', cash: 'Pay from savings', loan: 'Take a student loan', free: 'Enrol, it is free' };

const SHEETS: Record<string, (s: Life, arg: string) => [string, string]> = {
  work(s) {
    let h = '';
    if (s.prison > 0) return ['Work & study', '<p>There is a job in the laundry. It is not a career.</p>'];
    if (inSchool(s) || s.study) h += `<h3>${s.study ? esc(s.study.course) : 'School'}</h3><p>${s.study ? `${s.study.left} ${s.study.left === 1 ? 'year' : 'years'} to go. ` : ''}Your grades are ${Math.round(s.grades)} out of 100.</p>${bar(s.grades)}`;
    if (s.job) {
      const c = careerOf(s.job.career);
      const next = c.ranks[s.job.rank + 1];
      h += `<h3>${esc(jobTitle(s))}</h3><p>${esc(cap(s.job.employer))}, ${money(s.job.salary)} a year</p>${bar(s.job.perf, s.job.perf < 30 ? 'var(--hot)' : 'var(--ink)')}<p class="note">Performance ${Math.round(s.job.perf)}. ${next ? `Next step: ${next.toLowerCase()}.` : 'This is as high as it goes.'}</p>
<div class="pills"><button class="pill" data-do="hard" ${s.did.hard ? 'disabled' : ''}>Work harder</button><button class="pill" data-do="raise" ${s.did.raise ? 'disabled' : ''}>Ask for a raise</button><button class="pill" data-do="quit">${s.age >= 60 ? 'Retire' : 'Quit'}</button></div>`;
    }
    if (s.degrees.length) h += `<h3>Degrees</h3><p>${s.degrees.map(esc).join(', ')}</p>`;
    if (s.age >= 18 && !s.study && s.education >= 1) {
      const courses = COURSES.filter((c) => !s.degrees.includes(c));
      const grads = s.education >= 2 ? GRAD_COURSES.filter((g) => !s.degrees.includes(g.name) && (!g.from || g.from.some((f) => s.degrees.includes(f)))) : [];
      h += `<h3>University</h3><p class="note">Four years. Your course decides which jobs open up.</p><div class="pills">${courses.map((c) => `<button class="pill" data-do="open:course:${c}">${c}</button>`).join('')}</div>`;
      if (grads.length) h += `<h3>Graduate school</h3><div class="pills">${grads.map((g) => `<button class="pill" data-do="open:course:${g.name}">${g.name}</button>`).join('')}</div>`;
    }
    if (s.age >= 13) {
      const list = s.openings.map((o, i) => ({ o, i, why: whyNot(s, careerOf(o.career)) })).filter(({ o, why }) => !why || (careerOf(o.career).minAge ?? 18) <= s.age).sort((a, b) => Number(!!a.why) - Number(!!b.why) || b.o.salary - a.o.salary);
      h += `<h3>Hiring this year</h3>${list.map(({ o, i, why }) => row(`apply:${i}`, careerOf(o.career).ranks[0], why ?? o.employer, money(o.salary), !!why)).join('') || '<p>Nobody is hiring. Try again next year.</p>'}`;
    } else h += `<p class="note">${s.age < 5 ? 'You start school at 5.' : ''} You can take a paper round at 13.</p>`;
    return ['Work & study', h];
  },
  course(s, name) {
    const g = GRAD_COURSES.find((x) => x.name === name);
    const years = g?.years ?? 4;
    const { fee, ways } = funding(s, years);
    const jobs = CAREERS.filter((c) => c.courses?.includes(name)).map((c) => c.ranks[Math.min(1, c.ranks.length - 1)].toLowerCase());
    return [name, `<p>${years} years${fee ? `, ${money(fee * years)} in total` : ', with no fees here'}. ${jobs.length ? `Opens doors as: ${jobs.join(', ')}.` : 'Good for any job that asks for a degree.'}</p>${s.job && !careerOf(s.job.career).partTime ? '<p class="note">You will have to leave your job.</p>' : ''}${ways.map((w) => `<button class="choice" data-do="enrol:${name}:${w}">${WAY[w]}</button>`).join('')}`];
  },
  money(s) {
    const lines = budget(s);
    const total = lines.reduce((n, l) => n + l.amount, 0);
    let h = `<h3>What you have</h3>${fact('Cash', money(s.money), s.money < 0 ? 'down' : '')}${s.fund ? fact('Index fund', money(s.fund)) : ''}${s.studentLoan ? fact('Student loan', money(-s.studentLoan), 'down') : ''}${fact('Net worth', money(netWorth(s)))}`;
    if (lines.length) h += `<h3>Next year</h3>${lines.map((l) => fact(l.label, money(l.amount), l.amount > 0 ? 'up' : '')).join('')}${fact('Left over', money(total), total < 0 ? 'down' : 'up')}`;
    if (s.age >= 18 && !s.prison) {
      h += `<h3>Index fund</h3><p class="note">Grows about 7% in an average year. Some years are not average.</p><div class="pills">${[1000, 10000].map((n) => `<button class="pill" data-do="invest:${n}" ${s.money < n ? 'disabled' : ''}>Put in ${money(n)}</button>`).join('')}<button class="pill" data-do="invest:half" ${s.money < 200 ? 'disabled' : ''}>Put in half</button><button class="pill" data-do="cashout" ${s.fund ? '' : 'disabled'}>Take it all out</button></div>`;
      if (s.assets.length) h += `<h3>You own</h3>${s.assets.map((a) => row(`sell:${a.id}`, a.name, a.loan ? `Worth ${money(a.value)}, ${money(a.loan)} owed` : `Worth ${money(a.value)}`, 'Sell')).join('')}`;
      h += `<h3>For sale</h3>${s.market.map((a) => {
        const can = canBuy(s, a);
        return `<div class="row"><span><b>${esc(a.name)}</b><small>${money(a.value)}${a.kind === 'home' && !can.cash ? `, or ${money(a.value * 0.15)} down with a mortgage` : ''}</small></span>${can.cash ? `<button class="pill" data-do="buy:${a.id}">Buy</button>` : can.mortgage ? `<button class="pill" data-do="mortgage:${a.id}">Mortgage</button>` : `<span class="end note">Out of reach</span>`}</div>`;
      }).join('')}`;
    }
    return ['Money', h];
  },
  people(s) {
    const groups: [string, Person['kind'][]][] = [['Partner', ['partner']], ['Children', ['child']], ['Parents', ['mother', 'father']], ['Siblings', ['sibling']], ['Friends', ['friend']], ['Pets', ['pet']], ['Out of touch', ['ex']]];
    const h = groups.map(([label, kinds]) => {
      const list = s.people.filter((p) => kinds.includes(p.kind)).sort((a, b) => Number(b.alive) - Number(a.alive) || b.age - a.age);
      return list.length ? `<h3>${label}</h3>${list.map((p) => `<button class="row ${p.alive ? '' : 'gone'}" data-do="open:person:${p.id}" ${p.alive ? '' : 'disabled'}>${face(p)}<span><b>${esc(p.first)} ${esc(p.surname)}</b><small>${p.alive ? `${cap(relation(p))}, ${p.age}` : `${cap(relation(p))}, died aged ${p.age}`}</small>${p.alive ? bar(p.bond, p.bond < 25 ? 'var(--hot)' : 'var(--ink)') : ''}</span></button>`).join('')}` : '';
    }).join('');
    return ['People', h];
  },
  person(s, id) {
    const p = personById(s, Number(id))!;
    const work = p.species || p.age < 18 ? '' : p.income ? `Earns about ${money(p.income)} a year. ` : 'Not working. ';
    return [`${p.first} ${p.surname}`.trim(), `<div class="row">${face(p)}<span><b>${cap(relation(p))}, ${p.age}</b><small>${work}Closeness ${Math.round(p.bond)} of 100</small>${bar(p.bond, p.bond < 25 ? 'var(--hot)' : 'var(--ink)')}</span></div>${personActions(s, p).map((a) => {
      const why = personBlocked(s, p, a);
      return row(`with:${a.id}:${p.id}`, a.label, why ?? (a.cost ? money(a.cost) : ''), '', !!why);
    }).join('')}`];
  },
  todo(s) {
    const list = available(s);
    const first = ['Inside', 'Basketball'];
    const groups = [...new Set(list.map((a) => a.group))].sort((a, b) => first.indexOf(b) - first.indexOf(a));
    const ill = s.illnesses.length ? `<p class="t-bad">You have ${s.illnesses.map((i) => illnessOf(i.id).name).join(' and ')}.</p>` : '';
    const police = s.heat >= 1 && s.flags.unsolved ? `<p class="t-bad">Police interest in you: ${Math.round(s.heat)} of 100.</p>` : '';
    const crew = s.crew ? `<p>${CREW[s.crew.rank][0]} in the family${s.crew.rank < CREW.length - 1 ? `, ${Math.min(100, s.crew.respect)} of 100 respect towards ${CREW[s.crew.rank + 1][0].toLowerCase()}` : ''}.</p>` : '';
    const h = s.hoops;
    const hoops = h.seasons ? `<p>${h.points.toLocaleString('en-US')} career points in ${h.seasons} ${h.seasons === 1 ? 'season' : 'seasons'}, ${h.rings} ${h.rings === 1 ? 'championship' : 'championships'}.</p>` : '';
    return ['Do something', ill + police + crew + hoops + (groups.map((g) => `<h3>${g}</h3>${list.filter((a) => a.group === g).map((a) => {
      const why = blocked(s, a);
      return row(`do:${a.id}`, a.label, why ?? a.hint, a.cost ? money(a.cost) : '', !!why);
    }).join('')}`).join('') || '<p>You are very small. For now, your options are sleeping, eating and shouting.</p>')];
  },
  album() {
    const got = new Set(album.lives.map((l) => l.ribbon));
    return ['Album', `<h3>Ribbons, ${got.size} of ${Object.keys(RIBBONS).length}</h3><div class="badges">${Object.entries(RIBBONS).map(([n, how]) => `<div class="${got.has(n) ? 'got' : 'no'}"><b>${n}</b><span class="note">${how}</span></div>`).join('')}</div>
<h3>Past lives</h3>${[...album.lives].reverse().map((l) => `<div class="row"><span><b>${esc(l.name)}</b><small>${l.years}, ${esc(l.cause)}</small></span><span class="end">${l.ribbon}</span></div>`).join('') || '<p>None yet. This is your first go.</p>'}
<h3>Start over</h3><button class="choice" data-do="open:restart">Abandon this life</button>`];
  },
  emigrate: (s) => ['Move abroad', `<p>It costs ${money(7000)}, and you will leave your job behind. A criminal record makes a visa harder to get.</p><label>Where to?<select id="dest">${COUNTRIES.filter((c) => c.name !== s.country).map((c) => `<option>${c.name}</option>`).join('')}</select></label><button class="choice main" data-do="move">Apply for a visa</button>`],
  place(s, id) {
    const place = PLACE_ACTIONS[id as PlaceId];
    const list = available(s).filter((a) => place.includes(a.id));
    let h = '';
    if (id === 'home') h += row('leave-city', 'Go inside', 'Back to your journal');
    if (id === 'work') h += (s.job ? row('hard', 'Work harder', jobTitle(s), '', !!s.did.hard) + row('raise', 'Ask for a raise', money(s.job.salary), '', !!s.did.raise) : '') + (s.age >= 13 ? row('open:work', 'See who is hiring', 'Jobs and courses') : '');
    if (id === 'dealer') h += s.age >= 18 ? row('open:money', 'Look at homes and cars', 'Buy, sell or get a mortgage') : '';
    if (id === 'police' && s.flags.unsolved) h += row('surrender', 'Confess to murder', 'It has been on your mind');
    h += list.map((a) => {
      const why = blocked(s, a);
      return row(`do:${a.id}`, a.label, why ?? a.hint, a.cost ? money(a.cost) : '', !!why);
    }).join('');
    return [PLACES[id as PlaceId], room(id as PlaceId, s) + (h || '<p>There is nothing for you to do here at the moment.</p>')];
  },
  restart: () => ['Abandon this life?', '<p>It will not be added to the album, and it cannot be brought back.</p><button class="choice main" data-do="abandon">Abandon it and be born again</button><button class="choice" data-do="close">Keep living</button>'],
};

// ---- the big game ----------------------------------------------------------

/** Five shots: stop the marker inside the green. Skill widens the green; each shot is faster. */
let game: { shots: boolean[]; zone: number; width: number; at: number; flying: boolean } | null = null;

function nextShot(): void {
  game!.width = 11 + life!.skills.basketball * 0.2;
  game!.zone = rng.range(30, 94 - game!.width);
  game!.flying = false;
}

function startGame(): void {
  life!.did['big-game'] = 1;
  save();
  game = { shots: [], zone: 0, width: 0, at: 0, flying: false };
  nextShot();
  renderDialog();
  const mine = game;
  let last = performance.now();
  let phase = 0;
  const step = (now: number) => {
    if (game !== mine) return;
    if (!mine.flying) phase += Math.min(0.05, (now - last) / 1000) * (0.62 + mine.shots.length * 0.13);
    last = now;
    mine.at = 100 * (1 - Math.abs(1 - ((phase * 2) % 2)));
    const marker = document.getElementById('marker');
    if (marker) marker.style.left = `${mine.at}%`;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function shoot(): void {
  const g = game;
  if (!g || g.flying || g.shots.length >= 5) return;
  g.flying = true;
  const off = g.at < g.zone ? g.at - g.zone : g.at > g.zone + g.width ? g.at - g.zone - g.width : 0;
  const hit = off === 0;
  audio.play('tick');
  // Short shots drop before the rim, long ones sail over it.
  const land = hit ? 317 : off < 0 ? 317 - Math.min(90, 26 - off) : 317 + Math.min(80, 26 + off);
  const from = performance.now();
  const fly = (now: number) => {
    if (game !== g) return;
    const t = Math.min(1.25, (now - from) / 620);
    const u = Math.min(1, t);
    const y = 160 - 68 * u - 4 * 82 * u * (1 - u) + (t > 1 ? (t - 1) * 260 : 0);
    document.getElementById('ball')?.setAttribute('transform', `translate(${62 + (land - 62) * u} ${y}) rotate(${-300 * t})`);
    if (t < 1.25) return void requestAnimationFrame(fly);
    g.shots.push(hit);
    audio.play(hit ? 'good' : 'bad');
    if (g.shots.length < 5) nextShot();
    renderDialog();
  };
  requestAnimationFrame(fly);
}

function gameView(g: NonNullable<typeof game>): string {
  const made = g.shots.filter(Boolean).length;
  const over = g.shots.length >= 5;
  const s = life!;
  const title = s.prison ? 'Inmates against guards' : s.job?.career === 'basketball' ? 'The championship' : s.hoops.team ? `The ${s.hoops.team} final` : 'Five shots at the park';
  return `<div class="event"><h2>${title}</h2><div class="court">${court()}</div><div class="meter"><i style="left:${g.zone}%;width:${g.width}%"></i><b id="marker" style="left:${g.at}%"></b></div>
<div class="tally" role="status">${Array.from({ length: 5 }, (_, i) => `<i class="${i < g.shots.length ? (g.shots[i] ? 'in' : 'out') : ''}"></i>`).join('')}<span>${g.shots.length ? `${g.shots[g.shots.length - 1] ? 'In' : 'Missed'}. ${made} of ${g.shots.length}` : 'Stop the marker in the green'}</span></div>
<button class="choice main" data-do="${over ? 'final' : 'shoot'}">${over ? 'Hear the buzzer' : 'Shoot'}</button></div>`;
}

// ---- the city --------------------------------------------------------------

/** What each building offers: the same actions as the Do panel, in the place you would go for them. */
const PLACE_ACTIONS: Record<PlaceId, string[]> = {
  home: ['meditate', 'practise-writing', 'practise-music', 'post', 'dating-app'], work: ['embezzle'], school: ['study', 'tryout', 'practise-acting', 'driving-test'],
  gym: ['gym', 'practise-sport'], library: ['library', 'study', 'write-book'], hospital: ['doctor', 'therapy', 'surgery'], bank: [], museum: [],
  casino: ['casino', 'lottery', 'races'], club: ['club', 'date-f', 'date-m', 'fling'], cafe: ['friend', 'date-f', 'date-m', 'volunteer'], shop: ['shoplift', 'haircut', 'spa'],
  police: [], airport: ['holiday', 'emigrate'], dealer: [], docks: ['crew-join', 'crew-job', 'crew-leave', 'con'], shelter: ['dog', 'volunteer'], court: ['big-game', 'practise-basketball', 'tryout'],
};
let city: City | null = null;

/** Runs something in the street: the result is a line on screen instead of a dialog. */
function street(run: (c: Ctx) => string): string {
  const s = life!;
  const text = run(new Ctx(s, rng));
  settle(s);
  if (s.death) sheet = 'end';
  const waiting = s.death || s.pending.length;
  if (waiting) finish();
  else {
    save();
    renderMain();
  }
  return text;
}

const host = (s: Life): CityHost => ({
  city: s.city, country: s.country, look: s.look, age: s.age, muted: album.muted,
  cars: s.flags.licence ? s.assets.filter((a) => a.kind === 'car').length : 0,
  money: () => money(s.money),
  options(t: Town): Option[] {
    const { door, walker, car } = t.near();
    const out: Option[] = [];
    if (t.car) {
      if (door?.place === 'docks' && t.car.stolen) out.push({ id: 'fence', label: 'Sell the car for parts', bad: true });
      return [...out, { id: 'leave-car', label: 'Get out' }];
    }
    if (walker?.state === 'down') out.push({ id: 'attack', label: `Kill ${walker.name}`, bad: true });
    const calm = t.wanted < 1;
    if (door && calm) out.push({ id: 'enter', label: door.place === 'court' ? 'Play basketball' : `Go into: ${PLACES[door.place]}` });
    if (door && calm && s.age >= 18 && (door.place === 'bank' || door.place === 'museum') && !s.did[`raid:${door.place}`]) out.push({ id: 'raid', label: `Rob the ${door.place}`, bad: true });
    if (car && s.age >= 16) out.push({ id: 'car', label: car.own ? 'Drive your car' : car.kind === 'traffic' ? 'Hijack the car' : 'Steal the car', bad: !car.own });
    if (walker && (walker.state === 'walk' || walker.state === 'back')) {
      out.push({ id: 'talk', label: `Talk to ${walker.name}` });
      const more = (s.did.met ?? 0) < 6;
      if (s.age >= 18 && more) out.push({ id: 'befriend', label: 'Make friends' });
      if (s.age >= 18 && more && !living(s, 'partner').length) out.push({ id: 'ask', label: 'Ask out' });
      if (s.age >= 10 && !walker.robbed) out.push({ id: 'pocket', label: 'Pick pocket', bad: true });
      if (s.age >= 18 && !walker.robbed) out.push({ id: 'mug', label: 'Mug', bad: true });
      if (s.age >= 18) out.push({ id: 'attack', label: 'Attack', bad: true });
    }
    return out;
  },
  run(id, t) {
    const { door, walker } = t.near();
    if (id === 'enter' && door) {
      open(`place:${door.place}`);
      return '';
    }
    if (id === 'leave-car') {
      t.leaveCar();
      return '';
    }
    return street((c) => {
      if (id === 'fence') return fenceCar(c, t);
      if (id === 'raid' && (door?.place === 'bank' || door?.place === 'museum')) return raid(c, t, door.place);
      if (id === 'car') return stealCar(c, t);
      if (!walker) return '';
      if (id === 'talk') return talk(c, walker);
      if (id === 'befriend') return befriend(c, walker);
      if (id === 'ask') return askOut(c, walker), '';
      if (id === 'pocket') return pickpocket(c, t, walker);
      if (id === 'mug') return mug(c, t, walker);
      return attack(c, t, walker);
    });
  },
  busted(t) {
    closeCity();
    act((c) => caught(c, t.charge, t.loot));
  },
  leave: () => closeCity(),
});

function openCity(): void {
  const s = life!;
  if (city || s.death || s.prison || s.pending.length) return;
  sheet = '';
  renderDialog();
  const h = host(s);
  $('app').inert = true;
  city = new City($('city'), h, new Town(s.city, s.country, rng, h.cars));
  if ((s.did.street ?? 0) >= STREET_LIMIT) city.toast('The whole town is watching you. No street crime until next year.');
}

function closeCity(): void {
  city?.close();
  city = null;
  $('app').inert = false;
  if (sheet.startsWith('place')) sheet = '';
  renderMain();
}

// ---- dialogs ---------------------------------------------------------------

let draft = rollBirth(rng);

const birthForm = () => `<div class="event"><span class="face">${avatar(draft.look, 0)}</span><h2>You are about to be born</h2><p>One button makes you a year older. The rest is up to you.</p>
<form id="birth"><label>First name<input id="first" maxlength="20" autocomplete="off" value="${esc(draft.first)}"></label><label>Surname<input id="surname" maxlength="24" autocomplete="off" value="${esc(draft.surname)}"></label>
<label>Gender<select id="gender">${([['f', 'Female'], ['m', 'Male'], ['x', 'Non-binary']] as const).map(([v, l]) => `<option value="${v}" ${draft.gender === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
<label>Country<select id="country">${COUNTRIES.map((c) => `<option ${draft.country === c.name ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label>
<button type="button" class="choice" data-do="reroll">Someone else</button><button class="choice main">Be born</button></form></div>`;

function epitaph(s: Life): string {
  const heirs = living(s, 'child');
  const n = s.people.filter((p) => p.kind === 'child').length;
  const grand = s.flags.grandkids ?? 0;
  return `<div class="event"><span class="face">${avatar(s.look, s.age, false)}</span><h2>${esc(s.first)} ${esc(s.surname)}, ${s.birthYear}–${s.birthYear + s.age}</h2><span class="rib">${s.death!.ribbon}</span>
<p>Died of ${esc(s.death!.cause)}, aged ${s.age}. Left ${netWorth(s) < 0 ? `debts of ${money(-netWorth(s))}` : money(netWorth(s))}${n ? `, ${n} ${n === 1 ? 'child' : 'children'}` : ''}${grand ? ` and ${grand} ${grand === 1 ? 'grandchild' : 'grandchildren'}` : ''}.</p>
${heirs.map((k) => `<button class="choice" data-do="heir:${k.id}">Continue as ${esc(k.first)}, ${k.age}</button>`).join('')}<button class="choice main" data-do="rebirth">Start a new life</button><button class="choice" data-do="close">Read the journal</button></div>`;
}

/** Decides what the dialog shows: an outcome, then a waiting event, then the end, then the open panel. */
function renderDialog(): void {
  const s = life;
  let html = '';
  let locked = true;
  if (!s) html = birthForm();
  else if (game) html = gameView(game);
  else if (outcome) html = `<div class="event"><p>${esc(outcome.text)}</p>${outcome.delta ? `<div class="delta">${outcome.delta}</div>` : ''}<button class="choice main" data-do="ok">Carry on</button></div>`;
  else if (s.pending.length) {
    const now = currentEvent(s, rng);
    if (!now) return renderDialog();
    html = `<div class="event">${now.ctx.p ? face(now.ctx.p) : ''}<h2>${esc(now.event.title)}</h2><p>${esc(now.text)}</p>${now.choices.map((c, i) => `<button class="choice" data-do="choose:${i}">${esc(c.label)}</button>`).join('')}</div>`;
  } else if (sheet === 'end' && s.death) html = epitaph(s);
  else if (sheet) {
    const [name, ...arg] = sheet.split(':');
    const [title, body] = SHEETS[name](s, arg.join(':'));
    html = `<div class="head"><h2>${esc(title)}</h2><button class="x" data-do="close" aria-label="Close">×</button></div><div class="body">${body}</div>`;
    locked = false;
  }
  dlg.dataset.locked = locked ? '1' : '';
  const same = dlg.dataset.sheet === sheet && !locked;
  const scroll = same ? (scrolls[sheet] ?? 0) : 0;
  if (!locked) dlg.dataset.sheet = sheet;
  dlg.innerHTML = html;
  city?.pause(!!html);
  if (!html) {
    if (dlg.open) dlg.close();
    dlg.dataset.sheet = '';
    return;
  }
  if (!dlg.open) dlg.showModal();
  const body = dlg.querySelector<HTMLElement>('.body');
  if (body) {
    body.scrollTop = scroll;
    body.addEventListener('scroll', () => (scrolls[sheet] = body.scrollTop));
  }
  // Focus the first choice for keyboards, but not the name field: that would open a phone's keyboard.
  if (s) dlg.querySelector<HTMLElement>('.choice, .x')?.focus({ preventScroll: true });
}
const scrolls: Record<string, number> = {};

function render(): void {
  renderMain();
  renderDialog();
}

function open(name: string): void {
  sheet = name;
  if (name === 'person' || !name.includes(':')) scrolls[name] = 0;
  renderDialog();
}

// ---- input -----------------------------------------------------------------

function readDraft(): void {
  draft.first = $<HTMLInputElement>('first').value;
  draft.surname = $<HTMLInputElement>('surname').value;
}

function begin(next: Life | null): void {
  life = next;
  sheet = '';
  outcome = null;
  if (!next) draft = rollBirth(rng);
  finish();
}

const COMMANDS: Record<string, (arg: string, arg2: string) => void> = {
  age() {
    const s = life!;
    if (s.death) return open('end');
    const { happy } = s.stats;
    ageUp(s, rng);
    if (s.death) sheet = 'end';
    audio.play(s.death ? 'end' : s.stats.happy < happy - 10 ? 'bad' : 'tick');
    finish();
  },
  open: (name, arg) => (life!.death && name !== 'album' ? open('end') : open(arg ? `${name}:${arg}` : name)),
  close: () => ((sheet = ''), renderDialog()),
  'leave-city'() {
    closeCity();
    COMMANDS.close('', '');
  },
  ok() {
    outcome = null;
    if (life!.death) sheet = 'end';
    // The panel may be about someone who has just left, or no longer apply.
    const p = sheet.startsWith('person:') ? personById(life!, Number(sheet.slice(7))) : undefined;
    if (p && !p.alive) sheet = 'people';
    render();
  },
  choose: (i) => act(() => choose(life!, rng, Number(i))),
  apply: (i) => act((c) => apply(c, Number(i))),
  quit: () => act(leaveJob),
  hard: () => act((c) => {
    c.s.did.hard = 1;
    c.perf(c.r.int(7, 13));
    c.stat('happy', -3);
    return 'You stayed late, answered everything, and learned where the light switches are.';
  }),
  raise: () => act((c) => {
    c.s.did.raise = 1;
    const job = c.s.job!;
    if (c.r.chance((job.perf - 40) / 70)) {
      job.salary = Math.round(job.salary * 1.08);
      return `You asked, and it worked. You now earn ${money(job.salary)} a year.`;
    }
    c.perf(-5);
    return 'Your boss laughed, then saw your face, then said "let\'s circle back".';
  }),
  enrol(course, way) {
    sheet = 'work';
    act((c) => enrol(c, course, way as Funding));
  },
  invest: (n) => act((c) => {
    const amount = n === 'half' ? Math.floor(c.s.money / 2) : Number(n);
    c.cash(-amount);
    c.s.fund += amount;
    return `${money(amount)} is now in the index fund. You will try not to check it every day.`;
  }),
  cashout: () => act((c) => {
    const n = c.s.fund;
    c.s.fund = 0;
    c.cash(n);
    return `You took out ${money(n)}.`;
  }),
  buy: (id) => act((c) => buy(c, Number(id), false)),
  mortgage: (id) => act((c) => buy(c, Number(id), true)),
  sell: (id) => act((c) => sell(c, Number(id))),
  shoot,
  final() {
    const made = game!.shots.filter(Boolean).length;
    game = null;
    act((c) => bigGame(c, made));
  },
  city: () => openCity(),
  move() {
    const to = $<HTMLSelectElement>('dest').value;
    sheet = '';
    const s = life!;
    act((c) => perform(ACTIONS.find((a) => a.id === 'emigrate')!, new Ctx(s, c.r, undefined, to)));
  },
  surrender: () => act((c) => arrest(c, 'murder', 18)),
  do: (id) => id === 'big-game' ? startGame() : id === 'emigrate' ? open('emigrate') : act((c) => perform(ACTIONS.find((a) => a.id === id)!, c)),
  with: (id, who) => act((c) => performWith(PERSON_ACTIONS.find((a) => a.id === id)!, c), personById(life!, Number(who))),
  heir: (id) => begin(continueAs(life!, Number(id), rng)),
  rebirth: () => begin(null),
  abandon: () => begin(null),
  reroll() {
    draft = rollBirth(rng);
    renderDialog();
  },
  mute() {
    album.muted = audio.muted = !album.muted;
    finish();
  },
};

document.addEventListener('click', (e) => {
  const target = (e.target as Element).closest<HTMLElement>('[data-do]');
  if (!target) {
    if (e.target === dlg && !dlg.dataset.locked) COMMANDS.close('', '');
    return;
  }
  audio.unlock();
  const [name, arg = '', ...rest] = target.dataset.do!.split(':');
  COMMANDS[name](arg, rest.join(':'));
});

document.addEventListener('change', (e) => {
  const el = e.target as HTMLSelectElement;
  if (el.id !== 'gender' && el.id !== 'country') return;
  // A new gender or country means a new suggested name, unless the player typed their own.
  const old = { first: draft.first, surname: draft.surname };
  readDraft();
  const typed = { first: draft.first !== old.first, surname: draft.surname !== old.surname };
  const kept = { first: draft.first, surname: draft.surname };
  draft = rollBirth(rng, $<HTMLSelectElement>('country').value, $<HTMLSelectElement>('gender').value as Gender);
  if (typed.first) draft.first = kept.first;
  if (typed.surname) draft.surname = kept.surname;
  renderDialog();
  $(el.id).focus();
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  readDraft();
  audio.unlock();
  begin(newLife(rng, draft));
  audio.play('good');
});

dlg.addEventListener('cancel', (e) => {
  e.preventDefault();
  if (!dlg.dataset.locked) COMMANDS.close('', '');
});

document.fonts?.ready.then(() => ($('log').scrollTop = $('log').scrollHeight));
hot?.snapshot(() => ({ life, album }));
if (hot?.ready) hot.ready(load);
else load(hot?.data);
