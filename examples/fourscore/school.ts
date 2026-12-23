// School and university: marks by subject, clubs, classmates, teachers, conduct, exams.
import type { Action } from './actions';
import type { GameEvent } from './events';
import { addAcquaintance, clamp, dropAcquaintances, inSchool, living, parentsOf, type Ctx } from './sim';
import type { Life, SkillName } from './types';

export const SUBJECTS = ['Maths', 'Science', 'English', 'History', 'Art', 'Sport'] as const;
export const EFFORT: [string, string][] = [['Coast', 'Happier and more popular, but marks slip'], ['Keep up', 'Steady marks'], ['Work hard', 'Better marks, less fun']];

export interface Club { id: string; name: string; hint: string; skill?: SkillName; run?: (c: Ctx) => void; lead: string }
export const CLUBS: Club[] = [
  { id: 'drama', name: 'Drama', hint: 'Acting', skill: 'acting', lead: 'director of the school play' },
  { id: 'band', name: 'Orchestra', hint: 'Music', skill: 'music', lead: 'first chair in the orchestra' },
  { id: 'paper', name: 'Newspaper', hint: 'Writing', skill: 'writing', lead: 'editor of the paper' },
  { id: 'football', name: 'Football', hint: 'Sport and health', skill: 'sport', run: (c) => c.stat('health', 2), lead: 'football captain' },
  { id: 'debate', name: 'Debating', hint: 'Smarts', run: (c) => c.stat('smarts', 3), lead: 'captain of the debating team' },
  { id: 'chess', name: 'Chess', hint: 'Smarts', run: (c) => c.stat('smarts', 3), lead: 'chess club president' },
  { id: 'help', name: 'Volunteering', hint: 'Happiness and conduct', run: (c) => { c.stat('happy', 4); conduct(c, 6); }, lead: 'head of the volunteers' },
];

export const learning = (s: Life) => !s.prison && (inSchool(s) || !!s.study);
const pop = (c: Ctx, by: number) => { if (c.s.school) c.s.school.pop = clamp(c.s.school.pop + by); };
const conduct = (c: Ctx, by: number) => { if (c.s.school) c.s.school.conduct = clamp(c.s.school.conduct + by); };
const marks = (c: Ctx, by: number) => { c.s.grades = clamp(c.s.grades + by); };
const mates = (s: Life) => living(s, 'classmate');
const teacher = (s: Life) => living(s, 'teacher');

export const mark = (s: Life, subject: number) => clamp(Math.round(s.grades + (s.school?.offsets[subject] ?? 0)));
export const letter = (n: number) => (n >= 90 ? 'A+' : n >= 78 ? 'A' : n >= 65 ? 'B' : n >= 50 ? 'C' : n >= 35 ? 'D' : 'F');
export const crowd = (n: number) => (n >= 80 ? 'Everyone knows your name' : n >= 60 ? 'Popular' : n >= 35 ? 'You have your people' : n >= 15 ? 'Mostly invisible' : 'You eat lunch in the library');
export const honours = (n: number) => (n >= 78 ? 'first-class honours' : n >= 60 ? 'good honours' : n >= 42 ? 'a pass' : 'the narrowest pass they had ever seen');

/** A new place: new classmates and teachers. The closest old classmates stay friends. */
export function startSchool(c: Ctx, name: string, stage: 'primary' | 'secondary' | 'university'): void {
  const { s, r } = c;
  const old = s.school;
  dropAcquaintances(c, 'classmate', 'teacher');
  s.school = {
    name, stage, pop: clamp(old ? old.pop * 0.5 + 25 : 30 + s.stats.looks / 6 + s.stats.happy / 6), conduct: old ? clamp(old.conduct * 0.5 + 40) : 75,
    effort: old?.effort ?? 1, focus: old?.focus ?? -1, offsets: old?.offsets ?? SUBJECTS.map(() => r.int(-12, 12)), clubs: [],
  };
  const adult = stage === 'university';
  for (let i = 0; i < 5; i++) addAcquaintance(c, 'classmate', { age: adult ? Math.max(18, s.age + r.int(-1, 2)) : s.age, bond: r.int(20, 55), income: 0 });
  for (let i = 0; i < 2; i++) addAcquaintance(c, 'teacher', { age: r.int(28, 62), bond: r.int(35, 60), smarts: r.int(65, 98) });
}

export function schoolName(c: Ctx, stage: 'primary' | 'secondary'): string {
  return `${c.r.pick(['Elm Road', 'Northgate', 'St. Brigid\'s', 'Riverside', 'Hilltop', 'Oak Lane', 'Harbour View'])} ${stage === 'primary' ? 'Primary' : c.r.pick(['High', 'Academy', 'School'])}`;
}
export const uniName = (s: Life, seed: number) => [`University of ${s.city}`, `${s.city} Institute of Technology`, `Old College, ${s.city}`][seed % 3];

/** Every way out of school or university ends here. */
export function leaveSchool(c: Ctx): void {
  c.s.study = null;
  c.s.school = null;
  dropAcquaintances(c, 'classmate', 'teacher');
}

/** One year of lessons. Called for every year at school or university. */
export function schoolYear(c: Ctx): void {
  const { s, r } = c;
  if (!learning(s)) {
    if (s.school) leaveSchool(c);
    return;
  }
  if (!s.school) startSchool(c, s.study ? uniName(s, s.age) : schoolName(c, s.age < 11 ? 'primary' : 'secondary'), s.study ? 'university' : s.age < 11 ? 'primary' : 'secondary');
  const sc = s.school!;
  s.grades = clamp(s.grades * 0.6 + s.stats.smarts * 0.4 + [-9, 0, 9][sc.effort] + r.int(-6, 6));
  c.stat('happy', [3, 0, -3][sc.effort]);
  if (sc.effort === 2) c.stat('smarts', 1);
  pop(c, [4, 0, -3][sc.effort] + (s.stats.looks - 50) / 25 + r.int(-4, 4));
  conduct(c, sc.effort === 0 ? -3 : 3);
  sc.offsets = sc.offsets.map((o, i) => Math.round(clamp(i === sc.focus ? o + 8 : o * 0.93 + r.int(-2, 2), -30, 30)));
  if (sc.focus === 2) c.skill('writing', 3);
  if (sc.focus === 5) c.skill('sport', 4);
  for (const club of sc.clubs) {
    const def = CLUBS.find((x) => x.id === club.id)!;
    club.years++;
    if (def.skill) c.skill(def.skill, 5);
    def.run?.(c);
    pop(c, 2);
    if (club.years === 3) {
      club.lead = true;
      pop(c, 10);
      c.stat('happy', 6);
      c.log(`You were made ${def.lead}.`, 'good');
    }
  }
  if (sc.stage !== 'university' && sc.conduct < 12) {
    c.log(`You were expelled from ${sc.name}.`, 'bad');
    c.stat('happy', -10);
    parentsOf(s).forEach((p) => c.bond(-15, p));
    marks(c, -8);
    startSchool(c, schoolName(c, sc.stage), sc.stage);
  }
  if (!s.study && [14, 16, 17].includes(s.age)) s.pending.push({ id: 'exam', n: r.int(0, EXAM.length - 1), score: 0, step: 0 });
  if (s.study && s.study.left === 2) s.pending.push({ id: 'thesis' });
}

/** Three real questions; the answers move your marks. */
const EXAM: [string, string, string, string][] = [
  ['What is 15% of 80?', '12', '15', '8'], ['Which planet is closest to the sun?', 'Mercury', 'Venus', 'Mars'], ['Who wrote Romeo and Juliet?', 'William Shakespeare', 'Charles Dickens', 'Jane Austen'],
  ['What is the chemical symbol for gold?', 'Au', 'Go', 'Gd'], ['How many sides does a heptagon have?', '7', '6', '8'], ['What do plants take in from the air to make food?', 'Carbon dioxide', 'Oxygen', 'Nitrogen'],
  ['Which ocean is the largest?', 'The Pacific', 'The Atlantic', 'The Indian'], ['What is the square root of 144?', '12', '14', '11'], ['In which century was the French Revolution?', 'The 18th', 'The 17th', 'The 19th'],
  ['Which of these is an adverb?', 'Quickly', 'Quick', 'Quickness'], ['What force pulls things to the ground?', 'Gravity', 'Friction', 'Magnetism'], ['Who painted the Mona Lisa?', 'Leonardo da Vinci', 'Pablo Picasso', 'Vincent van Gogh'],
  ['If 3x + 2 = 17, what is x?', '5', '6', '3'], ['What is the hardest natural substance?', 'Diamond', 'Iron', 'Granite'], ['Which organ pumps blood?', 'The heart', 'The liver', 'The lungs'],
  ['What is the capital of Australia?', 'Canberra', 'Sydney', 'Melbourne'], ['How many degrees are in a triangle?', '180', '360', '90'], ['What is H₂O?', 'Water', 'Hydrogen', 'Salt'],
];
/** Which button holds the right answer, so it is not always the first. */
const slot = (n: number) => (n * 7 + 1) % 3;
const answer = (i: number) => ({
  label: (c: Ctx) => EXAM[c.q!.n!][1 + ((i - slot(c.q!.n!) + 3) % 3)],
  run: (c: Ctx) => {
    const q = c.q!;
    const right = i === slot(q.n!);
    const score = (q.score ?? 0) + (right ? 1 : 0);
    const step = (q.step ?? 0) + 1;
    const said = right ? 'Correct.' : `No: it was ${EXAM[q.n!][1]}.`;
    if (step < 3) {
      c.s.pending.unshift({ id: 'exam', n: (q.n! + 5) % EXAM.length, score, step });
      return said;
    }
    marks(c, [-10, -2, 6, 13][score]);
    c.stat('happy', [-6, -1, 4, 8][score]);
    if (score === 3) c.stat('smarts', 3);
    const grade = letter(c.s.grades);
    c.log(`You got ${score} of 3 in your exams, and ${/^[AF]/.test(grade) ? 'an' : 'a'} ${grade} overall.`, score >= 2 ? 'good' : 'bad');
    return `${said} ${score} out of 3. ${['Your teacher sighs through the nose.', 'It could have gone better, and it could have gone worse.', 'Not bad at all.', 'Full marks. Somebody will frame this.'][score]}`;
  },
});

const atSchool = (c: Ctx) => inSchool(c.s) && !!c.s.school;
const atUni = (c: Ctx) => !!c.s.study && !!c.s.school;

export const SCHOOL_EVENTS: GameEvent[] = [
  { id: 'exam', title: 'Exam day', ages: [5, 120], manual: true, silent: true, text: (c) => `Question ${(c.q!.step ?? 0) + 1} of 3. ${EXAM[c.q!.n!][0]}`, choices: [answer(0), answer(1), answer(2)] },
  { id: 'new-school', title: 'Which school?', ages: [11, 11], manual: true, silent: true, text: () => 'Primary school is over. Your parents have spread the brochures across the table and, for once, are asking you.', choices: [
    { label: 'The school down the road', run: (c) => { startSchool(c, schoolName(c, 'secondary'), 'secondary'); c.s.school!.pop = clamp(c.s.school!.pop + 12); return `${c.s.school!.name} it is. Half the street goes there.`; } },
    { label: 'The private school', when: (c) => c.s.familyWealth >= 60000, run: (c) => { c.s.familyWealth -= 30000; startSchool(c, 'Ravenscourt College', 'secondary'); marks(c, 10); pop(c, -8); return 'There is a crest, a Latin motto, and a hat. Your marks go up, and so does your blood pressure.'; } },
    { label: 'The arts school', when: (c) => c.s.skills.music + c.s.skills.acting + c.s.skills.writing > 25, run: (c) => { startSchool(c, 'The Lantern School of Arts', 'secondary'); c.skill('music', 10); c.skill('acting', 10); c.s.school!.offsets[4] = 20; return 'Someone is always singing in the corridor. Now it is sometimes you.'; } },
    { label: 'The sports academy', when: (c) => c.s.skills.sport + c.s.skills.basketball > 25, run: (c) => { startSchool(c, 'Victory Sports Academy', 'secondary'); c.skill('sport', 10); c.skill('basketball', 10); c.s.school!.offsets[5] = 20; return 'Lessons start after the second training session.'; } } ] },
  { id: 'project', title: 'Group project', ages: [9, 40], who: mates, when: (c) => !!c.s.school, text: (c) => `You are paired with ${c.p.first} ${c.p.surname} for a project, and ${c.p.first} has done nothing at all.`, choices: [
    { label: 'Do it all yourself', run: (c) => (marks(c, 7), c.bond(6), c.stat('happy', -4), 'You got top marks. So, somehow, did your partner.') },
    { label: 'Split it properly', run: (c) => (c.r.chance(0.6) ? (marks(c, 5), c.bond(14), `${c.p.first} turned out to be brilliant at diagrams.`) : (marks(c, -4), `${c.p.first} handed in a drawing of a horse.`)) },
    { label: 'Tell the teacher', run: (c) => (c.bond(-25), pop(c, -6), marks(c, 4), 'You got your own mark, and a new nickname.') } ] },
  { id: 'rumour', title: 'A rumour', ages: [11, 17], when: atSchool, text: () => 'There is a rumour going round about you. It involves a trombone.', choices: [
    { label: 'Laugh it off', run: (c) => (c.r.chance(0.65) ? (pop(c, 9), 'It became a legend, and so did you.') : (pop(c, -7), c.stat('happy', -4), 'Your laugh was a bit too long.')) },
    { label: 'Find out who started it', run: (c) => { const m = mates(c.s)[0]; if (m) c.bond(-18, m); conduct(c, -5); return m ? `It was ${m.first}. You had words, some of them new.` : 'Nobody would say.'; } },
    { label: 'Start a better one', run: (c) => (pop(c, 6), conduct(c, -8), 'By Friday nobody remembered the trombone. The head teacher\'s wig, however.') } ] },
  { id: 'caught-late', title: 'The head teacher', ages: [10, 17], when: (c) => atSchool(c) && c.s.school!.conduct < 50, text: () => 'You have been sent to the head teacher\'s office. The clock in there is very loud.', choices: [
    { label: 'Apologise', run: (c) => (conduct(c, 15), 'A week of detention, and a handshake.') },
    { label: 'Blame someone else', run: (c) => { const m = c.r.shuffle(mates(c.s))[0]; if (c.r.chance(0.5)) { conduct(c, 6); if (m) c.bond(-30, m); return `${m?.first ?? 'Somebody'} got your detention, and knows it.`; } conduct(c, -14); return 'There was a camera.'; } },
    { label: 'Argue your case', run: (c) => (c.r.chance(c.s.stats.smarts / 130) ? (conduct(c, 20), pop(c, 10), 'You were so convincing that the rule was changed.') : (conduct(c, -12), 'You used the word "technically". It did not help.')) } ] },
  { id: 'election', title: 'Vote for me', ages: [15, 17], once: true, when: atSchool, text: () => 'The school is electing its student president, and someone has put your name down.', choices: [
    { label: 'Promise longer lunches', run: (c) => campaign(c, 0.1) },
    { label: 'Give an honest speech', run: (c) => campaign(c, (c.s.stats.smarts - 50) / 150) },
    { label: 'Take your name off', run: () => 'You voted for the one with the best poster.' } ] },
  { id: 'fair', title: 'The science fair', ages: [9, 16], once: true, when: atSchool, text: () => 'The science fair is tomorrow, and you have a shoebox, a lemon and some wire.', choices: [
    { label: 'Build a lemon battery', run: (c) => (c.stat('smarts', 4), marks(c, 5), 'It powered a very small light, and you, for weeks.') },
    { label: 'Build a volcano', run: (c) => (c.r.chance(0.5) ? (pop(c, 12), 'The ceiling will never be the same. You won.') : (conduct(c, -10), pop(c, 6), 'They had to open the windows, and then the doors.')) },
    { label: 'Hand in the lemon', run: (c) => (marks(c, -5), c.stat('happy', 3), 'You called it "Potential Energy". The art teacher loved it.') } ] },
  { id: 'fav-teacher', title: 'After class', ages: [12, 17], who: teacher, when: (c) => atSchool(c) && c.p.bond > 45, text: (c) => `Your teacher, ${c.p.first} ${c.p.surname}, thinks you could do something special, and offers extra lessons.`, choices: [
    { label: 'Say yes', run: (c) => (marks(c, 9), c.bond(15), c.stat('smarts', 4), 'You stayed behind on Thursdays, and one day it all made sense.') },
    { label: 'Say you are busy', run: (c) => (c.bond(-10), pop(c, 3), 'You were not busy. You both knew it.') } ] },
  { id: 'trip', title: 'The school trip', ages: [8, 17], when: atSchool, who: mates, text: (c) => `On the school trip, ${c.p.first} wants to leave the group and explore.`, choices: [
    { label: 'Go with them', run: (c) => (c.bond(20), pop(c, 6), conduct(c, -9), c.stat('happy', 7), 'You found a sweet shop, a cathedral, and eventually the coach.') },
    { label: 'Stay with the group', run: (c) => (conduct(c, 5), c.stat('smarts', 2), 'You learned a great deal about canals.') } ] },
  { id: 'halls', title: 'Moving in', ages: [18, 80], manual: true, silent: true, text: (c) => `Term starts at ${c.s.school?.name ?? 'university'} on Monday. Where will you live?`, choices: [
    { label: 'In halls, with everyone', run: (c) => (pop(c, 18), c.stat('happy', 8), marks(c, -3), mates(c.s).forEach((p) => c.bond(10, p)), 'The fire alarm goes at 3 a.m. on the first night. You meet everyone at once, in pyjamas.') },
    { label: 'In a quiet flat ($2,000)', when: (c) => c.s.money >= 2000, run: (c) => (c.cash(-2000), marks(c, 7), pop(c, -6), 'It has a desk, a window and one good chair.') },
    { label: 'At home', when: (c) => parentsOf(c.s).length > 0, run: (c) => (parentsOf(c.s).forEach((p) => c.bond(8, p)), pop(c, -10), marks(c, 3), 'The food is better and the parties are worse.') } ] },
  { id: 'lecture', title: 'The nine o\'clock lecture', ages: [18, 60], when: atUni, text: () => 'It is raining, the lecture is at nine, and the slides are online.', choices: [
    { label: 'Go anyway', run: (c) => (marks(c, 6), teacher(c.s).forEach((p) => c.bond(6, p)), 'There were four of you. The lecturer learned your names.') },
    { label: 'Stay in bed', run: (c) => (marks(c, -4), c.stat('happy', 4), 'The slides said "see demonstration".') } ] },
  { id: 'housemate', title: 'Whose turn is it?', ages: [18, 40], who: mates, when: atUni, text: (c) => `${c.p.first} has left the same pan in the sink for nineteen days. Something is living in it.`, choices: [
    { label: 'Wash it', run: (c) => (c.bond(8), c.stat('happy', -2), 'You were thanked with a second pan.') },
    { label: 'Leave a note', run: (c) => (c.bond(-8), 'They replied, on your note, correcting your grammar.') },
    { label: 'Name it, and keep it', run: (c) => (c.bond(16), pop(c, 5), c.stat('happy', 5), 'His name is Barnaby. He graduates with you.') } ] },
  { id: 'thesis', title: 'The dissertation', ages: [18, 90], manual: true, silent: true, text: (c) => `Your final year. Ten thousand words on ${c.s.study?.course.toLowerCase() ?? 'something'}, due in spring.`, choices: [
    { label: 'Start early', run: (c) => (marks(c, 12), c.stat('happy', -4), c.stat('smarts', 3), 'You finished with a week to spare, and spent it changing commas.') },
    { label: 'Write it in one weekend', run: (c) => (c.r.chance(c.s.stats.smarts / 140) ? (marks(c, 9), 'It was, the examiner wrote, "alarmingly good".') : (marks(c, -10), c.stat('health', -4), 'The conclusion trails off mid-')) },
    { label: 'Pay someone to write it ($1,500)', when: (c) => c.s.money >= 1500, run: (c) => { c.cash(-1500); if (c.r.chance(0.35)) { marks(c, -25); c.stat('happy', -12); c.log('You were caught with a bought dissertation.', 'bad'); return 'The software found it in eleven seconds. You had to resit the year\'s work over the summer.'; } marks(c, 10); return 'You got a good mark for something you have not read.'; } } ] },
];

function campaign(c: Ctx, edge: number): string {
  if (c.r.chance(clamp(c.s.school!.pop / 110 + edge, 0.05, 0.95))) {
    pop(c, 18);
    c.stat('happy', 10);
    c.s.flags.president = 1;
    c.log('You were elected student president.', 'good');
    return 'You won. Your first act is a committee.';
  }
  c.stat('happy', -6);
  return 'You came second. There were two of you.';
}

export const SCHOOL_ACTIONS: Action[] = [
  { id: 'study', group: 'School', label: 'Study harder', hint: 'Marks and smarts', when: learning, run: (c) => (marks(c, 9), c.stat('smarts', 3), c.stat('happy', -2), 'You made flashcards, and then flashcards about the flashcards.') },
  { id: 'extra-help', group: 'School', label: 'Ask a teacher for help', hint: 'Marks, and they like you more', when: (s) => learning(s) && teacher(s).length > 0, run: (c) => { const t = c.r.pick(teacher(c.s)); c.bond(9, t); marks(c, 5); return `${t.first} ${t.surname} explained it a third way, and the third way worked.`; } },
  { id: 'skip', group: 'School', label: 'Skip class', hint: 'Fun and popular, bad for marks', ages: [10, 60], limit: 3, when: learning, run: (c) => { marks(c, -5); c.stat('happy', 5); pop(c, 5); if (c.r.chance(0.35)) { conduct(c, -16); parentsOf(c.s).forEach((p) => c.s.age < 18 && c.bond(-6, p)); return 'You were spotted in the park by the one teacher who jogs.'; } conduct(c, -4); return 'You sat on a wall all afternoon, and it was perfect.'; } },
  { id: 'mingle', group: 'School', label: 'Work on being popular', hint: 'Depends on looks and mood', ages: [8, 40], when: learning, run: (c) => { if (c.r.chance(0.35 + (c.s.stats.looks + c.s.stats.happy) / 330)) { pop(c, 12); mates(c.s).forEach((p) => c.bond(4, p)); return 'You told a story at lunch, and people moved tables to hear it.'; } pop(c, -5); return 'You did a voice. You will not do the voice again.'; } },
  { id: 'prank', group: 'School', label: 'Pull a prank', hint: 'Popularity, against conduct', ages: [8, 25], when: learning, run: (c) => { if (c.r.chance(0.6)) { pop(c, 14); conduct(c, -5); return 'Forty rubber ducks in the staff room. Nobody has ever found out.'; } pop(c, 5); conduct(c, -20); return 'The ducks were traced to you. You are on duck duty until spring.'; } },
  { id: 'intern', group: 'School', label: 'Do an internship', hint: 'Better odds when you apply for jobs', when: (s) => !!s.study && !s.flags.intern && !s.prison, run: (c) => { c.s.flags.intern = 1; c.cash(1200); c.stat('happy', -2); c.log('You did a summer internship.', 'good'); return 'You made coffee, a spreadsheet, and one very good suggestion that your boss presented as their own. It looks excellent on paper.'; } },
  { id: 'campus-party', group: 'School', label: 'Throw a party', hint: 'Happiness and popularity', cost: 90, when: (s) => !!s.study && !s.prison, run: (c) => (pop(c, 12), c.stat('happy', 7), marks(c, -3), mates(c.s).forEach((p) => c.bond(6, p)), 'Someone brought a kayak. No one took it home.') },
  { id: 'drop-uni', group: 'School', label: 'Drop out of university', hint: 'No refunds', when: (s) => !!s.study && !s.prison, run: (c) => { c.log(`You dropped out of ${c.s.study!.course.toLowerCase()}.`, 'bad'); leaveSchool(c); c.stat('happy', 3); return 'You handed back your library books, and stood on the steps for a while.'; } },
];

/** Joins or leaves a club. Two is as many as fit in a week. */
export function toggleClub(c: Ctx, id: string): string {
  const sc = c.s.school!;
  const { name } = CLUBS.find((x) => x.id === id)!;
  if (sc.clubs.some((x) => x.id === id)) {
    sc.clubs = sc.clubs.filter((x) => x.id !== id);
    return `You left ${name.toLowerCase()}. You are getting your evenings back.`;
  }
  sc.clubs.push({ id, years: 0 });
  return `You signed up for ${name.toLowerCase()}. It builds up a little every year you stay.`;
}
