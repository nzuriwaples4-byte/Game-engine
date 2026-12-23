// Things you choose to do. Each action can be done once a year unless it says otherwise.
import { COUNTRIES, CREW, countryOf, illnessOf } from './content';
import { addFriend, addPet } from './events';
import { Ctx, arrest, bigGame, canConceive, clamp, endRelationship, haveChild, inSchool, isPro, living, meetSomeone, money, parentsOf, partnerOf, settle } from './sim';
import { LOVE_ACTIONS, giveGift } from './love';
import { SCHOOL_ACTIONS, leaveSchool } from './school';
import type { Kind, Life, Person } from './types';
import { WORK_ACTIONS, endJob } from './work';

export interface Action {
  id: string;
  group: string;
  label: string;
  hint: string;
  ages?: [number, number];
  cost?: number;
  /** Times per year. Default 1. */
  limit?: number;
  /** Where it is offered. Default: only while free. */
  prison?: 'only' | 'also';
  when?: (s: Life) => boolean;
  run: (c: Ctx) => string;
}

function crime(c: Ctx, name: string, risk: number, haul: number, years: number, win: string): string {
  const { s, r } = c;
  s.crimes++;
  if (r.chance(risk - s.stats.smarts / 600)) {
    if (s.age < 18) {
      c.stat('happy', -12);
      parentsOf(s).forEach((p) => c.bond(-15, p));
      c.log(`You were caught ${name}.`, 'bad');
      return 'You were driven home in a police car, slowly, past everyone you know.';
    }
    return arrest(c, name, years);
  }
  c.cash(haul);
  c.log(`You got away with ${name}, and ${money(haul)}.`);
  return `${win} You made ${money(haul)}.`;
}

const practise = (skill: 'music' | 'sport' | 'basketball' | 'acting' | 'writing', label: string, hint: string, lines: string[]): Action => ({
  id: `practise-${skill}`, group: 'Learn', label, hint, ages: [6, 90], cost: 0, prison: skill === 'writing' || skill === 'basketball' ? 'also' : undefined,
  run: (c) => {
    c.skill(skill, c.r.int(7, 13));
    if (skill === 'sport' || skill === 'basketball') c.stat('health', 3);
    c.stat('happy', 2);
    return `${c.r.pick(lines)} Your ${skill} skill is now ${Math.round(c.s.skills[skill])}.`;
  },
});

export const ACTIONS: Action[] = [
  ...SCHOOL_ACTIONS,
  ...WORK_ACTIONS,
  { id: 'gym', group: 'Body and mind', label: 'Work out', hint: 'Health, a little looks', ages: [12, 100], prison: 'also', run: (c) => (c.stat('health', c.r.int(3, 7)), c.stat('looks', c.r.int(0, 3)), c.r.pick(['You lifted something heavy and put it back where it was.', 'You ran until the podcast ended.', 'You did yoga, and briefly understood your spine.'])) },
  { id: 'meditate', group: 'Body and mind', label: 'Meditate', hint: 'Happiness', ages: [8, 110], prison: 'also', run: (c) => (c.stat('happy', c.r.int(3, 7)), c.stat('health', 1), 'You thought about nothing, then about lunch, then about nothing.') },
  { id: 'doctor', group: 'Body and mind', label: 'See a doctor', hint: 'Treats illness', limit: 2, when: (s) => s.illnesses.length > 0, run: (c) => {
    const { s, r } = c;
    const ill = [...s.illnesses].sort((a, b) => illnessOf(b.id).toll - illnessOf(a.id).toll)[0];
    const def = illnessOf(ill.id);
    const bill = countryOf(s.country).freeHealth || s.age < 18 ? 0 : def.cost;
    c.cash(-bill);
    const paid = bill ? ` The bill was ${money(bill)}.` : ' There was no bill.';
    if (r.chance(def.cure)) {
      s.illnesses = s.illnesses.filter((i) => i !== ill);
      c.stat('health', 8);
      c.stat('happy', 6);
      c.log(`You recovered from ${def.name}.`, 'good');
      return `The treatment worked. You are free of ${def.name}.${paid}`;
    }
    c.stat('health', 3);
    return `The treatment helped a little, but you still have ${def.name}.${paid}`;
  } },
  { id: 'spa', group: 'Body and mind', label: 'Get a makeover', hint: 'Looks', ages: [16, 100], cost: 400, run: (c) => (c.stat('looks', c.r.int(2, 6)), c.stat('happy', 2), 'You left looking expensive.') },
  { id: 'surgery', group: 'Body and mind', label: 'Cosmetic surgery', hint: 'Looks, with a risk', ages: [21, 90], cost: 12000, run: (c) => (c.r.chance(0.82) ? (c.stat('looks', c.r.int(10, 20)), 'Nobody can say what is different, only that something is.') : (c.stat('looks', -18), c.stat('health', -8), 'You look permanently surprised, and now you are.')) },

  { id: 'library', group: 'Learn', label: 'Go to the library', hint: 'Smarts', ages: [4, 110], prison: 'also', run: (c) => (c.stat('smarts', c.r.int(2, 5)), 'You went in for one book and left with six.') },
  practise('music', 'Practise the piano', 'Music skill', ['The neighbours have stopped knocking.', 'You can now play the fast bit slowly.']),
  practise('sport', 'Train with a team', 'Sport skill, health', ['You were first to the ball for once.', 'The coach nodded. The coach never nods.']),
  practise('basketball', 'Shoot hoops', 'Basketball skill, health', ['Two hundred free throws before breakfast.', 'You can go left now. Nobody will see it coming.', 'You practised the fadeaway until the lights went out.']),
  practise('acting', 'Take an acting class', 'Acting skill', ['You spent an hour being a kettle.', 'You cried on cue, then could not stop.']),
  practise('writing', 'Write every morning', 'Writing skill', ['You filled a notebook, and half of it is good.', 'You cut your favourite sentence, and it hurt, and it helped.']),

  { id: 'big-game', group: 'Basketball', label: 'Play this year\'s big game', hint: 'Five shots, and you take them', ages: [8, 75], prison: 'also', run: (c) => {
    // Played for real on the page; this is the version for anyone who would rather not.
    let made = 0;
    for (let i = 0; i < 5; i++) if (c.r.chance(0.25 + c.s.skills.basketball / 170)) made++;
    return bigGame(c, made);
  } },
  { id: 'tryout', group: 'Basketball', label: 'Try out for the team', hint: 'School or college', ages: [11, 40], when: (s) => !s.hoops.team && !isPro(s) && (s.study ? true : inSchool(s) && s.age >= 11), run: (c) => {
    const team = c.s.study ? 'college' : 'school';
    c.skill('basketball', 4);
    if (!c.r.chance(clamp((c.s.skills.basketball - (team === 'college' ? 30 : 0)) / 45, 0.05, 0.95))) { c.stat('happy', -5); return 'Your name was not on the list. You checked the back of it, too.'; }
    c.s.hoops.team = team;
    c.stat('happy', 9);
    c.log(`You made the ${team} basketball team.`, 'good');
    return `You made the ${team} team. The jersey is three sizes too big, and you will sleep in it.`;
  } },

  { id: 'friend', group: 'People', label: 'Make a friend', hint: 'Someone new', ages: [4, 110], run: (c) => {
    if (c.r.chance(0.6 + c.s.stats.happy / 300)) { const f = addFriend(c); c.stat('happy', 5); return `You hit it off with ${f.first} ${f.surname}.`; }
    c.stat('happy', -2);
    return 'You went to a mixer and spoke mainly to the cheese.';
  } },
  { id: 'date-f', group: 'People', label: 'Go on a date with a woman', hint: 'Look for love', ages: [18, 110], limit: 3, when: (s) => !partnerOf(s), run: (c) => (meetSomeone(c, 'f'), '') },
  { id: 'date-m', group: 'People', label: 'Go on a date with a man', hint: 'Look for love', ages: [18, 110], limit: 3, when: (s) => !partnerOf(s), run: (c) => (meetSomeone(c, 'm'), '') },
  { id: 'dating-app', group: 'People', label: 'Open a dating app', hint: 'Swipe through who is nearby', ages: [18, 110], when: (s) => !partnerOf(s), run: (c) => (c.s.pending.unshift({ id: 'app' }), '') },
  { id: 'fling', group: 'People', label: 'Have a secret fling', hint: 'Behind your partner\'s back', ages: [18, 100], when: (s) => !!partnerOf(s), run: (c) => {
    const p = partnerOf(c.s);
    c.stat('happy', 6);
    if (!c.r.chance(0.4)) return 'Nobody knows. You have started jumping whenever your phone buzzes.';
    c.bond(-45, p);
    p.trust = 10;
    c.stat('happy', -12);
    c.log(`${p.first} found out about your affair.`, 'bad');
    return `${p.first} read the messages. All of them, out loud.`;
  } },
  { id: 'adopt', group: 'People', label: 'Adopt a child', hint: 'Takes a home check', ages: [25, 60], cost: 9000, run: (c) => {
    if (c.s.crimes > 1 || c.s.money < 0) { c.cash(9000); return 'The agency turned you down, and returned your fee.'; }
    const k = haveChild(c, undefined, true);
    return `${k.first}, aged ${k.age}, inspects the house, the garden and you, and decides to stay.`;
  } },
  { id: 'dog', group: 'People', label: 'Adopt a dog', hint: 'From the shelter', ages: [18, 95], cost: 200, run: (c) => `${addPet(c, 'dog').first} chose you, by sitting on your foot.` },

  { id: 'royal-duty', group: 'Royal life', label: 'Open a hospital wing', hint: 'Ribbon, scissors, small talk', when: (s) => !!s.flags.royal && s.age >= 12, run: (c) => ((c.s.fame = clamp(c.s.fame + 4)), c.stat('happy', 1), 'You asked forty people what they do. One of them was a mannequin.') },
  { id: 'royal-ball', group: 'Royal life', label: 'Throw a ball at the palace', hint: 'Everyone comes', cost: 20000, when: (s) => !!s.flags.royal && s.age >= 18, run: (c) => (living(c.s).forEach((p) => c.bond(5, p)), c.stat('happy', 10), 'A duke fell in the fountain. A great success.') },
  { id: 'abdicate', group: 'Royal life', label: 'Give up your title', hint: 'There is no way back', when: (s) => !!s.flags.royal && s.age >= 18, run: (c) => { c.s.flags.royal = 0; c.s.flags.monarch = 0; c.stat('happy', 6); c.log('You gave up your royal title.', 'big'); return 'You are a private citizen. You buy a sandwich, and queue for it.'; } },
  { id: 'therapy', group: 'Body and mind', label: 'See a therapist', hint: 'Happiness', ages: [10, 110], cost: 300, run: (c) => { const low = c.s.illnesses.find((i) => i.id === 'depression'); c.stat('happy', c.r.int(6, 12)); if (low && c.r.chance(0.5)) { c.s.illnesses = c.s.illnesses.filter((i) => i !== low); c.log('With help, your depression lifted.', 'good'); return 'Week by week it gets lighter, and one morning you notice it has gone.'; } return 'You talked about your childhood for an hour, and slept like a stone.'; } },
  { id: 'haircut', group: 'Body and mind', label: 'Get a new haircut', hint: 'A whole new you', ages: [4, 110], cost: 40, run: (c) => { const old = c.s.look.style; c.s.look = { ...c.s.look, style: c.r.pick([0, 1, 2, 3, 4, 5].filter((n) => n !== old)) }; c.stat('looks', c.r.int(-2, 5)); return 'The hairdresser held up a mirror. You said "lovely", as everyone does.'; } },
  { id: 'driving-test', group: 'Learn', label: 'Take your driving test', hint: 'So you can drive your own car', ages: [17, 90], cost: 120, limit: 2, when: (s) => !s.flags.licence, run: (c) => { if (c.r.chance(0.45 + c.s.stats.smarts / 300)) { c.s.flags.licence = 1; c.stat('happy', 7); c.log('You passed your driving test.', 'good'); return 'You passed. The examiner unclenched, finger by finger.'; } return 'You failed, for reasons involving a duck pond.'; } },
  { id: 'post', group: 'Out and about', label: 'Post something online', hint: 'Followers, maybe', ages: [13, 110], limit: 2, run: (c) => { const roll = c.r.next(); if (roll < 0.12) { c.s.fame = clamp(c.s.fame + 7); return 'It went everywhere. Your aunt has framed it.'; } if (roll < 0.25) { c.stat('happy', -7); return 'It was misunderstood by eleven thousand people.'; } c.s.fame = clamp(c.s.fame + 1); c.stat('happy', 1); return 'Fourteen likes, one of them your own.'; } },
  { id: 'club', group: 'Out and about', label: 'Go clubbing', hint: 'Happiness, at a cost to health', ages: [18, 80], cost: 80, limit: 3, run: (c) => (c.stat('happy', c.r.int(3, 8)), c.stat('health', -2), living(c.s, 'friend').forEach((p) => c.bond(3, p)), c.r.pick(['You danced until your shoes gave up.', 'The DJ played your song. You told everyone it was your song.', 'You lost your voice, one earring, and all sense of time.'])) },
  { id: 'races', group: 'Out and about', label: 'Bet $500 on a horse', hint: 'Five to one', ages: [18, 110], cost: 500, limit: 5, run: (c) => (c.r.chance(0.18) ? (c.cash(2500), c.stat('happy', 7), 'Gravy Boat came in by a nose. You collect $2,500.') : (c.stat('happy', -3), 'Your horse stopped to look at a hat.')) },
  { id: 'volunteer', group: 'Out and about', label: 'Volunteer', hint: 'Happiness', ages: [12, 100], run: (c) => (c.stat('happy', c.r.int(4, 8)), 'You served two hundred soups, and were told off for the portions.') },
  { id: 'holiday', group: 'Out and about', label: 'Take a holiday', hint: 'Happiness', ages: [18, 100], cost: 3000, run: (c) => { const f = partnerOf(c.s); if (f) c.bond(9, f); living(c.s, 'child').filter((k) => k.age < 18).forEach((k) => c.bond(7, k)); c.stat('happy', c.r.int(9, 15)); return c.r.pick(['You saw a famous ruin and an even better sandwich.', 'It rained for six days, and the seventh made up for it.', 'You learned to say "another one, please" in a new language.']); } },
  { id: 'lottery', group: 'Out and about', label: 'Play the lottery', hint: 'One in five thousand', ages: [18, 110], cost: 20, limit: 5, run: (c) => (c.r.chance(1 / 5000) ? (c.cash(8_000_000), c.stat('happy', 40), c.log('You won $8,000,000 on the lottery.', 'big'), 'Every number. Every single number. You won $8,000,000.') : c.r.chance(0.08) ? (c.cash(100), 'You won $100, and will now play forever.') : 'Not one number.') },
  { id: 'casino', group: 'Out and about', label: 'Bet $1,000 on red', hint: 'Slightly worse than even', ages: [18, 110], cost: 1000, limit: 5, run: (c) => (c.r.chance(18 / 38) ? (c.cash(2000), c.stat('happy', 5), 'Red. You collect $2,000 and look around for someone to tell.') : (c.stat('happy', -4), 'Black. The croupier does not even look sorry.')) },
  { id: 'emigrate', group: 'Out and about', label: 'Move abroad', hint: 'Start again elsewhere', ages: [18, 85], cost: 7000, run: (c) => {
    const { s, r } = c;
    if (!r.chance(0.8 - s.crimes * 0.15)) { c.cash(7000); return 'Your visa was refused on a technicality, the technicality being you.'; }
    const to = c.choice ? countryOf(c.choice) : r.pick(COUNTRIES.filter((x) => x.name !== s.country));
    s.country = to.name;
    s.city = r.pick(to.cities);
    endJob(c);
    leaveSchool(c);
    if (s.flags.royal) { s.flags.royal = 0; s.flags.monarch = 0; c.log('You gave up your title to live abroad.'); }
    s.flags.countries = (s.flags.countries ?? 1) + 1;
    c.stat('happy', 8);
    c.log(`You moved to ${s.city}, ${to.name}.`, 'big');
    return `You land in ${s.city}, ${to.name}, with two suitcases and the wrong plug adaptor.`;
  } },
  { id: 'write-book', group: 'Out and about', label: 'Publish a memoir', hint: 'Needs writing of 40', ages: [25, 110], when: (s) => s.skills.writing >= 40, run: (c) => { const n = Math.round(c.r.range(200, 9000) * (1 + c.s.fame / 6)); c.cash(n); c.s.fame = clamp(c.s.fame + 3); return `Critics called it "a book". It earned you ${money(n)}.`; } },

  { id: 'shoplift', group: 'Crime', label: 'Shoplift', hint: 'Small risk, small reward', ages: [10, 100], run: (c) => crime(c, 'shoplifting', 0.3, c.r.int(20, 300), 1, 'You walked out wearing three hats.') },
  { id: 'burgle', group: 'Crime', label: 'Burgle a house', hint: 'Up to 4 years', ages: [16, 90], run: (c) => crime(c, 'burglary', 0.42, c.r.int(1500, 14000), c.r.int(2, 4), 'In through the window, out through the front door.') },
  { id: 'car-theft', group: 'Crime', label: 'Steal a car', hint: 'Up to 5 years', ages: [16, 90], run: (c) => crime(c, 'car theft', 0.45, c.r.int(3000, 28000), c.r.int(2, 5), 'You were three streets away before you noticed the baby seat, which was, thankfully, empty.') },
  { id: 'con', group: 'Crime', label: 'Sell a bridge you do not own', hint: 'Fraud, up to 6 years', ages: [18, 95], run: (c) => crime(c, 'fraud', 0.45, c.r.int(5000, 60000), c.r.int(2, 6), 'He asked whether it came with the river. You said yes.') },
  { id: 'embezzle', group: 'Crime', label: 'Embezzle from work', hint: 'Up to 7 years', ages: [18, 80], when: (s) => !!s.job && s.job.salary > 20000, run: (c) => crime(c, 'embezzlement', 0.45, c.s.job!.salary * c.r.range(0.3, 1.4), c.r.int(3, 7), 'It went down in the accounts as "stationery".') },
  { id: 'museum', group: 'Crime', label: 'Rob a museum', hint: 'Up to 12 years', ages: [18, 90], when: (s) => s.crimes >= 2, run: (c) => crime(c, 'art theft', 0.66, c.r.int(80, 900) * 1000, c.r.int(6, 12), 'You hung a photocopy in its place. Attendance is up.') },

  { id: 'crew-join', group: 'The family', label: 'Ask to join the family', hint: 'They have heard of you', ages: [18, 70], when: (s) => !s.crew && s.crimes >= 1, run: (c) => {
    if (!c.r.chance(0.35 + c.s.crimes * 0.12)) return 'They laughed, then stopped, then asked you to leave.';
    c.s.crew = { rank: 0, respect: 0 };
    c.log('You joined the family. Not yours, the other kind.', 'big');
    return 'You kissed a ring and were handed a list of sandwiches to fetch. Everyone starts somewhere.';
  } },
  { id: 'crew-job', group: 'The family', label: 'Do a job for the family', hint: 'Money and respect', limit: 2, when: (s) => !!s.crew, run: (c) => {
    const crew = c.s.crew!;
    const job = c.r.pick([['smuggling', 'Forty crates of cheese crossed the border, some of them cheese.'], ['extortion', 'Nice shop he had. He agreed that it was.'], ['running an illegal casino', 'The house always wins, and this week you were the house.']]);
    const text = crime(c, job[0], 0.24, c.r.int(2000, 9000) * (1 + crew.rank * 2), c.r.int(2, 6), job[1]);
    if (c.s.charge) return text;
    crew.respect += c.r.int(22, 40);
    if (crew.respect >= 100 && crew.rank < CREW.length - 1) {
      crew.respect = 0;
      crew.rank++;
      c.stat('happy', 8);
      c.log(`The family made you ${crew.rank === CREW.length - 1 ? 'the boss' : `a ${CREW[crew.rank][0].toLowerCase()}`.replace('a underboss', 'underboss')}.`, 'big');
      return `${text} And you have been promoted: ${CREW[crew.rank][0].toLowerCase()}.`;
    }
    return text;
  } },
  { id: 'crew-leave', group: 'The family', label: 'Leave the family', hint: 'Not everyone manages it', when: (s) => !!s.crew, run: (c) => {
    c.s.crew = null;
    c.log('You left the family.');
    if (c.r.chance(0.3)) { c.stat('health', -25); return 'They let you go, down two flights of stairs.'; }
    return 'You were allowed to walk away. They kept your coat.';
  } },
  { id: 'heist', group: 'Crime', label: 'Rob a bank', hint: 'Up to 14 years', ages: [18, 90], run: (c) => crime(c, 'bank robbery', 0.72, c.r.int(60, 400) * 1000, c.r.int(7, 14), 'It took four minutes and all of your nerve.') },

  { id: 'behave', group: 'Inside', label: 'Behave impeccably', hint: 'May shorten your sentence', prison: 'only', run: (c) => { if (c.s.prison > 1 && c.r.chance(0.45)) { c.s.prison--; return 'The parole board took a year off your sentence.'; } return 'A guard noticed, and pretended not to.'; } },
  { id: 'appeal', group: 'Inside', label: 'Appeal', hint: 'Costs $5,000', prison: 'only', cost: 5000, run: (c) => { if (c.r.chance(0.12 + c.s.stats.smarts / 500)) { c.s.prison = 0; c.stat('happy', 25); c.log('Your conviction was overturned.', 'big'); return 'Overturned. You walk out into weather.'; } return 'Appeal denied, in one page.'; } },
  { id: 'escape', group: 'Inside', label: 'Attempt an escape', hint: 'Fail and it gets longer', prison: 'only', run: (c) => { if (c.r.chance(0.14 + c.s.stats.smarts / 900)) { c.s.prison = 0; c.s.crimes++; c.stat('happy', 25); c.log('You escaped from prison in a laundry van.', 'big'); return 'You left in a laundry van, folded, and very clean.'; } c.s.prison += 3; c.stat('health', -6); return 'You tunnelled into the governor\'s office. Three more years.'; } },
];

/** Why an action is unavailable right now, or null. Hidden actions are not listed at all. */
export function blocked(s: Life, a: Action): string | null {
  if (a.cost && s.money < a.cost) return `Costs ${money(a.cost)}`;
  if ((s.did[a.id] ?? 0) >= (a.limit ?? 1)) return 'Done for this year';
  return null;
}

export function available(s: Life): Action[] {
  return ACTIONS.filter((a) => {
    if (s.prison > 0 ? !a.prison : a.prison === 'only') return false;
    if (a.ages && (s.age < a.ages[0] || s.age > a.ages[1])) return false;
    return !a.when || a.when(s);
  });
}

export function perform(a: Action, c: Ctx): string {
  c.s.did[a.id] = (c.s.did[a.id] ?? 0) + 1;
  if (a.cost) c.cash(-a.cost);
  const text = a.run(c);
  settle(c.s);
  return text;
}

// ---- things to do with one person ------------------------------------------

export interface PersonAction {
  id: string;
  label: string;
  minAge?: number;
  cost?: number;
  kinds?: Kind[];
  when?: (s: Life, p: Person) => boolean;
  run: (c: Ctx) => string;
}

const human: Kind[] = ['mother', 'father', 'sibling', 'friend', 'partner', 'ex', 'child'];
const courting = (tie: Person['tie'][]) => (_s: Life, p: Person) => tie.includes(p.tie);

const around: Kind[] = [...human, 'classmate', 'colleague'];

export const PERSON_ACTIONS: PersonAction[] = [
  ...LOVE_ACTIONS.filter((a) => a.id === 'know'),
  { id: 'time', label: 'Spend time together', minAge: 3, kinds: [...around, 'pet'], run: (c) => (c.bond(c.r.int(6, 13)), c.stat('happy', 3), c.p.kind === 'pet' ? `You and ${c.p.first} went on a very long walk, some of it carried.` : c.r.pick([`You and ${c.p.first} cooked something ambitious and ordered pizza.`, `You and ${c.p.first} walked and talked until the streetlights came on.`, `You lost to ${c.p.first} at cards, four times.`])) },
  { id: 'talk', label: 'Have a proper conversation', minAge: 6, kinds: [...around, 'teacher', 'boss'], when: (_s, p) => p.age >= 5, run: (c) => (c.r.chance(0.75) ? (c.bond(c.r.int(4, 9)), `${c.p.first} told you something they had never told anyone.`) : (c.bond(-4), 'It turned into a conversation about politics.')) },
  { id: 'gift', label: 'Give a present', minAge: 16, cost: 40, kinds: [...around, 'pet'], run: giveGift },
  { id: 'money', label: 'Ask for money', minAge: 10, kinds: ['mother', 'father'], run: (c) => { if (c.r.chance(c.p.bond / 130) && c.s.familyWealth > 500) { const n = Math.round(Math.min(c.s.familyWealth * 0.04, 6000) * c.r.range(0.3, 1)); c.s.familyWealth -= n; c.cash(n); c.bond(-3); return `${c.p.first} gave you ${money(n)}, and a look.`; } c.bond(-5); return `${c.p.first} explained where money comes from.`; } },
  { id: 'compliment', label: 'Pay a compliment', minAge: 4, kinds: around, run: (c) => (c.r.chance(0.82) ? (c.bond(c.r.int(3, 7)), `You told ${c.p.first} something true and kind. It landed.`) : (c.bond(-3), `${c.p.first} asked what you want.`)) },
  { id: 'movie', label: 'Go to the cinema', minAge: 8, cost: 30, kinds: human, when: (_s, p) => p.age >= 4, run: (c) => (c.bond(c.r.int(4, 9)), c.stat('happy', 2), `You and ${c.p.first} whispered the whole way through. Row F was furious.`) },
  { id: 'concert', label: 'Go to a concert', minAge: 14, cost: 160, kinds: human, when: (_s, p) => p.age >= 12, run: (c) => (c.bond(c.r.int(7, 13)), c.stat('happy', 5), `You and ${c.p.first} sang every word, some of them correct.`) },
  { id: 'date-night', label: 'Plan a date night', minAge: 18, cost: 120, kinds: ['partner'], run: (c) => ((c.p.spark = clamp((c.p.spark ?? 65) + 14)), c.bond(c.r.int(8, 15)), c.stat('happy', 5), c.r.pick(['Candles, pasta, and a violinist who would not leave.', 'You got lost on the way, and that was the best part.', 'You split a pudding, unevenly, and lied about it.'])) },
  { id: 'getaway', label: 'Take a romantic weekend away', minAge: 18, cost: 1400, kinds: ['partner'], run: (c) => ((c.p.spark = clamp((c.p.spark ?? 65) + 20)), c.bond(c.r.int(13, 22)), c.stat('happy', 10), `You and ${c.p.first} did not look at a phone for two days.`) },
  { id: 'surprise', label: 'Throw a surprise party', minAge: 18, cost: 500, kinds: human, run: (c) => (c.r.chance(0.8) ? (c.bond(c.r.int(12, 20)), c.stat('happy', 5), `${c.p.first} screamed, then cried, then ate the whole letter F.`) : (c.bond(-4), `${c.p.first} hates surprises, and now also balloons.`)) },
  { id: 'move-in', label: 'Move in together', minAge: 18, kinds: ['partner'], when: (_s, p) => !p.livein && p.tie !== 'married', run: (c) => { if (!c.r.chance((c.p.bond - 25) / 55)) { c.bond(-8); return `${c.p.first} likes having ${c.p.sex === 'f' ? 'her' : 'his'} own front door.`; } c.p.livein = true; c.bond(8); c.stat('happy', 8); c.log(`You and ${c.p.first} moved in together.`, 'good'); return `You own two kettles now. Neither of you will give yours up.`; } },
  { id: 'counselling', label: 'Go to couples counselling', minAge: 18, cost: 350, kinds: ['partner'], when: (_s, p) => p.bond < 65, run: (c) => (c.r.chance(0.72) ? ((c.p.trust = clamp((c.p.trust ?? 60) + 20)), c.bond(c.r.int(12, 24)), 'You learned to say "I feel" before the bit about the towels.') : (c.bond(-6), 'You agreed on one thing: you both disliked the counsellor.')) },
  { id: 'prenup', label: 'Ask for a prenup', minAge: 18, cost: 900, kinds: ['partner'], when: (_s, p) => p.tie === 'engaged' && !p.prenup, run: (c) => { if (c.r.chance(c.p.bond / 120)) { c.p.prenup = true; c.bond(-6); return `${c.p.first} signed it, and pressed very hard with the pen.`; } c.bond(-16); return `${c.p.first} would like to know how long you have been planning the divorce.`; } },
  { id: 'reunite', label: 'Ask to get back together', minAge: 18, kinds: ['ex'], when: (s, p) => !!p.romance && p.age >= 18 && !partnerOf(s), run: (c) => { if (!c.r.chance(c.p.bond / 95)) { c.bond(-6); c.stat('happy', -5); return `${c.p.first} has "moved on", and says it twice.`; } c.p.kind = 'partner'; c.p.tie = 'dating'; c.p.prenup = false; c.bond(30); c.stat('happy', 10); c.log(`You and ${c.p.first} got back together.`, 'good'); return `You and ${c.p.first} agree that it will be different this time.`; } },
  { id: 'argue', label: 'Pick a fight', minAge: 4, kinds: [...around, 'teacher', 'boss'], run: (c) => (c.bond(-c.r.int(10, 22)), c.stat('happy', -2), `You said something you had been saving. ${c.p.first} had been saving something too.`) },
  { id: 'propose', label: 'Propose', minAge: 18, cost: 1500, kinds: ['partner'], when: courting(['dating']), run: (c) => { if (c.r.chance((c.p.bond - 35) / 50)) { c.p.tie = 'engaged'; c.bond(12); c.stat('happy', 14); c.log(`You and ${c.p.first} got engaged.`, 'big'); return `${c.p.first} said yes before you finished the sentence.`; } c.bond(-15); c.stat('happy', -12); return `${c.p.first} looked at the ring, then at the exit.`; } },
  { id: 'wed', label: 'Plan the wedding', minAge: 18, kinds: ['partner'], when: courting(['engaged']), run: (c) => (c.s.pending.unshift({ id: 'wedding', person: c.p.id }), '') },
  { id: 'elope', label: 'Elope', minAge: 18, cost: 200, kinds: ['partner'], when: courting(['engaged']), run: (c) => { c.p.tie = 'married'; c.s.flags.marriedAt = c.s.age; c.bond(10); c.stat('happy', 14); parentsOf(c.s).forEach((p) => c.bond(-8, p)); c.log(`You eloped with ${c.p.first} ${c.p.surname}.`, 'big'); return 'Two witnesses, borrowed from the café next door. It was perfect.'; } },
  { id: 'baby', label: 'Try for a baby', minAge: 18, kinds: ['partner'], when: canConceive, run: (c) => { if (c.r.chance(0.55)) { const k = haveChild(c, c.p); c.bond(6); return `It's a ${k.sex === 'f' ? 'girl' : 'boy'}. ${k.first} has your eyes and ${c.p.first}'s volume.`; } c.stat('happy', -3); return 'No luck this year.'; } },
  ...LOVE_ACTIONS.filter((a) => a.id !== 'know'),
  { id: 'split', label: 'Break up', minAge: 18, kinds: ['partner'], when: courting(['dating', 'engaged']), run: (c) => endRelationship(c, c.p) },
  { id: 'divorce', label: 'File for divorce', minAge: 18, kinds: ['partner'], when: courting(['married']), run: (c) => endRelationship(c, c.p) },
  { id: 'murder', label: 'Plot their murder', minAge: 18, kinds: [...human, 'colleague', 'boss'], when: (_s, p) => p.age >= 18, run: (c) => (c.s.pending.unshift({ id: 'murder', person: c.p.id }), '') },
];

export function personActions(s: Life, p: Person): PersonAction[] {
  if (s.prison > 0) return PERSON_ACTIONS.filter((a) => a.id === 'talk' && p.kind !== 'pet');
  return PERSON_ACTIONS.filter((a) => s.age >= (a.minAge ?? 0) && (!a.kinds || a.kinds.includes(p.kind)) && (!a.when || a.when(s, p)));
}

export function personBlocked(s: Life, p: Person, a: PersonAction): string | null {
  if (a.cost && s.money < a.cost) return `Costs ${money(a.cost)}`;
  return s.did[`${a.id}:${p.id}`] ? 'Done for this year' : null;
}

export function performWith(a: PersonAction, c: Ctx): string {
  c.s.did[`${a.id}:${c.p.id}`] = 1;
  if (a.cost) c.cash(-a.cost);
  const text = a.run(c);
  settle(c.s);
  return text;
}
