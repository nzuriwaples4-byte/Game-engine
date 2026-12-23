// Things that happen to you. MOMENTS just go in the journal; EVENTS stop time and ask.
// events.ts and sim.ts import each other, but only use one another inside functions.
import type { Ctx } from './sim';
import { arrest, meetSomeone, article, clamp, money, murder, endRelationship, haveChild, inSchool, living, makePerson, parentsOf, pick3, relation, sendToPrison, canConceive } from './sim';
import { leaveSchool } from './school';
import type { Life, Person } from './types';

interface Base {
  id: string;
  /** Happens in prison, and only there. */
  prison?: boolean;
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
  label: string | ((c: Ctx) => string);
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
  { id: 'veg', title: 'The broccoli', ages: [3, 6], once: true, who: (s) => parentsOf(s), text: (c) => `Your ${relation(c.p)} has put broccoli on your plate and is watching you.`, choices: [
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
  { id: 'vase', title: 'The vase', ages: [5, 11], once: true, who: (s) => parentsOf(s), text: (c) => `You have broken the vase. The one your ${relation(c.p)} calls "the good one".`, choices: [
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
    { label: 'Drop out', run: (c) => { c.s.droppedOut = true; leaveSchool(c); c.stat('happy', 6); parentsOf(c.s).forEach((p) => c.bond(-15, p)); c.log('You dropped out of school.', 'bad'); return 'You are free. It is Tuesday, eleven in the morning, and everyone else is busy.'; } } ] },
  { id: 'leave-school', title: 'What now?', ages: [18, 18], manual: true, silent: true, text: () => 'School is over. Everyone at the leaving party keeps asking what you are going to do.', choices: [
    { label: 'Apply to university', run: () => 'Brave. Open Work to choose a course and how to pay for it.' },
    { label: 'Find a job', run: () => 'Sensible. Open Work to see who is hiring this year.' },
    { label: 'Take a year to think', run: (c) => (c.stat('happy', 6), 'You buy a rucksack and a journal. One of them will be used.') } ] },
  // ---- adulthood
  { id: 'date', title: 'Someone new', ages: [18, 120], manual: true, silent: true, text: (c) => `You meet ${c.p.first} ${c.p.surname}, ${c.p.age}. ${c.p.income > 60000 ? 'Good job' : c.p.income > 0 ? 'Gets by' : 'Between jobs'}, ${c.p.smarts > 65 ? 'sharp' : c.p.smarts > 40 ? 'easy to talk to' : 'thinks the moon is a planet'}, and ${c.p.looks > 65 ? 'very hard not to look at' : c.p.looks > 40 ? 'has a kind face' : 'dresses like a geography teacher'}.`, choices: [
    { label: 'Ask them out', run: (c) => { if (c.r.chance(Math.min(0.92, 0.45 + (c.s.stats.looks - c.p.looks) / 160 + c.s.stats.happy / 400 + c.s.fame / 300))) { c.s.people.push(c.p); c.stat('happy', 10); c.log(`You started seeing ${c.p.first} ${c.p.surname}.`, 'good'); return `${c.p.first} said yes. The first date lasted seven hours.`; } c.stat('happy', -5); return `${c.p.first} said you seem lovely, in the voice people use for soup.`; } },
    { label: 'Leave it there', run: (c) => `You wish ${pick3(c.p.sex).them} a pleasant evening and go home to your own sofa.` } ] },
  { id: 'app', title: 'Who are you looking for?', ages: [18, 120], manual: true, silent: true, text: () => 'Your profile says you like walks, food and laughing. So does everyone\'s.', choices: [
    { label: 'Women', run: (c) => swipe(c, 'f') }, { label: 'Men', run: (c) => swipe(c, 'm') }, { label: 'Everyone', run: (c) => swipe(c, 'any') } ] },
  { id: 'swipe', title: 'Nearby', ages: [18, 120], manual: true, silent: true, text: (c) => `${c.p.first}, ${c.p.age}. "${BIOS[c.p.id % BIOS.length]}"`, choices: [
    { label: 'Like', run: (c) => { if (c.r.chance(0.4 + (c.s.stats.looks - c.p.looks) / 170 + c.s.fame / 250)) { c.s.people.push(c.p); c.stat('happy', 9); c.log(`You matched with ${c.p.first} ${c.p.surname}, and started dating.`, 'good'); return `It's a match. You and ${c.p.first} talk until your phones die.`; } return `No match. ${c.p.first} will never know what you typed and deleted.`; } },
    { label: 'Next', when: (c) => (c.s.did.swipes ?? 0) < 6, run: (c) => swipe(c, 'same') },
    { label: 'Close the app', run: () => 'You put the phone face down, and pick it up again.' } ] },
  { id: 'in-laws', title: 'Meet the parents', ages: [18, 60], who: (s) => partner(s).filter((p) => p.tie === 'dating'), text: (c) => `${c.p.first}'s parents have invited you to dinner. There will be questions.`, choices: [
    { label: 'Charm them', run: (c) => (c.r.chance(0.35 + c.s.stats.looks / 200) ? (c.bond(14), 'They have shown you the baby photos. You are in.') : (c.bond(-7), 'You called the dog by the grandmother\'s name.')) },
    { label: 'Be honest about everything', run: (c) => (c.bond(c.s.job ? 9 : -6), c.s.job ? 'They nodded a lot, and gave you leftovers.' : 'There was a long silence after "between jobs".') },
    { label: 'Invent a headache', run: (c) => (c.bond(-10), `${c.p.first} went alone, and came back with a list of your faults.`) } ] },
  { id: 'ex-text', title: 'Are you up?', ages: [18, 80], who: (s) => (partner(s).length ? living(s, 'ex').filter((p) => p.romance) : []), text: (c) => `Your ex, ${c.p.first}, has texted: "been thinking about you".`, choices: [
    { label: 'Delete it', run: (c) => (c.stat('happy', 3), 'You felt four seconds of regret, and then excellent.') },
    { label: 'Show your partner', run: (c) => (partner(c.s).forEach((p) => c.bond(9, p)), 'You laughed about it together, and wrote a reply you did not send.') },
    { label: 'Text back', run: (c) => { const p = partner(c.s)[0]; c.bond(12); if (c.r.chance(0.5)) { c.bond(-28, p); return `${p.first} saw your face light up, and then saw why.`; } return 'You chatted until two. Nothing happened, which is what you keep telling yourself.'; } } ] },
  { id: 'anniversary', title: 'The date on the calendar', ages: [18, 110], who: partner, text: (c) => `${c.p.first} is being very quiet, and keeps looking at the calendar. It is your anniversary.`, choices: [
    { label: 'Rush out for flowers', run: (c) => (c.cash(-60), c.r.chance(0.7) ? (c.bond(8), 'Petrol station roses. They were received with great kindness.') : (c.bond(-6), 'They said "Get well soon".')) },
    { label: 'Admit you forgot', run: (c) => (c.bond(-3), c.stat('happy', 2), `So had ${c.p.first}. They had been trying to work out what the circle meant.`) } ] },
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
  // ---- basketball
  { id: 'scout', title: 'A man with a clipboard', ages: [14, 17], once: true, when: (c) => c.s.hoops.team === 'school' && c.s.skills.basketball > 40, text: () => 'A college scout is in the stands. The game is tied, and you have the ball.', choices: [
    { label: 'Take the shot', run: (c) => (c.r.chance(c.s.skills.basketball / 110) ? (c.skill('basketball', 10), c.stat('happy', 10), 'Nothing but net. The clipboard closed, and he smiled.') : (c.stat('happy', -5), 'Off the rim. He wrote something down anyway.')) },
    { label: 'Pass to the open player', run: (c) => (c.skill('basketball', 6), c.stat('smarts', 1), 'They scored. The scout underlined "unselfish", twice.') } ] },
  { id: 'shoes', title: 'Your name on a shoe', ages: [18, 40], once: true, when: (c) => c.s.job?.career === 'basketball' && c.s.job.rank >= 1, text: () => 'A shoe company wants to name a trainer after you. It is lime green.', choices: [
    { label: 'Sign the deal', run: (c) => { const n = 150000 * (c.s.job!.rank + 1); c.cash(n); c.s.fame = clamp(c.s.fame + 8); return `You were paid ${money(n)}. You can hear the shoes from space.`; } },
    { label: 'Hold out for a better colour', run: (c) => (c.stat('happy', 3), 'They went with a golfer. You kept your dignity.') } ] },
  { id: 'fix', title: 'Miss a few', ages: [18, 40], when: (c) => c.s.job?.career === 'basketball', text: () => 'A man in a parked car offers you $200,000 to play badly on Friday.', choices: [
    { label: 'Report it to the league', run: (c) => (c.perf(8), c.stat('happy', 4), 'They made an arrest, and you made eleven free throws.') },
    { label: 'Take the money', run: (c) => { c.s.crimes++; c.cash(200000); c.perf(-15); return c.r.chance(0.4) ? `You missed too beautifully. ${arrest(c, 'match fixing', 3)}` : 'You missed nine in a row. Your own mother texted to ask if you were ill.'; } } ] },
  // ---- crime
  { id: 'murder', title: 'A dark thought', ages: [18, 130], manual: true, silent: true, text: (c) => `You are really thinking about it. ${c.p.first} suspects nothing. How would it happen?`, choices: [
    { label: 'A push at the scenic viewpoint', run: (c) => murder(c, 0.6 + c.s.stats.health / 500, 34, `It was a lovely view. You drive home alone, with the radio off.`) },
    { label: 'Something in the pudding', run: (c) => murder(c, 0.5 + c.s.stats.smarts / 300, 28, `${c.p.first} asked for seconds. You did the washing-up very, very thoroughly.`) },
    { label: 'Hire a professional, $25,000', when: (c) => c.s.money >= 25000, run: (c) => { c.cash(-25000); if (c.r.chance(0.15)) { c.s.crimes++; return `The professional was a police officer. ${arrest(c, 'conspiracy to murder', 14)}`; } return murder(c, 0.9, 16, 'You were at a dinner with forty witnesses when the phone rang.'); } },
    { label: 'Think better of it', run: (c) => (c.stat('happy', 2), `You go for a walk instead. ${c.p.first} texts you a picture of a duck.`) } ] },
  { id: 'detective', title: 'A few more questions', ages: [18, 130], manual: true, text: () => 'Detective Marlow is at your door, in a wet raincoat, with just one more question.', choices: [
    { label: 'Talk your way out', run: (c) => { if (c.r.chance(0.3 + c.s.stats.smarts / 200)) { c.s.heat = clamp(c.s.heat - 25); return 'Your story held. Marlow thanked you for the tea, and looked at the pudding bowl for a long time.'; } return `You mentioned a detail nobody had told you. ${arrest(c, 'murder', c.r.int(22, 35))}`; } },
    { label: 'Call a lawyer, $8,000', when: (c) => c.s.money >= 8000, run: (c) => { c.cash(-8000); if (c.r.chance(0.8)) { c.s.heat = clamp(c.s.heat - 12); return 'Your lawyer said "no comment" forty-one times, beautifully.'; } return `They had a warrant. ${arrest(c, 'murder', c.r.int(22, 35))}`; } },
    { label: 'Blame the neighbour', run: (c) => { c.stat('happy', -8); if (c.r.chance(0.5)) { c.s.heat = clamp(c.s.heat - 40); return 'They have taken him in for questioning. He used to water your plants.'; } return `The neighbour has a doorbell camera. ${arrest(c, 'murder', c.r.int(24, 38))}`; } },
    { label: 'Confess', run: (c) => (c.stat('happy', 6), `You say it out loud, and it is quiet for a moment. ${arrest(c, 'murder', 18)}`) } ] },
  { id: 'trial', title: 'All rise', ages: [18, 130], manual: true, silent: true, text: (c) => `You are on trial for ${c.s.charge!.name}, and face up to ${c.s.charge!.years} years.`, choices: [
    { label: 'Use the public defender', run: (c) => verdict(c, 0.72) },
    { label: 'Hire the best lawyer in town, $30,000', when: (c) => c.s.money >= 30000, run: (c) => (c.cash(-30000), verdict(c, 0.4)) },
    { label: 'Defend yourself', run: (c) => verdict(c, 0.95 - c.s.stats.smarts / 260) },
    { label: 'Bribe a juror, $15,000', when: (c) => c.s.money >= 15000, run: (c) => { c.cash(-15000); if (c.r.chance(0.35)) { c.s.charge!.years += 4; return `The juror told the judge. ${verdict(c, 1)}`; } return verdict(c, 0.1); } },
    { label: 'Plead guilty', run: (c) => { c.s.charge!.years = Math.max(1, Math.round(c.s.charge!.years * 0.6)); return verdict(c, 1); } } ] },
  { id: 'rat', title: 'A deal', ages: [18, 90], when: (c) => !!c.s.crew, text: () => 'Two agents buy you a coffee. They would like you to wear a very small microphone.', choices: [
    { label: 'Say nothing, finish the coffee', run: (c) => ((c.s.crew!.respect += 20), 'Word got back that you kept quiet. The coffee was excellent.') },
    { label: 'Wear the wire', run: (c) => { if (c.r.chance(0.7)) { c.s.crew = null; c.s.crimes = 0; c.cash(20000); c.log('You testified against the family, and were given a new start.', 'big'); return 'Eleven convictions, one new postcode, and a clean record.'; } c.s.crew = null; c.stat('health', -35); return 'They found the microphone. You left the family through a window.'; } } ] },
  { id: 'rival-family', title: 'The other family', ages: [18, 90], when: (c) => !!c.s.crew, text: () => 'A rival family has opened a bakery on your street. It does not sell bread.', choices: [
    { label: 'Sit down and talk', run: (c) => (c.r.chance(0.35 + c.s.stats.smarts / 200) ? ((c.s.crew!.respect += 30), 'You split the street down the middle, and everyone kissed everyone.') : (c.stat('health', -12), 'The talks broke down, along with a table.')) },
    { label: 'Start a war', run: (c) => (c.r.chance(0.5) ? ((c.s.crew!.respect += 60), c.cash(30000), c.stat('health', -8), 'It was over in a week. The bakery now sells bread.') : (c.stat('health', -30), 'You lost good people, and a kidney.')) },
    { label: 'Pay them off, $10,000', when: (c) => c.s.money >= 10000, run: (c) => (c.cash(-10000), 'They took the money, and sent a cake. Nobody ate it.') } ] },
  // ---- prison
  { id: 'yard', title: 'The yard', ages: [18, 100], prison: true, text: () => 'A man called Tiny, who is not, has decided that your bench is his bench.', choices: [
    { label: 'Give him the bench', run: (c) => (c.stat('happy', -5), 'You have a new spot, by the bins.') },
    { label: 'Fight him', run: (c) => (c.r.chance(c.s.stats.health / 160) ? (c.stat('happy', 9), 'You won. Tiny now saves you the bench.') : (c.stat('health', -16), 'You were unconscious for the interesting part.')) },
    { label: 'Challenge him to one-on-one', run: (c) => (c.skill('basketball', 4), c.r.chance(0.3 + c.s.skills.basketball / 150) ? (c.stat('happy', 12), 'First to eleven. You won by one, and he wept, and you are friends.') : (c.stat('happy', 2), 'He dunked on you. It was an honour, honestly.')) } ] },
  { id: 'cellmate', title: 'Your cellmate', ages: [18, 100], prison: true, text: () => 'Your new cellmate forges paintings, snores, and has a plan involving a spoon.', choices: [
    { label: 'Hear the plan', run: (c) => { if (c.r.chance(0.12)) { c.s.prison = 0; c.s.crimes++; c.stat('happy', 25); c.log('You escaped from prison with a spoon.', 'big'); return 'It should not have worked. You are standing in a field, holding a spoon.'; } return 'It was a very bad plan. You stayed for the drawings.'; } },
    { label: 'Learn to paint', run: (c) => (c.stat('smarts', 4), c.stat('happy', 6), 'Your first forgery is of his forgery. He is so proud.') },
    { label: 'Report the spoon', run: (c) => { if (c.s.prison > 1) c.s.prison--; c.stat('happy', -4); return 'You got time off, and nobody will sit with you at lunch.'; } } ] },
  { id: 'letter-inside', title: 'Post', ages: [18, 110], prison: true, who: (s) => living(s).filter((p) => p.kind !== 'pet'), text: (c) => `A letter arrives from ${c.p.first}. You hold it for a while before opening it.`, choices: [
    { label: 'Write back', run: (c) => (c.bond(14), c.stat('happy', 9), `Eight pages, both sides. ${c.p.first} wrote back within the week.`) },
    { label: 'Leave it unopened', run: (c) => (c.bond(-12), c.stat('happy', -6), 'It stays under your pillow.') } ] },
  { id: 'speech', title: 'A few words', ages: [22, 85], who: (s) => [...friends(s), ...siblings(s)].filter((p) => p.age >= 21 && p.bond > 40), text: (c) => `${c.p.first} is getting married and wants you to make the speech.`, choices: [
    { label: 'Speak from the heart', run: (c) => (c.bond(16), c.stat('happy', 6), 'Half the room wept. The other half was the band.') },
    { label: 'Tell the camel story', run: (c) => (c.r.chance(0.5) ? (c.bond(10), c.stat('happy', 9), 'The room was on the floor. Even the vicar.') : (c.bond(-18), 'You had been asked, specifically, not to tell the camel story.')) },
    { label: 'Decline', run: (c) => (c.bond(-9), 'A cousin did it. It had slides.') } ] },
];

const BIOS = ['Looking for someone to split a starter with.', 'My mum wrote this. She says I am lovely.', 'Six foot, since apparently that matters. In heels.', 'Swipe right if you can fix a boiler.', 'I have a boat. It is a very small boat.', 'Fluent in sarcasm and Portuguese.', 'Must like my cat. The cat will not like you.', 'Here for a good time and a sensible bedtime.', 'I peaked in the school play.'];

function swipe(c: Ctx, seek: 'f' | 'm' | 'any' | 'same'): string {
  const { flags, did } = c.s;
  if (seek !== 'same') flags.seek = seek === 'f' ? 1 : seek === 'm' ? 2 : 0;
  did.swipes = (did.swipes ?? 0) + 1;
  meetSomeone(c, flags.seek === 1 ? 'f' : flags.seek === 2 ? 'm' : 'any');
  c.s.pending[0].id = 'swipe';
  return '';
}

/** Ends a trial. `odds` is the chance of being found guilty. */
function verdict(c: Ctx, odds: number): string {
  const { s, r } = c;
  const { name, years } = s.charge!;
  s.charge = null;
  if (r.chance(odds)) {
    if (name === 'murder') {
      s.flags.murderer = 1;
      s.flags.unsolved = 0;
      s.heat = 0;
    }
    sendToPrison(c, years, name);
    return `Guilty. The judge gives you ${years} ${years === 1 ? 'year' : 'years'}, and does not look up.`;
  }
  s.heat = clamp(s.heat - 40);
  if (name === 'murder') s.flags.unsolved = 0;
  c.stat('happy', 16);
  c.log(`You were found not guilty of ${name}.`, 'big');
  return 'Not guilty. Someone in the gallery gasps, and it might have been you.';
}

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
