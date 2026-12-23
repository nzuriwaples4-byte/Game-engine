// People in depth: what each one is like, what they enjoy, what a partner needs from you, and raising children.
import type { PersonAction } from './actions';
import { countryOf } from './countries';
import type { GameEvent } from './events';
import { clamp, endRelationship, living, meetSomeone, money, parentsOf, partnerOf, relation, type Ctx } from './sim';
import type { Kind, Life, Person } from './types';

// Character is worked out from the person's id, so it never changes and never needs saving.
const pickBy = <T>(p: Person, list: readonly T[], salt: number): T => list[(p.id * 7919 + salt * 104729) % list.length];
const did = (s: Life, p: Person, ...ids: string[]) => ids.some((id) => s.did[`${id}:${p.id}`]);

interface Trait { name: string; about: string; need: string; met: (s: Life, p: Person) => boolean }
const TRAITS: Trait[] = [
  { name: 'Ambitious', about: 'always has a plan', need: 'someone with a job or a course', met: (s) => !!s.job || !!s.study || s.pension > 0 },
  { name: 'Romantic', about: 'keeps every ticket stub', need: 'a date night or a trip this year', met: (s, p) => did(s, p, 'date-night', 'getaway', 'love-note') },
  { name: 'Adventurous', about: 'owns three rucksacks', need: 'a holiday or a trip this year', met: (s, p) => !!s.did.holiday || did(s, p, 'getaway', 'road-trip') },
  { name: 'Homely', about: 'has a favourite chair', need: 'time together this year', met: (s, p) => did(s, p, 'time', 'movie') },
  { name: 'Careful', about: 'reads the small print', need: 'at least $2,000 put by', met: (s) => s.money + s.fund >= 2000 },
  { name: 'Clever', about: 'finishes your crosswords', need: 'someone with smarts of 55', met: (s) => s.stats.smarts >= 55 },
  { name: 'Stylish', about: 'irons socks', need: 'someone with looks of 50', met: (s) => s.stats.looks >= 50 },
  { name: 'Sociable', about: 'knows the whole street', need: 'at least two friends in your life', met: (s) => living(s, 'friend').length >= 2 },
  { name: 'Sporty', about: 'runs for fun', need: 'someone with health of 55', met: (s) => s.stats.health >= 55 },
  { name: 'Honest', about: 'cannot play poker', need: 'to be able to trust you', met: (_s, p) => trust(p) >= 50 },
  { name: 'Cheerful', about: 'hums while cooking', need: 'someone with happiness of 50', met: (s) => s.stats.happy >= 50 },
  { name: 'Shy', about: 'leaves parties without a goodbye', need: 'proper conversations', met: (s, p) => did(s, p, 'talk', 'know') },
];
export const INTERESTS = ['music', 'books', 'cooking', 'sport', 'gardening', 'films', 'travel', 'games', 'painting', 'animals'] as const;
export type Interest = (typeof INTERESTS)[number];

export const traitOf = (p: Person) => pickBy(p, TRAITS, 3);
export const interestOf = (p: Person): Interest => pickBy(p, INTERESTS, 5);
export const trust = (p: Person) => p.trust ?? 60;
export const spark = (p: Person) => p.spark ?? 65;
const setTrust = (c: Ctx, by: number, p = c.p) => { p.trust = clamp(trust(p) + by); };
const setSpark = (c: Ctx, by: number, p = c.p) => { p.spark = clamp(spark(p) + by); };

const WORK: [number, string[]][] = [
  [28000, ['shop assistant', 'barista', 'cleaner', 'gardener', 'waiter']], [48000, ['electrician', 'nurse', 'teacher', 'bus driver', 'chef', 'librarian']],
  [72000, ['engineer', 'designer', 'police detective', 'vet', 'accountant']], [Infinity, ['surgeon', 'barrister', 'airline pilot', 'company director', 'architect']],
];
export function workOf(p: Person): string {
  if (p.species || p.age < 18) return '';
  if (p.kind === 'classmate') return 'student';
  if (p.kind === 'teacher' || p.kind === 'boss' || p.kind === 'colleague') return '';
  if (p.age >= 67) return `retired ${pickBy(p, WORK.find(([n]) => p.income < n)![1], 9)}`;
  return p.income ? pickBy(p, WORK.find(([n]) => p.income < n)![1], 9) : p.age < 23 ? 'student' : 'between jobs';
}

export const GIFTS: { id: string; name: string; cost: number; for: Interest[] }[] = [
  { id: 'record', name: 'A rare record', cost: 60, for: ['music'] }, { id: 'novel', name: 'A signed first edition', cost: 120, for: ['books'] },
  { id: 'knife', name: 'A really good chef\'s knife', cost: 150, for: ['cooking'] }, { id: 'match', name: 'Tickets to the big match', cost: 180, for: ['sport'] },
  { id: 'plant', name: 'A lemon tree', cost: 80, for: ['gardening'] }, { id: 'film', name: 'A night at the film festival', cost: 90, for: ['films'] },
  { id: 'case', name: 'A battered leather suitcase', cost: 140, for: ['travel'] }, { id: 'game', name: 'The game everyone is playing', cost: 70, for: ['games'] },
  { id: 'paints', name: 'A box of oil paints', cost: 75, for: ['painting'] }, { id: 'birds', name: 'A bird table', cost: 55, for: ['animals', 'gardening'] },
];
/** Rebuilds the present action's result: right for the person is worth far more than expensive. */
export function giveGift(c: Ctx): string {
  const { p, r } = c;
  if (p.species) return c.bond(r.int(8, 14)), `${p.first} loved it, and then ate it.`;
  const gift = GIFTS.find((g) => g.id === c.choice) ?? r.pick(GIFTS);
  c.cash(-Math.max(0, gift.cost - 40));
  if (gift.for.includes(interestOf(p))) {
    p.known = true;
    c.bond(r.int(16, 24));
    if (p.kind === 'partner') setSpark(c, 12);
    return `${gift.name}. ${p.first} went quiet, and then said "you remembered".`;
  }
  c.bond(r.int(1, 6));
  return `${gift.name}. ${p.first} said thank you, very nicely, and put it on a shelf.`;
}

/** Before the year turns: did your partner get what they need? */
export function loveYear(c: Ctx): void {
  const { s } = c;
  const p = partnerOf(s);
  if (!p || s.prison) return;
  const happy = traitOf(p).met(s, p);
  c.bond(happy ? 4 : -4, p);
  setSpark(c, (happy ? 2 : -4) - (p.tie === 'married' ? 3 : 2) + (did(s, p, 'date-night', 'getaway', 'love-note') ? 6 : 0), p);
  setTrust(c, 1, p);
  if (spark(p) < 15) c.bond(-4, p);
}

const family: Kind[] = ['mother', 'father', 'sibling', 'child'];
const kid = (lo: number, hi: number) => (_s: Life, p: Person) => p.age >= lo && p.age <= hi;

export const LOVE_ACTIONS: PersonAction[] = [
  { id: 'know', label: 'Get to know them better', minAge: 6, kinds: [...family, 'friend', 'partner', 'ex', 'classmate', 'teacher', 'colleague', 'boss'], when: (_s, p) => !p.known && p.age >= 5, run: (c) => { const { p } = c; p.known = true; c.bond(c.r.int(4, 9)); const t = traitOf(p); return `You asked, and listened. ${p.first} is ${t.name.toLowerCase()}, ${t.about}, and loves ${interestOf(p)}.`; } },
  { id: 'love-note', label: 'Leave a love note', minAge: 18, kinds: ['partner'], run: (c) => (setSpark(c, 9), c.bond(4), `${c.p.first} found it in a coat pocket, on a bad day, at exactly the right time.`) },
  { id: 'future', label: 'Talk about the future', minAge: 18, kinds: ['partner'], when: (_s, p) => p.tie !== 'married', run: (c) => { setTrust(c, 8); const b = c.p.bond; return b > 75 ? `${c.p.first} has already thought of names for the dog. This is a very good sign.` : b > 50 ? `${c.p.first} wants to keep going, and see. It is not a no.` : `${c.p.first} said "let's not put a label on it", and looked at the label on a bottle.`; } },
  { id: 'confess', label: 'Be completely honest', minAge: 18, kinds: ['partner'], run: (c) => (c.r.chance(0.65) ? (setTrust(c, 18), c.bond(5), `You said the thing you never say. ${c.p.first} said "I know", and held on.`) : (setTrust(c, 8), c.bond(-9), `It was honest. It was perhaps too honest about ${c.p.first}'s singing.`)) },
  { id: 'phone', label: 'Look through their phone', minAge: 18, kinds: ['partner'], run: (c) => { if (c.r.chance(0.45)) { setTrust(c, -28); c.bond(-15); return `${c.p.first} walked in while you were on March.`; } if (c.p.bond < 40 && c.r.chance(0.35)) { c.s.pending.unshift({ id: 'cheated', person: c.p.id }); return ''; } c.stat('happy', -3); return 'Forty photographs of soup, and a list called "things they like". It was about you.'; } },

  { id: 'best', label: 'Ask them to be your best friend', minAge: 6, kinds: ['friend'], when: (s, p) => !p.best && p.bond >= 60 && !living(s, 'friend').some((x) => x.best), run: (c) => { c.p.best = true; c.bond(15); c.stat('happy', 8); c.log(`${c.p.first} became your best friend.`, 'good'); return `"I thought I already was," said ${c.p.first}.`; } },
  { id: 'road-trip', label: 'Go on a road trip', minAge: 18, cost: 350, kinds: ['friend', 'sibling', 'partner'], when: (_s, p) => p.age >= 18, run: (c) => (c.bond(c.r.int(10, 18)), c.stat('happy', 8), c.r.pick([`You and ${c.p.first} got lost, found a lake, and told no one.`, `One tent, two of you, and a cow. You and ${c.p.first} still talk about the cow.`])) },
  { id: 'set-up', label: 'Ask them to set you up', minAge: 18, kinds: ['friend', 'sibling'], when: (s, p) => p.age >= 18 && !partnerOf(s), run: (c) => { meetSomeone(c, c.s.flags.seek === 1 ? 'f' : c.s.flags.seek === 2 ? 'm' : 'any'); const d = c.s.pending[0].stranger!; d.bond = clamp(d.bond + 10); return ''; } },
  { id: 'gossip', label: 'Have a good gossip', minAge: 10, kinds: ['friend', 'sibling', 'colleague', 'classmate'], run: (c) => { c.bond(c.r.int(4, 9)); const others = living(c.s, 'friend', 'colleague', 'classmate').filter((x) => x !== c.p); if (others.length && c.r.chance(0.2)) { const o = c.r.pick(others); c.bond(-15, o); return `${o.first} was standing right behind you.`; } return `${c.p.first} knew something about the neighbours that you will take to your grave.`; } },
  { id: 'advice', label: 'Ask for advice', minAge: 8, kinds: ['mother', 'father', 'teacher', 'boss'], run: (c) => { c.bond(c.r.int(4, 8)); c.stat(c.r.pick(['smarts', 'happy'] as const), 3); return c.r.pick([`"Never argue with a tired person," said ${c.p.first}, "including you."`, `${c.p.first} said to sleep on it. You slept on it, and it was right.`, `${c.p.first} told you a long story, and the advice was in the middle.`]); } },
  { id: 'care', label: 'Help them around the house', minAge: 14, kinds: ['mother', 'father'], when: (_s, p) => p.age >= 62, run: (c) => (c.bond(c.r.int(10, 18)), c.stat('happy', 4), `You fixed the gate and stayed for supper. ${c.p.first} waved until you were out of sight.`) },
  { id: 'story', label: 'Ask about their life', minAge: 10, kinds: ['mother', 'father'], when: (_s, p) => p.age >= 50, run: (c) => (c.bond(9), c.stat('happy', 4), c.r.pick([`${c.p.first} was once engaged to a trapeze artist. Nobody had ever thought to ask.`, `You learned why ${c.p.first} never eats plums. You will not eat them now, either.`])) },
  { id: 'sib-prank', label: 'Play a prank', minAge: 5, kinds: ['sibling'], run: (c) => (c.r.chance(0.6) ? (c.bond(7), c.stat('happy', 5), `It took ${c.p.first} a week to find the last alarm clock.`) : (c.bond(-9), `${c.p.first} is planning something. You can tell, because of the smiling.`)) },
  { id: 'closure', label: 'Make peace', minAge: 18, kinds: ['ex'], run: (c) => (c.r.chance(0.6) ? (c.bond(20), c.stat('happy', 5), `You and ${c.p.first} had one coffee, and forgave each other for most of it.`) : (c.bond(-4), `${c.p.first} brought a list.`)) },

  { id: 'read', label: 'Read a bedtime story', minAge: 18, kinds: ['child'], when: kid(0, 9), run: (c) => (c.bond(8), (c.p.smarts = clamp(c.p.smarts + 4)), c.stat('happy', 4), `${c.p.first} made you do the bear's voice again, and then again.`) },
  { id: 'homework', label: 'Help with homework', minAge: 18, kinds: ['child'], when: kid(5, 17), run: (c) => ((c.p.smarts = clamp(c.p.smarts + 5)), c.bond(c.r.int(0, 6)), c.s.stats.smarts > 45 ? 'You got nine out of ten. The teacher wrote "ask your parent to stop".' : `${c.p.first} explained it to you, kindly.`) },
  { id: 'praise', label: 'Tell them you are proud', minAge: 18, kinds: ['child'], when: kid(3, 80), run: (c) => (c.bond(9), `${c.p.first} shrugged, and then told everyone.`) },
  { id: 'ground', label: 'Ground them', minAge: 18, kinds: ['child'], when: kid(8, 17), run: (c) => (c.bond(-10), (c.p.smarts = clamp(c.p.smarts + 5)), `The door was closed, and then opened, so that it could be slammed.`) },
  { id: 'pocket', label: 'Give pocket money', minAge: 18, cost: 200, kinds: ['child'], when: kid(5, 20), run: (c) => (c.bond(7), `${c.p.first} spent it all on something that glows.`) },
  { id: 'fees', label: 'Pay for university', minAge: 18, cost: 30000, kinds: ['child'], when: (_s, p) => p.age >= 18 && p.age <= 24 && !p.degree, run: (c) => { c.p.degree = true; c.p.smarts = clamp(c.p.smarts + 10); if (c.p.income) c.p.income = Math.round(c.p.income * 1.5); c.bond(18); c.log(`You paid for ${c.p.first} to go to university.`, 'good'); return `${c.p.first} hugged you in the car park, in front of people.`; } },
  { id: 'deposit', label: 'Help them buy a home', minAge: 30, cost: 40000, kinds: ['child'], when: (_s, p) => p.age >= 22, run: (c) => (c.bond(25), c.stat('happy', 8), c.log(`You helped ${c.p.first} buy a home.`, 'good'), `There is a room in it that ${c.p.first} calls yours.`) },

  { id: 'make-friend', label: 'Become proper friends', minAge: 5, kinds: ['classmate', 'colleague'], run: (c) => { if (!c.r.chance(c.p.bond / 85)) { c.bond(3); return `${c.p.first} said "yeah, definitely", and then it was never mentioned again.`; } c.p.kind = 'friend'; c.bond(12); c.stat('happy', 5); c.log(`You and ${c.p.first} became friends.`, 'good'); return `You and ${c.p.first} are friends now, and will be long after this place.`; } },
  { id: 'help-out', label: 'Help them out', minAge: 6, kinds: ['classmate', 'colleague'], run: (c) => (c.bond(c.r.int(8, 15)), c.p.kind === 'colleague' ? `You covered for ${c.p.first} all afternoon.` : `You lent ${c.p.first} your notes, and got them back with drawings in.`) },
  { id: 'copy', label: 'Copy their homework', minAge: 8, kinds: ['classmate'], run: (c) => (c.r.chance(0.65) ? ((c.s.grades = clamp(c.s.grades + (c.p.smarts > 55 ? 6 : -3))), c.bond(-3), c.p.smarts > 55 ? 'You changed three words, and got a better mark.' : 'You copied it perfectly. It was all wrong.') : ((c.s.school ? (c.s.school.conduct = clamp(c.s.school.conduct - 14)) : 0), 'You copied the name at the top, too.')) },
  { id: 'flirt', label: 'Ask them out', minAge: 18, kinds: ['colleague', 'classmate'], when: (s, p) => p.age >= 18 && !partnerOf(s), run: (c) => { const { p, s } = c; if (!c.r.chance(clamp((p.bond - 20) / 80 + (s.stats.looks - 50) / 250, 0.05, 0.9))) { c.bond(-8); c.stat('happy', -4); return `${p.first} said it would be "weird". It is now weird.`; } p.kind = 'partner'; p.tie = 'dating'; c.bond(15); c.stat('happy', 10); c.log(`You started seeing ${p.first}, whom you met ${s.job ? 'at work' : 'on your course'}.`, 'good'); return `${p.first} had been wondering when you would ask.`; } },
  { id: 'flatter', label: 'Butter them up', minAge: 10, kinds: ['boss', 'teacher'], run: (c) => (c.r.chance(0.62) ? (c.bond(c.r.int(7, 13)), `You said the tie was "bold". ${c.p.first} wears it every day now.`) : (c.bond(-6), `${c.p.first} has heard better, and from you, last week.`)) },
  { id: 'extra-work', label: 'Offer to do extra', minAge: 13, kinds: ['boss', 'teacher'], run: (c) => { c.bond(c.r.int(8, 14)); c.stat('happy', -2); if (c.p.kind === 'boss') c.perf(5); else c.s.grades = clamp(c.s.grades + 5); return `${c.p.first} looked at you as if for the first time.`; } },
];

const venue = (label: string, cost: number, joy: number, text: string) => ({
  label: () => (cost ? `${label} (${money(cost)})` : label), when: (c: Ctx) => cost === 0 || c.s.money >= cost,
  run: (c: Ctx) => {
    c.cash(-cost);
    c.p.tie = 'married';
    c.p.livein = false;
    c.s.flags.marriedAt = c.s.age;
    c.bond(12);
    setSpark(c, 18);
    c.stat('happy', joy);
    living(c.s, 'friend', 'mother', 'father', 'sibling').forEach((p) => c.bond(cost > 1000 ? 5 : 1, p));
    c.log(`You married ${c.p.first} ${c.p.surname}.`, 'big');
    c.s.pending.unshift({ id: 'honeymoon', person: c.p.id });
    return text;
  },
});

const babyName = (i: number) => (c: Ctx) => {
  const list = countryOf(c.s.country)[c.p.sex];
  return i === 0 ? c.p.first : list[(c.p.id * 3 + i * 3 + list.indexOf(c.p.first) + 1) % list.length];
};
const nameIt = (i: number) => ({
  label: babyName(i),
  when: (c: Ctx) => i === 0 || (babyName(i)(c) !== c.p.first && babyName(i)(c) !== babyName(i - 1)(c)),
  run: (c: Ctx) => {
    const old = c.p.first;
    const name = babyName(i)(c);
    c.p.first = name;
    // The journal should only ever have known them by their real name.
    for (const y of c.s.log.slice(-2)) for (const l of y.lines) l.text = l.text.replace(` ${old} was born`, ` ${name} was born`);
    c.p.memories = c.p.memories?.map((m) => ({ ...m, text: m.text.replace(old, name) }));
    return `${name}. You say it out loud, and it fits.`;
  },
});

const pairs = (s: Life) => living(s, 'partner');
const pals = (s: Life) => living(s, 'friend');
export const LOVE_EVENTS: GameEvent[] = [
  { id: 'wedding', title: 'The wedding', ages: [18, 130], manual: true, silent: true, text: (c) => `You and ${c.p.first} need somewhere to do it, and everyone has an opinion.`, choices: [
    venue('The registry office', 0, 13, 'Ten minutes, two signatures, and chips on the way home. Perfect.'),
    venue('A garden, with friends', 4000, 18, 'It rained at the exact moment you said "I do", and nobody moved.'),
    venue('A castle, with everyone', 30000, 24, 'There was a harp, an owl, and an uncle in the moat.'),
    venue('A beach at sunset', 12000, 21, 'Barefoot, wind in the vows, sand in the cake.') ] },
  { id: 'honeymoon', title: 'The honeymoon', ages: [18, 130], manual: true, silent: true, text: (c) => `You are married. ${c.p.first} is already looking at maps.`, choices: [
    { label: 'Two weeks far away ($5,000)', when: (c) => c.s.money >= 5000, run: (c) => (c.cash(-5000), setSpark(c, 20), c.bond(10), c.stat('happy', 12), 'You learned eleven words of the language, and used them all on breakfast.') },
    { label: 'A cottage by the sea ($600)', when: (c) => c.s.money >= 600, run: (c) => (c.cash(-600), setSpark(c, 12), c.bond(8), c.stat('happy', 8), 'It had one bed, one pan, and a seal.') },
    { label: 'Straight back to normal', run: (c) => (setSpark(c, -5), 'You were putting the bins out by Tuesday, but in a married way.') } ] },
  { id: 'name-baby', title: 'What will you call them?', ages: [16, 130], manual: true, silent: true, text: (c) => `Your ${relation(c.p)} is here, seven pounds and furious, and needs a name.`, choices: [nameIt(0), nameIt(1), nameIt(2), nameIt(3)] },
  { id: 'cheated', title: 'A message', ages: [18, 120], manual: true, text: (c) => `There are messages on ${c.p.first}'s phone, to somebody else, with hearts in them.`, choices: [
    { label: 'End it', run: (c) => endRelationship(c, c.p) },
    { label: 'Talk it through', run: (c) => (setTrust(c, -25), c.stat('happy', -8), c.r.chance(0.6) ? (c.bond(8), 'It took all night, and most of a year. You are still here.') : (c.bond(-12), 'You talked. It did not help.')) },
    { label: 'Say nothing', run: (c) => (setTrust(c, -30), c.stat('happy', -12), 'You put the phone back at exactly the same angle.') } ] },
  { id: 'spark-low', title: 'Two people on a sofa', ages: [20, 100], who: (s) => pairs(s).filter((p) => spark(p) < 40), text: (c) => `You and ${c.p.first} have eaten dinner in front of the television for a month. Neither of you chose the programme.`, choices: [
    { label: 'Turn it off and dance', run: (c) => (setSpark(c, 25), c.bond(8), c.stat('happy', 6), 'You trod on each other, and laughed until the neighbours knocked.') },
    { label: 'Take up something together', run: (c) => (setSpark(c, 16), c.bond(6), `Pottery. ${c.p.first} is worryingly good, and your bowl leaks.`) },
    { label: 'Pass the remote', run: (c) => (setSpark(c, -8), 'It is a programme about canals.') } ] },
  { id: 'jealous', title: 'Who was that?', ages: [18, 90], who: (s) => pairs(s).filter((p) => trust(p) < 65), text: (c) => `${c.p.first} saw you laughing with someone, and has been very quiet since.`, choices: [
    { label: 'Explain, and introduce them', run: (c) => (setTrust(c, 15), c.bond(4), 'They got on so well that now you feel left out.') },
    { label: 'Say it is ridiculous', run: (c) => (setTrust(c, -12), c.bond(-9), 'It was ridiculous. Saying so was worse.') } ] },
  { id: 'money-row', title: 'The bank statement', ages: [22, 90], who: (s) => pairs(s).filter((p) => p.tie === 'married' || !!p.livein), text: (c) => `${c.p.first} has spread the bank statements over the table, and highlighted things.`, choices: [
    { label: 'Make a budget together', run: (c) => (c.cash(1200), setTrust(c, 10), c.bond(4), 'You cancelled four subscriptions, one of them to a magazine about boats.') },
    { label: 'Defend every purchase', run: (c) => (c.bond(-10), 'The inflatable flamingo was, you maintain, an investment.') },
    { label: 'Apologise with flowers', run: (c) => (c.cash(-80), setSpark(c, 6), `They were highlighted, too.`) } ] },
  { id: 'friend-secret', title: 'Between us', ages: [12, 80], who: pals, text: (c) => `${c.p.first} has told you a secret, a proper one, and made you promise.`, choices: [
    { label: 'Keep it', run: (c) => (c.bond(16), 'You have never told anyone. Not even now.') },
    { label: 'Tell just one person', run: (c) => (c.r.chance(0.5) ? (c.bond(-30), c.stat('happy', -5), 'One person told one person.') : (c.stat('happy', 2), 'You got away with it, and felt terrible.')) } ] },
  { id: 'friend-down', title: 'Not themselves', ages: [14, 90], who: pals, text: (c) => `${c.p.first} has stopped answering messages, and it is not like them.`, choices: [
    { label: 'Go round with soup', run: (c) => (c.bond(24), c.stat('happy', 4), `${c.p.first} did not want to talk, and did not want you to go.`) },
    { label: 'Give them space', run: (c) => (c.r.chance(0.5) ? (c.bond(4), 'They came back when they were ready.') : (c.bond(-14), 'It was the wrong kind of space.')) } ] },
  { id: 'friend-choose', title: 'The same evening', ages: [18, 70], who: (s) => (partnerOf(s) ? pals(s).filter((p) => p.bond > 45) : []), text: (c) => `${c.p.first}'s birthday is the same night as dinner with ${partnerOf(c.s).first}'s family.`, choices: [
    { label: 'Go to the birthday', run: (c) => (c.bond(14), c.bond(-10, partnerOf(c.s)), c.stat('happy', 5), 'You sang. Your phone buzzed all the way through.') },
    { label: 'Go to the dinner', run: (c) => (c.bond(-10), c.bond(12, partnerOf(c.s)), 'There were nine courses, and four of them were opinions.') },
    { label: 'Try to do both', run: (c) => (c.r.chance(0.4) ? (c.bond(10), c.bond(8, partnerOf(c.s)), 'You ran between them in one shoe. Nobody ever knew.') : (c.bond(-8), c.bond(-8, partnerOf(c.s)), 'You arrived at each just as it finished.')) } ] },
  { id: 'kid-report', title: 'The school report', ages: [22, 75], who: (s) => living(s, 'child').filter((k) => k.age >= 6 && k.age <= 17), text: (c) => `${c.p.first}'s report has come. ${c.p.smarts > 65 ? '"A pleasure to teach, and rather frightening."' : c.p.smarts > 40 ? '"Capable of more, and knows it."' : '"Excellent at lunch."'}`, choices: [
    { label: 'Celebrate it', run: (c) => (c.bond(10), 'It is on the fridge, over the last one.') },
    { label: 'Hire a tutor ($1,000)', when: (c) => c.s.money >= 1000, run: (c) => (c.cash(-1000), (c.p.smarts = clamp(c.p.smarts + 12)), c.bond(-3), `${c.p.first} grumbled, and then got it.`) },
    { label: 'Have a serious talk', run: (c) => (c.bond(-7), (c.p.smarts = clamp(c.p.smarts + 6)), 'You heard your own parent\'s voice coming out of your mouth.') } ] },
  { id: 'kid-dream', title: 'A big idea', ages: [30, 80], who: (s) => living(s, 'child').filter((k) => k.age >= 15 && k.age <= 24), text: (c) => `${c.p.first} wants to give up the sensible plan and work with ${interestOf(c.p)} instead.`, choices: [
    { label: 'Back them completely', run: (c) => { c.bond(20); c.p.known = true; if (c.p.age >= 18) c.p.income = Math.round(c.p.income * c.r.range(0.7, 2.2)); return `${c.p.first} cried a bit, and so did you, in the garage.`; } },
    { label: 'Suggest a back-up plan', run: (c) => (c.bond(2), (c.p.smarts = clamp(c.p.smarts + 4)), 'They took the advice, and pretended not to.') },
    { label: 'Forbid it', run: (c) => (c.bond(-24), 'They did it anyway, without telling you.') } ] },
  { id: 'sib-money', title: 'Family', ages: [25, 80], who: (s) => living(s, 'sibling').filter((p) => p.age >= 18), when: (c) => c.s.money > 6000, text: (c) => `Your ${relation(c.p)} ${c.p.first} has lost everything in an alpaca business, and needs $4,000.`, choices: [
    { label: 'Give it', run: (c) => (c.cash(-4000), c.bond(26), 'You were paid back in jumpers.') },
    { label: 'Offer a room instead', run: (c) => (c.bond(14), c.stat('happy', -3), 'It was for two weeks. It was eight months. There was an alpaca.') },
    { label: 'Say no', run: (c) => (c.bond(-22), 'It was a short call.') } ] },
  { id: 'parents-row', title: 'Raised voices', ages: [6, 17], once: true, when: (c) => parentsOf(c.s).length === 2, who: (s) => parentsOf(s), text: () => 'Your parents are arguing downstairs, in the special quiet voices.', choices: [
    { label: 'Go down and make tea', run: (c) => (parentsOf(c.s).forEach((p) => c.bond(10, p)), 'You could barely carry the tray. They stopped.') },
    { label: 'Turn up the music', run: (c) => (c.stat('happy', -5), c.skill('music', 4), 'You know every word of that album.') } ] },
];
