// Things that happen to you. MOMENTS just go in the journal; EVENTS stop time and ask.
// events.ts and sim.ts import each other, but only use one another inside functions.
import type { Ctx } from './sim';
import { article, endRelationship, haveChild, inSchool, living, money, makePerson, parentsOf, pick3, relation, sendToPrison, canConceive } from './sim';
import type { Life, Person } from './types';

interface Base {
  id: string;
  ages: [number, number];
  once?: boolean;
  /** People this could be about; one is picked and becomes `c.p`. None means it cannot happen. */
  who?: (s: Life) => Person[];
  when?: (c: Ctx) => boolean;
}

export interface Moment extends Base {
  run: (c: Ctx) => string;
}

export interface Choice {
  label: string;
  when?: (c: Ctx) => boolean;
  run: (c: Ctx) => string;
}

export interface GameEvent extends Base {
  title: string;
  text: (c: Ctx) => string;
  choices: Choice[];
  /** Only started by the game, never at random. */
  manual?: boolean;
  /** Do not write the outcome in the journal. */
  silent?: boolean;
}

const free = (s: Life) => !s.study && !inSchool(s);
const siblings = (s: Life) => living(s, 'sibling');
const friends = (s: Life) => living(s, 'friend');
const partner = (s: Life) => living(s, 'partner');
const youngKids = (s: Life) => living(s, 'child').filter((k) => k.age >= 3 && k.age < 13);
const teens = (s: Life) => living(s, 'child').filter((k) => k.age >= 13 && k.age < 19);
const working = (c: Ctx) => !!c.s.job;

export const MOMENTS: Moment[] = [
  { id: 'm-word', ages: [1, 1], once: true, run: (c) => `Your first word was "${c.r.pick(['no', 'moon', 'biscuit', 'more', 'cat'])}".` },
  { id: 'm-walk', ages: [1, 2], once: true, run: () => 'You learned to walk, and immediately walked into a table.' },
  { id: 'm-dino', ages: [3, 8], once: true, run: (c) => (c.stat('smarts', 3), 'You can now name forty dinosaurs, and do.') },
  { id: 'm-hair', ages: [3, 9], once: true, run: (c) => (c.stat('looks', -3), 'You cut your own hair with the kitchen scissors.') },
  { id: 'm-tooth', ages: [5, 8], once: true, run: (c) => (c.cash(2), 'You lost a tooth and made two dollars. Best margins of your career.') },
  { id: 'm-bike', ages: [5, 10], once: true, run: (c) => (c.stat('happy', 4), 'You rode a bike without anyone holding on.') },
  { id: 'm-den', ages: [6, 11], run: (c) => (c.stat('happy', 5), 'You spent the whole summer building a den.') },
  { id: 'm-grow', ages: [12, 15], once: true, run: (c) => (c.stat('looks', 4), 'You grew four inches and none of your trousers came with you.') },
  { id: 'm-spots', ages: [13, 17], once: true, run: (c) => (c.stat('looks', -5), 'Your skin has chosen this year to express itself.') },
  { id: 'm-book', ages: [9, 80], run: (c) => (c.stat('smarts', 3), 'You read a book that rearranged the furniture in your head.') },
  { id: 'm-song', ages: [12, 30], run: (c) => (c.stat('happy', 3), 'You played one song four hundred times and regret nothing.') },
  { id: 'm-sib', ages: [4, 17], who: siblings, run: (c) => (c.bond(-6), `You and ${c.p.first} drew a chalk line down the middle of the room.`) },
  { id: 'm-sib2', ages: [6, 70], who: siblings, run: (c) => (c.bond(9), `${c.p.first} made you laugh so hard you had to sit down.`) },
  { id: 'm-friend', ages: [7, 80], who: friends, run: (c) => (c.bond(8), c.stat('happy', 3), `You and ${c.p.first} talked until it got light.`) },
  { id: 'm-20', ages: [18, 60], run: (c) => (c.cash(20), 'You found a twenty in an old coat.') },
  { id: 'm-sour', ages: [20, 60], once: true, run: (c) => (c.stat('happy', 3), 'You kept a sourdough starter alive for a full year. Its name is Gerald.') },
  { id: 'm-ikea', ages: [19, 60], who: partner, run: (c) => (c.bond(-4), `You and ${c.p.first} assembled a wardrobe together. You are still speaking.`) },
  { id: 'm-kitchen', ages: [20, 95], who: partner, run: (c) => (c.bond(9), c.stat('happy', 5), `You and ${c.p.first} danced in the kitchen while the pasta boiled over.`) },
  { id: 'm-meeting', ages: [22, 65], when: working, run: (c) => (c.stat('happy', -3), 'You attended a meeting about reducing the number of meetings.') },
  { id: 'm-praise', ages: [22, 65], when: working, run: (c) => (c.perf(6), 'Your boss praised your work in front of everyone.') },
  { id: 'm-print', ages: [18, 65], when: working, run: (c) => (c.perf(4), 'You are the only person at work who understands the printer.') },
  { id: 'm-kid', ages: [22, 60], who: youngKids, run: (c) => (c.bond(6), c.stat('happy', 5), `${c.p.first} drew you with nine fingers and a crown. It is on the fridge.`) },
  { id: 'm-teen', ages: [30, 70], who: teens, run: (c) => (c.bond(-6), `${c.p.first} has asked you to stop saying "vibe".`) },
  { id: 'm-pet', ages: [5, 95], who: (s) => living(s, 'pet'), run: (c) => (c.bond(5), c.stat('happy', 4), `${c.p.first} ate something unspeakable and was very proud.`) },
  { id: 'm-noise', ages: [38, 70], once: true, run: () => 'You made a noise getting off the sofa. It is permanent.' },
  { id: 'm-grey', ages: [38, 55], once: true, run: () => 'You found a grey hair, then its friends.' },
  { id: 'm-birds', ages: [48, 85], once: true, run: (c) => (c.stat('happy', 5), 'You have, without warning, become interested in birds.') },
  { id: 'm-shed', ages: [50, 85], run: (c) => (c.stat('happy', 5), 'Your tomatoes came second at the village show. You know who bribed the judge.') },
  { id: 'm-glasses', ages: [55, 95], run: () => 'You searched the house for your glasses. They were on your head.' },
  { id: 'm-doctor', ages: [60, 95], run: (c) => (c.stat('happy', -2), 'All your friends want to talk about is their hips.') },
  { id: 'm-letter', ages: [65, 100], run: (c) => (c.stat('happy', 7), 'An old letter turned up in a drawer. You read it twice.') },
  { id: 'm-sunrise', ages: [70, 110], run: (c) => (c.stat('happy', 5), 'You wake before the birds now, and have the whole dawn to yourself.') },
  { id: 'm-storm', ages: [4, 100], run: (c) => (c.stat('happy', -2), 'A storm took out the power for three days.') },
  { id: 'm-snow', ages: [4, 90], run: (c) => (c.stat('happy', 3), 'It snowed properly for once, and the whole street came out.') },
];

export const EVENTS: GameEvent[] = [
  // ---- childhood
  { id: 'veg', title: 'The broccoli', ages: [3, 6], once: true, who: parentsOf, text: (c) => `Your ${relation(c.p)} has put broccoli on your plate and is watching you.`, choices: [
    { label: 'Eat it', run: (c) => (c.stat('health', 5), c.bond(4), 'It was fine. You will never admit this.') },
    { label: 'Feed it to the plant', run: (c) => (c.stat('happy', 3), c.stat('smarts', 1), 'The plant has never looked better.') },
    { label: 'Scream until the sun sets', run: (c) => (c.bond(-7), c.stat('happy', 2), 'You win. Everyone is tired.') } ] },
  { id: 'monster', title: 'Under the bed', ages: [3, 7], once: true, text: () => 'Something is definitely under your bed.', choices: [
    { label: 'Look', run: (c) => (c.stat('smarts', 2), c.stat('happy', 3), 'It was a sock. It was also a slightly frightening sock.') },
    { label: 'Call for a parent', when: (c) => parentsOf(c.s).length > 0, run: (c) => (parentsOf(c.s).forEach((p) => c.bond(4, p)), 'The monster was formally asked to leave.') },
    { label: 'Offer it a biscuit', run: (c) => (c.stat('happy', 5), 'The biscuit was gone by morning. You have an arrangement.') } ] },
  { id: 'shy', title: 'New kid', ages: [5, 12], text: () => 'There is a new kid at school eating lunch alone.', choices: [
    { label: 'Sit with them', run: (c) => { const f = addFriend(c); c.stat('happy', 6); return `Their name is ${f.first}. You talk about sharks for an hour and are friends now.`; } },
    { label: 'Wave from a safe distance', run: () => 'They waved back. It was enough for one day.' },
    { label: 'Take their crisps', run: (c) => (c.stat('happy', -3), (c.s.flags.mean = (c.s.flags.mean ?? 0) + 1), 'Cheese and onion. They tasted of shame.') } ] },
  { id: 'vase', title: 'The vase', ages: [5, 11], once: true, who: parentsOf, text: (c) => `You have broken the vase. The one your ${relation(c.p)} calls "the good one".`, choices: [
    { label: 'Own up', run: (c) => (c.bond(6), `${c.p.first} was cross for ten minutes and proud for longer.`) },
    { label: 'Blame your sibling', when: (c) => siblings(c.s).length > 0, run: (c) => (siblings(c.s).forEach((p) => c.bond(-14, p)), 'It worked. You have made an enemy who lives in your house.') },
    { label: 'Glue it badly', run: (c) => (c.r.chance(0.4) ? 'Nobody has noticed. Nobody will. It leans.' : (c.bond(-8), 'It fell apart during dinner with a small, clear sound.')) } ] },
  { id: 'bully', title: 'Trouble at the gate', ages: [8, 15], when: (c) => inSchool(c.s), text: () => 'An older kid demands your lunch money.', choices: [
    { label: 'Stand your ground', run: (c) => (c.r.chance(0.3 + c.s.stats.health / 250) ? (c.stat('happy', 8), 'They blinked first. You are briefly a legend.') : (c.stat('health', -8), c.stat('happy', -4), 'You lost the fight, but they never tried it again.')) },
    { label: 'Tell a teacher', run: (c) => (c.r.chance(0.65) ? (c.stat('happy', 4), 'It was dealt with, quietly and properly.') : (c.stat('happy', -5), 'There was an assembly about it. That made it worse.')) },
    { label: 'Hand it over', run: (c) => (c.stat('happy', -7), 'You went hungry and thought of comebacks until bedtime.') } ] },
  { id: 'play', title: 'The school play', ages: [7, 16], once: true, when: (c) => inSchool(c.s), text: () => 'Auditions for the school play are on Friday.', choices: [
    { label: 'Try for the lead', run: (c) => (c.skill('acting', 12), c.r.chance(0.25 + c.s.stats.looks / 250) ? (c.stat('happy', 9), 'You got it, and forgot only one line, and improvised a better one.') : 'You are Tree Number Two. You are a very committed tree.') },
    { label: 'Write the programme', run: (c) => (c.skill('writing', 12), 'Your biography of the prompt desk was considered excessive.') },
    { label: 'Play in the band', run: (c) => (c.skill('music', 12), 'You came in early, loudly, and with confidence.') } ] },
  { id: 'cheat', title: 'The answer sheet', ages: [12, 17], when: (c) => inSchool(c.s), text: () => 'Someone is passing round the answers to tomorrow\'s exam.', choices: [
    { label: 'Take a copy', run: (c) => { if (c.r.chance(0.6)) { c.s.grades = Math.min(100, c.s.grades + 14); return 'You got ninety-six percent, and learned nothing at all.'; } c.s.grades = Math.max(0, c.s.grades - 25); parentsOf(c.s).forEach((p) => c.bond(-10, p)); return 'They were the answers to a different exam. You were caught at once.'; } },
    { label: 'Study instead', run: (c) => { c.s.grades = Math.min(100, c.s.grades + 7); c.stat('smarts', 4); return 'You did well, and it was yours.'; } },
    { label: 'Report it', run: (c) => (c.stat('happy', -4), c.stat('smarts', 1), 'The exam was cancelled. You ate lunch alone for a while.') } ] },
  { id: 'dance', title: 'The school dance', ages: [14, 17], once: true, when: (c) => inSchool(c.s), text: () => 'The school dance is this weekend. The theme is, inexplicably, "Under the Sea".', choices: [
    { label: 'Go with friends', run: (c) => (c.stat('happy', 9), friends(c.s).forEach((p) => c.bond(7, p)), 'You danced in a circle of coats and it was perfect.') },
    { label: 'Ask your crush', run: (c) => (c.r.chance(0.3 + c.s.stats.looks / 200) ? (c.stat('happy', 12), 'They said yes. You stepped on their feet twice and nobody minded.') : (c.stat('happy', -7), 'They are washing their hair. For the whole weekend.')) },
    { label: 'Stay in and read', run: (c) => (c.stat('smarts', 3), 'You heard it was hot and the squid fell down.') } ] },
  { id: 'party', title: 'A party', ages: [16, 24], text: () => 'Someone hands you a cup. The contents are blue.', choices: [
    { label: 'Pour it in a plant', run: (c) => (c.stat('smarts', 2), 'The plant had a rough night. You did not.') },
    { label: 'Drink it', run: (c) => (c.stat('health', -6), c.r.chance(0.5) ? (c.stat('happy', 6), 'You told everyone you loved them, individually.') : (c.stat('happy', -6), 'You woke in a bath, wearing one roller skate.')) },
    { label: 'Leave early', run: (c) => (c.stat('health', 2), 'You were in bed by ten, and it was glorious.') } ] },
  { id: 'dropout', title: 'Had enough', ages: [16, 17], once: true, when: (c) => inSchool(c.s) && c.s.grades < 45, text: () => 'School is not going well. You could simply stop going.', choices: [
    { label: 'Stick it out', run: (c) => (c.stat('smarts', 3), 'A teacher noticed you trying, and stayed late to help.') },
    { label: 'Drop out', run: (c) => { c.s.droppedOut = true; c.stat('happy', 6); parentsOf(c.s).forEach((p) => c.bond(-15, p)); c.log('You dropped out of school.', 'bad'); return 'You are free. It is Tuesday, eleven in the morning, and everyone else is busy.'; } } ] },
  { id: 'leave-school', title: 'What now?', ages: [18, 18], manual: true, silent: true, text: () => 'School is over. Everyone at the leaving party keeps asking what you are going to do.', choices: [
    { label: 'Apply to university', run: () => 'Brave. Open Work to choose a course and how to pay for it.' },
    { label: 'Find a job', run: () => 'Sensible. Open Work to see who is hiring this year.' },
    { label: 'Take a year to think', run: (c) => (c.stat('happy', 6), 'You buy a rucksack and a journal. One of them will be used.') } ] },
  // ---- adulthood
  { id: 'date', title: 'Someone new', ages: [18, 120], manual: true, silent: true, text: (c) => `You meet ${c.p.first} ${c.p.surname}, ${c.p.age}. ${c.p.income > 60000 ? 'Good job' : c.p.income > 0 ? 'Gets by' : 'Between jobs'}, ${c.p.smarts > 65 ? 'sharp' : c.p.smarts > 40 ? 'easy to talk to' : 'thinks the moon is a planet'}, and ${c.p.looks > 65 ? 'very hard not to look at' : c.p.looks > 40 ? 'has a kind face' : 'dresses like a geography teacher'}.`, choices: [
    { label: 'Ask them out', run: (c) => { if (c.r.chance(Math.min(0.92, 0.45 + (c.s.stats.looks - c.p.looks) / 160 + c.s.stats.happy / 400 + c.s.fame / 300))) { c.s.people.push(c.p); c.stat('happy', 10); c.log(`You started seeing ${c.p.first} ${c.p.surname}.`, 'good'); return `${c.p.first} said yes. The first date lasted seven hours.`; } c.stat('happy', -5); return `${c.p.first} said you seem lovely, in the voice people use for soup.`; } },
    { label: 'Leave it there', run: (c) => `You wish ${pick3(c.p.sex).them} a pleasant evening and go home to your own sofa.` } ] },
  { id: 'proposal', title: 'A question', ages: [21, 90], who: partner, when: (c) => c.p.tie === 'dating' && c.p.bond > 72, text: (c) => `${c.p.first} is on one knee. This is either a proposal or a shoelace.`, choices: [
    { label: 'Say yes', run: (c) => ((c.p.tie = 'engaged'), c.bond(15), c.stat('happy', 14), c.log(`You and ${c.p.first} got engaged.`, 'big'), 'Yes, obviously yes. The shoelace was also undone.') },
    { label: 'Ask for more time', run: (c) => (c.bond(-14), `${c.p.first} said of course, and was very quiet on the drive home.`) },
    { label: 'Say no', run: (c) => endRelationship(c, c.p) } ] },
  { id: 'surprise', title: 'Two lines', ages: [18, 44], who: partner, when: (c) => canConceive(c.s, c.p) && c.r.chance(0.5), text: (c) => `A baby is on the way. You and ${c.p.first} had not planned this.`, choices: [
    { label: 'Welcome it', run: (c) => { const k = haveChild(c, c.p); c.bond(6); return `${k.first} arrives at dawn, furious and perfect.`; } },
    { label: 'Decide the time is not right', run: (c) => (c.stat('happy', -4), 'You talked it through and made the decision together.') } ] },
  { id: 'row', title: 'The dishwasher', ages: [20, 90], who: partner, text: (c) => `${c.p.first} has reloaded the dishwasher after you loaded it. Again.`, choices: [
    { label: 'Let it go', run: (c) => (c.bond(5), 'You breathed in, breathed out, and said nothing. Growth.') },
    { label: 'Have the argument', run: (c) => (c.bond(-13), c.stat('happy', -4), 'It was never about the dishwasher.') },
    { label: 'Admit their way is better', run: (c) => (c.bond(11), `${c.p.first} asked you to repeat it for a recording.`) } ] },
  { id: 'tempt', title: 'Late at the office', ages: [25, 65], who: partner, when: (c) => working(c), text: (c) => `A colleague suggests a drink, just the two of you. ${c.p.first} is waiting at home.`, choices: [
    { label: 'Go home', run: (c) => (c.bond(6), `${c.p.first} had saved you the crispy bit.`) },
    { label: 'Go for the drink', run: (c) => (c.r.chance(0.5) ? (c.bond(-35), c.stat('happy', -8), `It became more than a drink, and ${c.p.first} found out.`) : (c.stat('happy', 2), 'They wanted to sell you a timeshare.')) } ] },
  { id: 'boss', title: 'Credit where due', ages: [20, 65], when: working, text: () => 'Your boss presented your idea to the whole company as their own.', choices: [
    { label: 'Speak up in the meeting', run: (c) => (c.r.chance(0.5) ? (c.perf(16), c.stat('happy', 7), 'You had the drafts. The room went quiet, and then went your way.') : (c.perf(-16), 'You were thanked for your "energy".')) },
    { label: 'Raise it privately', run: (c) => (c.perf(5), 'Your boss apologised, more or less, to a spot beside your head.') },
    { label: 'Swallow it', run: (c) => (c.stat('happy', -7), c.perf(3), 'You smiled. You have thought about it daily since.') } ] },
  { id: 'overtime', title: 'The big push', ages: [20, 65], when: working, text: () => 'Work needs somebody to give up their weekends for three months.', choices: [
    { label: 'Volunteer', run: (c) => (c.perf(18), c.stat('health', -6), c.stat('happy', -5), c.cash(c.s.job!.salary * 0.06), partner(c.s).forEach((p) => c.bond(-6, p)), 'You did it. You no longer know what trees look like.') },
    { label: 'Look at your shoes', run: (c) => (c.perf(-5), 'Someone else sighed first. A close one.') } ] },
  { id: 'rival', title: 'Headhunted', ages: [24, 60], when: (c) => working(c) && c.s.job!.perf > 55 && c.s.job!.salary > 20000, text: () => 'A rival firm offers you the same job for more money.', choices: [
    { label: 'Take it', run: (c) => { c.s.job!.salary = Math.round(c.s.job!.salary * 1.2); c.s.job!.employer = 'a rival firm'; c.perf(-8); c.log('You moved to a rival firm for more money.', 'good'); return `You now earn ${money(c.s.job!.salary)} a year. The biscuits are worse.`; } },
    { label: 'Use it to get a raise', run: (c) => { if (c.r.chance(0.55)) { c.s.job!.salary = Math.round(c.s.job!.salary * 1.13); return `It worked. You now earn ${money(c.s.job!.salary)} a year.`; } c.perf(-12); return 'They wished you luck at the rival firm. You stayed, awkwardly.'; } },
    { label: 'Stay loyal', run: (c) => (c.perf(6), 'Nobody knows you turned it down, so nobody thanked you.') } ] },
  { id: 'loan-friend', title: 'A favour', ages: [20, 80], who: friends, when: (c) => c.s.money > 3000, text: (c) => `${c.p.first} needs to borrow $2,000 and would rather not say why.`, choices: [
    { label: 'Lend it', run: (c) => (c.r.chance(0.55) ? (c.bond(16), `${c.p.first} paid back every cent, with a cake.`) : (c.cash(-2000), c.bond(-22), `You have not seen the money, or ${c.p.first}, since.`)) },
    { label: 'Give it, no strings', run: (c) => (c.cash(-2000), c.bond(25), c.stat('happy', 6), `${c.p.first} cried a little. So did you.`) },
    { label: 'Say no', run: (c) => (c.bond(-10), 'It was reasonable, and it felt terrible.') } ] },
  { id: 'crypto', title: 'A sure thing', ages: [19, 70], when: (c) => c.s.money > 6000, text: () => 'Someone at a barbecue explains a coin named after a duck. It can only go up.', choices: [
    { label: 'Put in $5,000', run: (c) => { if (c.r.chance(0.25)) { const w = c.r.int(3, 9) * 5000; c.cash(w); c.stat('happy', 12); return `Against all sense, the duck flew. You made ${money(w)}.`; } c.cash(-5000); c.stat('happy', -8); return 'The duck has been arrested in the Bahamas.'; } },
    { label: 'Ask for another burger', run: (c) => (c.stat('smarts', 2), 'Best return of the afternoon.') } ] },
  { id: 'wallet', title: 'A wallet', ages: [10, 90], text: () => 'You find a wallet with $340 in it, and a library card.', choices: [
    { label: 'Return it', run: (c) => (c.stat('happy', 8), c.r.chance(0.3) ? (c.cash(100), 'The owner insisted you take a hundred, and hugged you for too long.') : 'The owner, who is 81, writes to you every New Year now.') },
    { label: 'Keep the cash, post the wallet', run: (c) => (c.cash(340), c.stat('happy', -3), 'You told yourself the postage was generous.') },
    { label: 'Leave it there', run: () => 'You thought about it all day.' } ] },
  { id: 'cat', title: 'At the back door', ages: [8, 90], text: () => 'A thin, very sure-of-itself cat has walked into your kitchen.', choices: [
    { label: 'Let it stay', run: (c) => { const p = addPet(c, 'cat'); return `${p.first} has taken the good chair. You live with ${p.first} now.`; } },
    { label: 'Find its owner', run: (c) => (c.stat('happy', 3), 'It had four owners, none of whom knew about the others.') },
    { label: 'Close the door', run: (c) => (c.stat('happy', -3), 'It stared at you through the glass until dark.') } ] },
  { id: 'fire', title: 'Smoke', ages: [16, 75], once: true, text: () => 'There is smoke coming from a neighbour\'s window, and someone is shouting.', choices: [
    { label: 'Go in', run: (c) => (c.stat('health', -c.r.int(8, 30)), (c.s.fame = Math.min(100, c.s.fame + 6)), c.stat('happy', 12), 'You carried them out. Your picture was in the paper, looking startled.') },
    { label: 'Call for help and wait', run: (c) => (c.stat('happy', 3), 'The brigade came in six minutes. You held a stranger\'s hand for all of them.') } ] },
  { id: 'viral', title: 'Suddenly everywhere', ages: [14, 70], once: true, text: () => 'A video of you falling into a fountain has eleven million views.', choices: [
    { label: 'Lean into it', run: (c) => { c.s.fame = Math.min(100, c.s.fame + 16); const n = c.s.age >= 18 ? 6000 : 500; c.cash(n); c.stat('happy', 5); return `You sold ${money(n)} of fountain-themed T-shirts.`; } },
    { label: 'Hide until it passes', run: (c) => (c.stat('happy', -5), 'It passed. Your aunt still sends it to people.') } ] },
  { id: 'marathon', title: 'Mile one', ages: [18, 65], once: true, text: () => 'You signed up for a marathon in January. It is now April.', choices: [
    { label: 'Run it', run: (c) => (c.s.stats.health > 45 || c.r.chance(0.4) ? (c.stat('health', 8), c.stat('happy', 11), c.skill('sport', 10), 'You finished, just behind a man dressed as a rhino.') : (c.stat('health', -10), 'You made it to mile nine and then to a tent.')) },
    { label: 'Cheer from the side', run: (c) => (c.stat('happy', 4), 'You held a very encouraging sign and ate three pretzels.') } ] },
  { id: 'jury', title: 'The bribe', ages: [25, 75], once: true, text: () => 'You are on a jury. A man in a good suit offers you $25,000 to say "not guilty".', choices: [
    { label: 'Report him', run: (c) => (c.stat('happy', 7), 'Two trials for the price of one. The judge shook your hand.') },
    { label: 'Take the money', run: (c) => { c.s.crimes++; if (c.r.chance(0.35)) { sendToPrison(c, 3, 'taking a bribe'); return 'The good suit was wearing a wire.'; } c.cash(25000); c.stat('happy', -6); return 'He walked free, and you got a very quiet new kitchen.'; } } ] },
  { id: 'kid-play', title: 'The recital', ages: [24, 75], who: youngKids, text: (c) => `${c.p.first}'s recorder recital is tonight. So is the deadline you have been dreading.`, choices: [
    { label: 'Go to the recital', run: (c) => (c.bond(15), c.perf(-6), c.stat('happy', 5), `${c.p.first} saw you in the second row and played louder. Much louder.`) },
    { label: 'Work', run: (c) => (c.bond(-15), c.perf(8), `${c.p.first} said it was fine. It was the way ${pick3(c.p.sex).they} said it.`) } ] },
  { id: 'kid-teen', title: 'Two in the morning', ages: [30, 80], who: teens, text: (c) => `${c.p.first} calls at 2 a.m. from a party and needs a lift. You were told it was a study night.`, choices: [
    { label: 'Drive over, no questions', run: (c) => (c.bond(18), 'You drove home in silence, and then stopped for chips.') },
    { label: 'Drive over, many questions', run: (c) => (c.bond(-4), 'The lecture lasted the length of the ring road.') },
    { label: 'Say goodnight', run: (c) => (c.bond(-25), c.stat('happy', -6), `${c.p.first} walked. You lay awake until the door clicked.`) } ] },
  { id: 'parent-old', title: 'The spare room', ages: [35, 75], who: (s) => parentsOf(s).filter((p) => p.age > 72), text: (c) => `Your ${relation(c.p)} can no longer manage alone.`, choices: [
    { label: `Move them in with you`, run: (c) => (c.bond(22), c.stat('happy', -2), c.cash(-3000), `${c.p.first} has rearranged your kitchen, and tells you stories you had never heard.`) },
    { label: 'Pay for good care', when: (c) => c.s.money > 18000, run: (c) => (c.cash(-18000), c.bond(8), `${c.p.first} runs the bridge club there now, ruthlessly.`) },
    { label: 'Leave it to someone else', run: (c) => (c.bond(-28), c.stat('happy', -8), 'You sent flowers.') } ] },
  { id: 'reunion', title: 'Reunion', ages: [28, 60], once: true, when: (c) => free(c.s), text: () => 'Your old school is holding a reunion. There will be name badges.', choices: [
    { label: 'Go', run: (c) => { const f = addFriend(c); c.stat('happy', 6); return `You and ${f.first} hid by the coats and swore to keep in touch. This time you did.`; } },
    { label: 'Invent an illness', run: () => 'You saw the photographs. You made the right call.' } ] },
  { id: 'scam', title: 'Your bank is calling', ages: [58, 100], when: (c) => c.s.money > 4000, text: () => 'A polite young man says your account is in danger and he must move your money to a safe one.', choices: [
    { label: 'Follow his instructions', run: (c) => { const n = Math.round(Math.min(40000, c.s.money * 0.3)); c.cash(-n); c.stat('happy', -12); return `It was not the bank. You lost ${money(n)}.`; } },
    { label: 'Hang up and call the bank', run: (c) => (c.stat('smarts', 1), 'There was no danger, except him.') },
    { label: 'Tell him about your hip', run: (c) => (c.stat('happy', 9), 'After fifty minutes he begged to be released.') } ] },
  { id: 'dare', title: 'One more adventure', ages: [66, 100], once: true, text: () => 'There is a poster at the library for tandem skydiving. There is no upper age limit.', choices: [
    { label: 'Jump', run: (c) => (c.r.chance(0.12) ? (c.stat('health', -45), 'The landing was a matter of opinion. Your hip disagreed.') : (c.stat('happy', 18), 'For five minutes you were the highest thing in the county, and laughing.')) },
    { label: 'Borrow a book instead', run: (c) => (c.stat('smarts', 3), 'It was about a woman who jumped.') } ] },
  { id: 'tattoo', title: 'Permanent ink', ages: [18, 50], once: true, text: () => 'You are standing in a tattoo parlour, and the needle is buzzing.', choices: [
    { label: 'Something tasteful', run: (c) => (c.stat('looks', 5), c.cash(-300), 'A small swallow, just above the wrist.') },
    { label: 'A quote in another language', run: (c) => (c.stat('looks', -4), c.stat('happy', 3), c.cash(-250), 'A waiter has since told you it says "chicken, not spicy".') },
    { label: 'Walk out', run: () => 'You bought a hat instead.' } ] },
  { id: 'speech', title: 'A few words', ages: [22, 85], who: (s) => [...friends(s), ...siblings(s)].filter((p) => p.age >= 21 && p.bond > 40), text: (c) => `${c.p.first} is getting married and wants you to make the speech.`, choices: [
    { label: 'Speak from the heart', run: (c) => (c.bond(16), c.stat('happy', 6), 'Half the room wept. The other half was the band.') },
    { label: 'Tell the camel story', run: (c) => (c.r.chance(0.5) ? (c.bond(10), c.stat('happy', 9), 'The room was on the floor. Even the vicar.') : (c.bond(-18), 'You had been asked, specifically, not to tell the camel story.')) },
    { label: 'Decline', run: (c) => (c.bond(-9), 'A cousin did it. It had slides.') } ] },
];

export function addFriend(c: Ctx): Person {
  const { s, r } = c;
  const f = makeFriend(c, Math.max(s.age < 18 ? 4 : 18, s.age + r.int(-2, 2)));
  s.people.push(f);
  c.log(`You made a new friend, ${f.first} ${f.surname}.`, 'good');
  return f;
}


const makeFriend = (c: Ctx, age: number) => makePerson(c.s, c.r, 'friend', { age, bond: c.r.int(55, 80) });

export function addPet(c: Ctx, species: 'dog' | 'cat'): Person {
  const names = ['Biscuit', 'Mango', 'Admiral', 'Pickle', 'Toast', 'Olive', 'Sergeant', 'Noodle', 'Bean', 'Duchess'];
  const pet = makePerson(c.s, c.r, 'pet', { first: c.r.pick(names), surname: '', species, age: c.r.int(0, 3), bond: 70, income: 0 });
  c.s.people.push(pet);
  c.s.flags.pets = (c.s.flags.pets ?? 0) + 1;
  c.stat('happy', 8);
  c.log(`${pet.first}, ${article(species)}, joined the household.`, 'good');
  return pet;
}
