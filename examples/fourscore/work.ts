// Work: interviews, bosses and colleagues, hours and stress, promotion, and a bad day for every career.
import type { Action } from './actions';
import { careerOf } from './content';
import type { GameEvent } from './events';
import { Ctx, addAcquaintance, article, clamp, decide, dropAcquaintances, jobTitle, living, money } from './sim';
import type { Job, Life, StatName } from './types';

export const HOURS: [string, string][] = [['Short', '20% less pay, less stress'], ['Normal', 'Full pay'], ['Long', '12% more pay, more stress']];
export const pay = (j: Job) => j.salary * [0.8, 1, 1.12][j.hours ?? 1];
export const stressOf = (j: Job) => j.stress ?? 35;
export const bossOf = (s: Life) => living(s, 'boss')[0];
const team = (s: Life) => living(s, 'colleague');
const alone = (j: Job) => j.employer === 'Self-employed';
const stress = (c: Ctx, by: number) => { if (c.s.job) c.s.job.stress = clamp(stressOf(c.s.job) + by); };

export function meetTheTeam(c: Ctx): void {
  const { s, r } = c;
  dropAcquaintances(c, 'boss', 'colleague');
  if (!s.job || alone(s.job)) return;
  const n = careerOf(s.job.career).partTime ? 2 : 3;
  addAcquaintance(c, 'boss', { age: r.int(32, 63), bond: r.int(40, 62), income: Math.round(s.job.salary * 1.9) });
  for (let i = 0; i < n; i++) addAcquaintance(c, 'colleague', { age: r.int(20, 60), bond: r.int(30, 60), income: Math.round(s.job.salary * r.range(0.8, 1.2)) });
}

/** What stands between you and the next step, for the panel and for the rules. */
export function ladder(s: Life): { next: string; needs: { text: string; ok: boolean }[] } | null {
  const j = s.job;
  if (!j) return null;
  const { ranks } = careerOf(j.career);
  if (j.rank >= ranks.length - 1) return null;
  const years = 2 + j.rank * 2;
  return { next: ranks[j.rank + 1], needs: [{ text: `${years} years in this role (${Math.min(years, j.years)} so far)`, ok: j.years >= years }, { text: `Performance above 62 (now ${Math.round(j.perf)})`, ok: j.perf > 62 }] };
}

export function promote(c: Ctx): string {
  const job = c.s.job!;
  const career = careerOf(job.career);
  job.rank++;
  job.years = 0;
  job.salary = Math.round((job.salary * career.step) / 100) * 100;
  job.perf = 58;
  if (job.rank === career.ranks.length - 1) c.s.flags.topRank = 1;
  c.stat('happy', 9);
  stress(c, 8);
  c.log(`You were promoted to ${jobTitle(c.s).toLowerCase()}, on ${money(job.salary)} a year.`, 'good');
  return `You are now ${article(jobTitle(c.s))}, on ${money(job.salary)} a year.`;
}

/** The office's share of the year: stress, moods, the boss. Returns the change in promotion odds. */
export function officeYear(c: Ctx): number {
  const { s, r } = c;
  const job = s.job!;
  if (!alone(job) && !bossOf(s)) meetTheTeam(c);
  const boss = bossOf(s);
  const mood = team(s).reduce((n, p) => n + p.bond - 45, 0) / Math.max(1, team(s).length);
  const hours = job.hours ?? 1;
  job.stress = clamp(stressOf(job) * 0.8 + 6 + [-10, 0, 12][hours] + job.rank * 1.5 - mood / 10 + (boss && boss.bond < 30 ? 6 : 0) + r.int(-4, 4));
  c.perf([-5, 0, 7][hours] + (boss ? (boss.bond - 50) / 14 : 0));
  if (job.stress > 55) c.stat('happy', -Math.round((job.stress - 50) / 10));
  if (job.stress > 75) c.stat('health', -1);
  if (job.perf > 74 && r.chance(0.4)) {
    const bonus = Math.round((job.salary * r.range(0.03, 0.1)) / 50) * 50;
    c.cash(bonus);
    c.log(`You earned a bonus of ${money(bonus)}.`, 'good');
  }
  if (boss && r.chance(0.12)) {
    s.people = s.people.filter((p) => p !== boss);
    const next = addAcquaintance(c, 'boss', { age: r.int(30, 60), bond: r.int(35, 60), income: boss.income });
    c.log(`${boss.first} ${boss.surname} left, and you have a new boss, ${next.first} ${next.surname}.`);
  }
  if (job.stress > 85) s.pending.push({ id: 'burnout' });
  else if (SHIFTS[job.career] && r.chance(0.34)) s.pending.push({ id: 'shift', n: r.int(0, 1) });
  return boss ? (boss.bond - 50) / 220 : 0;
}

// ---- interviews

interface Question { ask: string; answers: [string, number, string][] }
const QUESTIONS: Question[] = [
  { ask: 'What is your greatest weakness?', answers: [['"I used to avoid feedback. Now I ask for it."', 2, 'They nod, and write that down.'], ['"I am a perfectionist."', 0, 'You are the ninth perfectionist today.'], ['"Biscuits."', 1, 'One of them laughs. The other is on a diet.']] },
  { ask: 'Why do you want to work here?', answers: [['"I read about your last project, and I have ideas."', 2, 'They lean forward.'], ['"It is near my house."', 0, 'It is, to be fair, very near your house.'], ['"Everyone says the people are great."', 1, 'They look around, trying to see it.']] },
  { ask: 'Where do you see yourself in five years?', answers: [['"In your chair."', 1, 'A pause. It could have been a good pause.'], ['"Running a team, and good at it."', 2, 'That is the right answer, and you even mean it.'], ['"Five years older."', 0, 'Accurate.']] },
  { ask: 'Tell us about a time you failed.', answers: [['"I missed a deadline, owned up, and fixed how I plan."', 2, 'They exchange a look, and it is a good one.'], ['"I cannot think of one."', 0, 'They can think of one now.'], ['"How long have you got?"', 1, 'They laugh, and then check the time.']] },
  { ask: 'Two colleagues are arguing. What do you do?', answers: [['"Hear both sides, then find what they agree on."', 2, 'You sound like somebody\'s favourite aunt.'], ['"Pick the winner early."', 0, 'You are asked to clarify, and you make it worse.'], ['"Put the kettle on."', 1, 'It is not nothing.']] },
  { ask: 'What salary are you hoping for?', answers: [['"Something fair for the role. What is the range?"', 2, 'Smoothly done.'], ['"All of it."', 0, 'They laugh. You do not.'], ['"Whatever you think is best."', 1, 'They think lower is best.']] },
  { ask: 'Do you have any questions for us?', answers: [['"What would a great first year look like?"', 2, 'Nobody has asked that before.'], ['"No."', 0, 'You can hear the pen stop.'], ['"What happened to the last person?"', 1, 'A very long silence.']] },
];
const reply = (i: number) => ({
  label: (c: Ctx) => QUESTIONS[c.q!.n!].answers[(i + c.q!.n!) % 3][0],
  run: (c: Ctx) => {
    const q = c.q!;
    const [, points, said] = QUESTIONS[q.n!].answers[(i + q.n!) % 3];
    const score = (q.score ?? 0) + points;
    if (!q.step) {
      c.s.pending.unshift({ ...q, n: (q.n! + 3) % QUESTIONS.length, score, step: 1 });
      return said;
    }
    return `${said} ${decide(c, q.offer!, (score - 2) * 0.09)}`;
  },
});

/** Applies for an opening. Part-time jobs only want to know if you can start on Saturday. */
export function interview(c: Ctx, index: number): string {
  const [offer] = c.s.openings.splice(index, 1);
  if (careerOf(offer.career).partTime) return decide(c, offer, 0);
  c.s.pending.unshift({ id: 'interview', offer, n: c.r.int(0, QUESTIONS.length - 1), score: 0 });
  return '';
}

// ---- a day in the job

/** [what happens, then two ways to deal with it: label, the stat that helps, how it goes well, how it goes badly] */
type Shift = [string, [string, StatName, string, string], [string, StatName, string, string]];
const SHIFTS: Record<string, [Shift, Shift]> = {
  retail: [['A customer wants to return a sock. One sock. From another shop.', ['Refund it with a smile', 'happy', 'They told everyone. Sales went up.', 'They came back with the other one.'], ['Explain the policy', 'smarts', 'You were so clear that they apologised.', 'They asked for the manager. Then for the manager\'s manager.']], ['It is the first morning of the sale, and the queue is around the block.', ['Open early', 'health', 'Record takings by noon.', 'You were found under the scarves.'], ['Make it orderly', 'smarts', 'Numbered tickets. Genius.', 'They ate the tickets.']]],
  cook: [['A food critic has just sat down at table six, in a false moustache.', ['Cook the signature dish', 'smarts', 'Four stars, and the moustache fell in the soup.', '"Brave," said the review. It did not mean brave.'], ['Treat them like anyone else', 'happy', '"Honest food," they wrote, and wept a little.', 'You sent them the staff dinner.']], ['The dishwasher has flooded and the kitchen is ankle-deep on a Saturday night.', ['Keep cooking', 'health', 'Every plate went out. Your shoes did not survive.', 'The desserts floated away.'], ['Serve a cold menu', 'smarts', 'They thought it was a concept.', 'They thought it was a cold menu.']]],
  builder: [['The plans say the staircase goes up to a wall.', ['Call the architect', 'smarts', 'A misprint. You saved the whole job.', 'The architect cried, and then so did you.'], ['Build it as drawn', 'health', 'It won an award.', 'You built it. You unbuilt it.']], ['A storm is due, and the roof is off.', ['Work through the night', 'health', 'The last tile went on as the first drop fell.', 'You and the roof came down together.'], ['Tarpaulin and hope', 'happy', 'It held!', 'It is now a kite.']]],
  driver: [['A passenger has gone into labour on the back seat.', ['Drive to the hospital', 'smarts', 'You made it with a minute to spare. The baby has your name.', 'You took a wrong turn. The baby has the name of a roundabout.'], ['Stop and help', 'happy', 'You held a hand, and then a baby.', 'You fainted. The passenger looked after you.']], ['The road ahead is closed, and forty people are late.', ['Try the back lanes', 'smarts', 'Two minutes early, and a round of applause.', 'You are in a field. There is a cow.'], ['Tell jokes until it opens', 'happy', 'They asked if you were on tomorrow.', 'You only know the one joke.']]],
  office: [['The entire company\'s accounts are in one spreadsheet, and it will not open.', ['Fix it yourself', 'smarts', 'It was one bracket. You are a god now.', 'It was two brackets. Now it is four.'], ['Call for help early', 'happy', 'It was back by lunch, and you got the credit.', 'IT asked if you had turned it off and on again. You had not.']], ['You have replied-all to nine hundred people with a picture of your lunch.', ['Own it', 'happy', 'Lunch Friday is now an official event.', 'The thread ran for eleven days.'], ['Blame a virus', 'smarts', 'They bought it, and new antivirus.', 'They sent round a training video. You are in it.']]],
  police: [['A man is running down the high street with a television.', ['Chase him', 'health', 'You caught him at the traffic lights. He had stopped for the red man.', 'He could run and carry a television. You could do neither.'], ['Cut him off', 'smarts', 'You were waiting round the corner with a coffee.', 'He took the other corner.']], ['Your partner has pocketed cash from a raid, and saw you see.', ['Report it', 'smarts', 'It was the right thing, and it stuck.', 'The paperwork vanished. So did your parking space.'], ['Talk to them first', 'happy', 'They put it back, and thanked you years later.', 'They said it was yours.']]],
  fire: [['A child is on the third floor, and the stairs are gone.', ['Go up the ladder', 'health', 'You carried them down, and the goldfish.', 'Someone faster got there. You breathed too much of it.'], ['Use the jump sheet', 'smarts', 'A perfect landing, and they want another go.', 'It took three tries to open the sheet.']], ['A cat is up a tree. The cat has been up the tree before.', ['Climb up', 'health', 'The cat rode down on your helmet.', 'The cat came down. You did not.'], ['Wait it out', 'happy', 'It got bored in nine minutes.', 'It is still there. You are still there.']]],
  army: [['Your unit is lost in the hills in thick fog, and everyone is looking at you.', ['Read the map', 'smarts', 'You walked them straight to the gate.', 'The map was upside down.'], ['Lead from the front', 'health', 'They would follow you anywhere now.', 'You led from the front into a bog.']], ['A flood has cut off a village, and you are sent to help.', ['Carry people out', 'health', 'Sixty-one people, two goats and a piano.', 'You needed carrying by the end.'], ['Organise the boats', 'smarts', 'Everyone was dry by dark.', 'The boats were organised, alphabetically.']]],
  pilot: [['Thunder ahead, and two hundred people who have just been served soup.', ['Fly around it', 'smarts', 'Smooth as anything. Nobody ever knew.', 'You landed in the right country, at least.'], ['Go over it', 'health', 'You showed them the stars instead.', 'The soup is on the ceiling.']], ['A warning light is on. It has never been on before.', ['Turn back', 'smarts', 'It was real, and you were right.', 'It was the light about the light.'], ['Run the checklist', 'happy', 'Item 34. A loose fuse. On you go.', 'The checklist was for a different plane.']]],
  electric: [['There is a hum in the wall of an old house, and the owner calls it Margaret.', ['Trace the wiring', 'smarts', 'You found a fire waiting to happen, and stopped it.', 'You found the wire. With your thumb.'], ['Replace the lot', 'health', 'Three days, and it is the safest house in town.', 'Margaret is still humming.']], ['The whole street has gone dark during the cup final.', ['Climb the pole', 'health', 'The lights came on with four minutes left. They sang your name.', 'It came on. It was over.'], ['Check the substation', 'smarts', 'One switch. One pigeon. Sorted.', 'It was the pole.']]],
  estate: [['The house you are showing has a smell nobody can explain.', ['Bake bread in the kitchen', 'smarts', 'Sold, above the asking price, to people who love bread.', 'Now it smells of that, and bread.'], ['Charm them', 'looks', 'They were looking at you, and signed.', 'They asked about the smell.']], ['Two families want the same bungalow, and both are crying.', ['Start a bidding war', 'smarts', 'Best commission of the year.', 'They teamed up, and bought next door.'], ['Find a second bungalow', 'happy', 'Two sales, two hampers.', 'The second one is also haunted.']]],
  nurse: [['A patient refuses to take anything from anyone, except perhaps you.', ['Sit and talk', 'happy', 'It turns out they were frightened. They took the lot.', 'You talked for an hour, about your own problems.'], ['Hide it in custard', 'smarts', 'They asked for seconds.', 'They do not trust custard now, either.']], ['It is the ninth hour, and three alarms go off at once.', ['Take the worst first', 'smarts', 'You chose right, three times.', 'The third one was the printer.'], ['Move fast', 'health', 'You were everywhere. They call you the Weather.', 'You ran into the door, and became the fourth.']]],
  teacher: [['Your class has stopped listening. One of them is on the wardrobe.', ['Teach from the wardrobe', 'happy', 'They will remember this lesson at eighty.', 'The inspector chose this moment.'], ['Wait in silence', 'smarts', 'It took forty seconds. Terrifying.', 'They thought you had left.']], ['A quiet pupil hands in something extraordinary.', ['Send it to a competition', 'smarts', 'They won. They thanked you on television, years later.', 'It was copied from a cereal box.'], ['Tell their parents', 'happy', 'The mother could not speak. She just held your hand.', 'They thought it was about the wardrobe.']]],
  coder: [['It is Friday, 4:55 p.m., and somebody wants it deployed now.', ['Deploy it', 'smarts', 'It worked first time. You told no one, out of fear.', 'You worked the weekend. All of it.'], ['Say Monday', 'happy', 'They found the bug on Sunday. You are a prophet.', 'The customer did not want it on Monday.']], ['You find a comment in the code: "do not touch, ask Gary". Gary left in 2009.', ['Touch it', 'smarts', 'You deleted 4,000 lines, and it got faster.', 'Every invoice now says Gary.'], ['Find Gary', 'happy', 'He was delighted. It took him one minute.', 'Gary says he will not talk about it.']]],
  engineer: [['The bridge sways. It is allowed to sway. Not this much.', ['Close it and check', 'smarts', 'You found the crack. Nobody was hurt, because of you.', 'It was the wind. The mayor was on the bridge.'], ['Add dampers overnight', 'health', 'Still as a table by morning.', 'It now sways in time.']], ['The numbers are perfect, which has never happened before.', ['Check them again', 'smarts', 'A unit error. You saved millions.', 'They were perfect. You lost a week.'], ['Celebrate', 'happy', 'They were right! There was cake.', 'Feet. They were in feet.']]],
  finance: [['A tip from a friend of a friend could make the firm a fortune by lunch.', ['Report the tip', 'smarts', 'It was a trap. Two rivals are in court.', 'Your friend of a friend is now neither.'], ['Trade on public facts', 'happy', 'You beat the market with your trousers on.', 'The market had other facts.']], ['The markets have fallen nine per cent, and people are standing on chairs.', ['Buy', 'smarts', 'By spring they were calling it "the trade".', 'It fell another nine.'], ['Stay calm', 'happy', 'You were the only one who could still use a phone.', 'You were so calm that you missed it.']]],
  journalist: [['An envelope arrives with no stamp. Inside are the mayor\'s real accounts.', ['Check every line', 'smarts', 'Front page, and it stood up in court.', 'You were still checking when Channel 6 ran it.'], ['Publish now', 'happy', 'You were first, and you were right.', 'It was a different mayor.']], ['The celebrity you are interviewing has walked out after one question.', ['Follow them', 'health', 'They talked for two hours, on a bus.', 'You were outrun by a man in slippers.'], ['Write about the silence', 'smarts', 'It is taught in universities.', 'Your editor would like some words.']]],
  designer: [['The client loves it. Could the logo be bigger, and also smaller?', ['Show them three options', 'smarts', 'They chose the first, as you knew they would.', 'They want all three, at once.'], ['Make it bigger', 'happy', 'It can be seen from space. They are thrilled.', 'It can be seen from space. There has been a complaint.']], ['You have found your own design on a rival\'s product.', ['Call a lawyer', 'smarts', 'They settled, handsomely.', 'It was, on reflection, a circle.'], ['Post it online', 'looks', 'The internet took your side, violently.', 'The internet preferred theirs.']]],
  politics: [['A photograph has surfaced of you, at nineteen, in a traffic cone.', ['Put it on the posters', 'happy', 'The Cone landslide. Historians still talk about it.', 'The other party had more photographs.'], ['Give a sober statement', 'smarts', 'It was gone by Thursday.', 'You said "cone" eleven times.']], ['The vote is tied, and a donor would like a word.', ['Vote your conscience', 'happy', 'It passed by one, and you slept well.', 'It failed, and so did the fundraiser.'], ['Make a deal', 'smarts', 'Everyone got something. That is the whole job.', 'You promised the same bridge to two towns.']]],
  therapist: [['A client has said nothing for three sessions.', ['Say nothing back', 'smarts', 'In the fourth they said everything.', 'You both fell asleep.'], ['Talk about the weather', 'happy', 'It was, it turned out, about the weather.', 'They brought a crossword.']], ['Two clients turn out to be married, and complaining about each other.', ['Refer one on', 'smarts', 'Proper, careful, and they are still together.', 'They both asked why.'], ['Suggest they come together', 'happy', 'One good cry, and it was solved.', 'You need a new sofa.']]],
  doctor: [['The scan is normal, but something about this patient bothers you.', ['Order one more test', 'smarts', 'You caught it months early. They send a card every year.', 'It was normal. It cost a fortune.'], ['Ask about their life', 'happy', 'It was the third thing they mentioned, on the way out.', 'You now know everything about their brother.']], ['You have been awake for twenty-six hours when the ambulance arrives.', ['Operate', 'health', 'Six hours. They walked out in a week.', 'It was close. A colleague had to take over.'], ['Hand over to someone fresh', 'smarts', 'The right call, and the hard one.', 'There was nobody fresh.']]],
  lawyer: [['Your client has just winked at the jury.', ['Ask for a recess', 'smarts', 'You coached them for ten minutes, and won.', 'They winked at the judge.'], ['Claim it is a condition', 'happy', 'The jury was moved.', 'The other side called an optician.']], ['There is a document that sinks your own case, and only you have seen it.', ['Disclose it', 'smarts', 'You lost the case, and won every one after it.', 'You lost the case.'], ['Settle quickly', 'happy', 'Settled by four, and everyone shook hands.', 'They asked why the hurry.']]],
  scientist: [['The result is either a breakthrough or a dirty lens.', ['Clean the lens', 'smarts', 'It is still there. It is still there!', 'It was the lens.'], ['Publish', 'happy', 'Within a month four labs had confirmed it.', 'Within a month four labs had cleaned their lenses.']], ['Your grant is up for renewal, before a panel who fund only things that sound useful.', ['Explain it simply', 'happy', 'A panel member said "oh!" out loud.', 'You used a balloon. It popped.'], ['Show them the data', 'smarts', 'Renewed, for five years.', 'Slide 94 was where you lost them.']]],
  musician: [['The power has failed in the middle of your set.', ['Play on, unplugged', 'happy', 'The whole room sang it back to you in the dark.', 'You are the drummer.'], ['Tell a story', 'looks', 'The recording of it outsold the album.', 'Someone found the fuse before you found the ending.']], ['The label wants the single to have a dance.', ['Invent one', 'looks', 'Everybody\'s grandmother is doing it.', 'Three people were hurt.'], ['Refuse', 'smarts', 'The critics called it integrity.', 'The critics did not call.']]],
  actor: [['Your co-star has forgotten every line, live, on opening night.', ['Improvise', 'smarts', 'It is now in the script.', 'You married two characters who are brother and sister.'], ['Feed them the lines', 'happy', 'Nobody noticed, and they will never forget it.', 'You are both now playing both parts.']], ['The director wants you to do your own stunt.', ['Do it', 'health', 'One take. They kept the camera on your face.', 'One take. They kept it for the outtakes.'], ['Ask for a double', 'smarts', 'You had a coffee, and watched yourself fall off a roof.', 'The double looked better than you.']]],
  athlete: [['The last minute, a penalty, and it is yours.', ['Aim for the corner', 'smarts', 'In off the post. You do not remember the next hour.', 'It is still rising.'], ['Hit it hard', 'health', 'The keeper got out of the way.', 'Straight at them. They thanked you.']], ['Your knee is not right, and the final is on Saturday.', ['Play through it', 'health', 'You lifted the cup on one leg.', 'You heard it before you felt it.'], ['Sit it out', 'smarts', 'You were back in a fortnight, and better.', 'They won without you, and mentioned it.']]],
  basketball: [['Down by one, two seconds left, and the ball is in your hands.', ['Take the shot', 'health', 'Nothing but net, and then nothing but noise.', 'Front rim. The bus was quiet.'], ['Pass', 'smarts', 'He was wide open. So was the headline.', 'He was not looking.']], ['A reporter asks if your team-mate is the problem.', ['Defend them', 'happy', 'They ran through walls for you after that.', 'They had already said it was you.'], ['Say "no comment"', 'smarts', 'Boring. Perfect.', 'The headline was "NO COMMENT".']]],
  author: [['You have been looking at the same sentence since March.', ['Delete it', 'smarts', 'The rest came in a fortnight.', 'It was the good one.'], ['Go for a walk', 'health', 'The ending was behind the bakery.', 'You bought a lot of bread.']], ['A reader has written, eleven pages, about a mistake in chapter two.', ['Write back', 'happy', 'She is now your editor.', 'She wrote back too. And again.'], ['Fix it quietly', 'smarts', 'The second edition is called "definitive".', 'You fixed it wrong.']]],
};

const handle = (i: 1 | 2) => ({
  label: (c: Ctx) => scene(c)[i][0],
  run: (c: Ctx) => {
    const [, helps, good, bad] = scene(c)[i];
    if (c.r.chance(clamp(0.3 + c.s.stats[helps] / 180 + (c.s.job!.perf - 50) / 300, 0.1, 0.92))) {
      c.perf(11);
      c.stat('happy', 5);
      team(c.s).forEach((p) => c.bond(3, p));
      const b = bossOf(c.s);
      if (b) c.bond(8, b);
      return good;
    }
    c.perf(-8);
    c.stat('happy', -4);
    stress(c, 8);
    return bad;
  },
});
const scene = (c: Ctx) => SHIFTS[c.s.job!.career][c.q!.n!];
const employed = (c: Ctx) => !!c.s.job && !alone(c.s.job);

export const WORK_EVENTS: GameEvent[] = [
  { id: 'interview', title: 'The interview', ages: [16, 100], manual: true, silent: true, text: (c) => `${c.q!.offer!.employer}, for the job of ${careerOf(c.q!.offer!.career).ranks[0].toLowerCase()}. "${QUESTIONS[c.q!.n!].ask}"`, choices: [reply(0), reply(1), reply(2)] },
  { id: 'shift', title: 'A day at work', ages: [16, 100], manual: true, text: (c) => scene(c)[0], choices: [handle(1), handle(2)] },
  { id: 'burnout', title: 'Running on empty', ages: [16, 100], manual: true, text: () => 'You cried at a stapler today. You have not taken a day off since you can remember.', choices: [
    { label: 'Take three months off', run: (c) => (stress(c, -60), c.cash(-(c.s.job?.salary ?? 0) * 0.15), c.stat('happy', 14), c.stat('health', 6), c.perf(-8), 'You slept for a week, then learned to make soup.') },
    { label: 'Ask for shorter hours', run: (c) => { if (c.s.job) c.s.job.hours = 0; stress(c, -30); c.stat('happy', 5); return 'You leave at three now. The sun is still out. Who knew?'; } },
    { label: 'Push through', run: (c) => { c.perf(8); c.stat('health', -4); c.stat('happy', -8); if (c.r.chance(0.25) && !c.s.illnesses.some((i) => i.id === 'depression')) { c.s.illnesses.push({ id: 'depression', years: 0 }); c.log('You were diagnosed with depression.', 'bad'); return 'You pushed through, and something gave way. A doctor has written it down.'; } return 'You got through it. The stapler has forgiven you.'; } } ] },
  { id: 'office-party', title: 'The office party', ages: [18, 70], who: team, when: employed, text: (c) => `There is a karaoke machine. ${c.p.first} from work is holding out the second microphone.`, choices: [
    { label: 'Sing', run: (c) => (c.r.chance(0.65) ? (team(c.s).forEach((p) => c.bond(10, p)), c.stat('happy', 6), 'You did the high bit. They have never looked at you the same way, in a good way.') : (c.perf(-4), c.stat('happy', 2), 'There is a video. HR has a copy.')) },
    { label: 'Network with the boss', run: (c) => { const b = bossOf(c.s); if (b) c.bond(12, b); return `${b?.first ?? 'Your boss'} told you about a boat for forty minutes. It was worth it.`; } },
    { label: 'Leave by nine', run: (c) => (stress(c, -6), 'You were in bed with toast by half past. A triumph.') } ] },
  { id: 'colleague-row', title: 'My lunch', ages: [18, 70], who: team, when: employed, text: (c) => `${c.p.first} has eaten your lunch. It had your name on it, twice.`, choices: [
    { label: 'Let it go', run: (c) => (c.bond(6), stress(c, 5), `${c.p.first} bought you a sandwich, eventually.`) },
    { label: 'Confront them', run: (c) => (c.bond(-14), c.stat('happy', 3), 'You used your outdoor voice, indoors.') },
    { label: 'Bait a decoy lunch', run: (c) => (c.bond(-6), team(c.s).forEach((p) => c.bond(5, p)), c.stat('happy', 8), 'Seven chillies. Justice was swift, and ran down the corridor.') } ] },
  { id: 'blame', title: 'Somebody\'s mistake', ages: [18, 70], who: team, when: employed, text: (c) => `Something expensive has gone wrong. It was ${c.p.first}, but the boss is looking at you.`, choices: [
    { label: 'Take the blame', run: (c) => (c.perf(-10), c.bond(35), `${c.p.first} will never forget it.`) },
    { label: 'Tell the truth', run: (c) => (c.perf(5), c.bond(-25), 'The truth came out, and so did a cardboard box.') },
    { label: 'Offer to fix it', run: (c) => (c.r.chance(c.s.stats.smarts / 120) ? (c.perf(13), c.bond(15), 'Fixed by five. Nobody asked whose fault it was.') : (c.perf(-8), 'Now there are two mistakes, and one of them is yours.')) } ] },
  { id: 'layoffs', title: 'A meeting has been added', ages: [22, 64], when: (c) => employed(c) && !careerOf(c.s.job!.career).partTime && c.s.job!.years >= 1, text: (c) => `${c.s.job!.employer} is "restructuring". Everyone has been invited to a meeting with no agenda.`, choices: [
    { label: 'Make your case', run: (c) => { if (c.r.chance(0.35 + c.s.job!.perf / 130)) { c.perf(4); return 'You are staying. You now do two jobs.'; } return laidOff(c, 0.4); } },
    { label: 'Volunteer to go, with a payoff', run: (c) => laidOff(c, 0.8) },
    { label: 'Take a 10% pay cut to stay', run: (c) => { c.s.job!.salary = Math.round(c.s.job!.salary * 0.9); return 'You kept the job, and the plant on your desk.'; } } ] },
  { id: 'mentor', title: 'Some advice', ages: [18, 45], who: (s) => living(s, 'boss'), when: (c) => c.p.bond > 55, text: (c) => `Your boss, ${c.p.first}, wants to help you get further, and has an hour free on Fridays.`, choices: [
    { label: 'Take every Friday', run: (c) => { c.perf(12); c.bond(12); if (c.s.job) c.s.job.years++; return 'It counts as a year of experience, and you can now read a room.'; } },
    { label: 'You prefer to find your own way', run: (c) => (c.bond(-8), 'You found it. It was longer.') } ] },
  { id: 'secret', title: 'The second set of books', ages: [22, 65], once: true, when: (c) => employed(c) && c.s.job!.salary > 30000, text: (c) => `You have found out that ${c.s.job!.employer} is hiding something it really should not be.`, choices: [
    { label: 'Tell the authorities', run: (c) => { c.s.fame = clamp(c.s.fame + 12); c.stat('happy', 6); c.log('You blew the whistle on your employer.', 'big'); return laidOff(c, 1.2); } },
    { label: 'Ask for a raise', run: (c) => { if (c.r.chance(0.5)) { c.s.job!.salary = Math.round(c.s.job!.salary * 1.25); return 'It was approved in four minutes.'; } return laidOff(c, 0); } },
    { label: 'Close the cupboard', run: (c) => (stress(c, 12), c.stat('happy', -5), 'You walk past that cupboard every day.') } ] },
];

function laidOff(c: Ctx, share: number): string {
  const { employer, salary } = c.s.job!;
  const sum = Math.round(salary * share);
  c.cash(sum);
  endJob(c);
  c.stat('happy', -6);
  c.log(`You left ${employer}${sum ? ` with a payoff of ${money(sum)}` : ' with nothing'}.`, 'bad');
  return sum ? `You leave with ${money(sum)} and a mug.` : 'You leave with a mug. It is not your mug.';
}

/** Every way out of a job ends here, so the CV is always right. */
export function endJob(c: Ctx): void {
  const { s } = c;
  if (!s.job) return;
  const { career, rank, employer } = s.job;
  (s.cv ??= []).push({ career, rank, employer, from: s.job.since ?? s.age, to: s.age });
  s.job = null;
  dropAcquaintances(c, 'boss', 'colleague');
}

const has = (s: Life) => !!s.job && !s.prison;
export const WORK_ACTIONS: Action[] = [
  { id: 'work-hard', group: 'Work', label: 'Work harder', hint: 'Performance, with some stress', when: has, run: (c) => (c.perf(c.r.int(7, 13)), stress(c, 5), c.stat('happy', -2), 'You stayed late, answered everything, and learned where the light switches are.') },
  { id: 'raise', group: 'Work', label: 'Ask for a raise', hint: 'Better with good performance and a boss who likes you', when: has, run: (c) => {
    const job = c.s.job!;
    const boss = bossOf(c.s);
    if (c.r.chance(clamp((job.perf - 40) / 70 + (boss ? (boss.bond - 50) / 150 : 0), 0.03, 0.95))) {
      job.salary = Math.round(job.salary * 1.08);
      return `You asked, and it worked. You now earn ${money(job.salary)} a year.`;
    }
    c.perf(-5);
    return 'Your boss laughed, then saw your face, then said "let\'s circle back".';
  } },
  { id: 'promotion', group: 'Work', label: 'Ask for a promotion', hint: 'When you meet the requirements', when: (s) => has(s) && !!ladder(s), run: (c) => {
    if (ladder(c.s)!.needs.some((n) => !n.ok)) { c.perf(-3); return 'You were told you are "on a journey". You have not reached the station.'; }
    const boss = bossOf(c.s);
    if (c.r.chance(clamp(0.5 + (boss ? (boss.bond - 50) / 100 : 0.1), 0.1, 0.92))) return promote(c);
    c.stat('happy', -5);
    return 'It went to someone who plays golf.';
  } },
  { id: 'training', group: 'Work', label: 'Take a training course', hint: 'Performance, and a year of experience', cost: 900, when: (s) => has(s) && !careerOf(s.job!.career).partTime, run: (c) => { c.perf(6); c.s.job!.years++; c.stat('smarts', 2); return 'Three days, one certificate, and a lunch you will talk about for years.'; } },
  { id: 'leave', group: 'Work', label: 'Take a proper holiday', hint: 'Less stress', cost: 600, when: has, run: (c) => (stress(c, -24), c.stat('happy', 6), 'You turned the phone off, and nothing fell down.') },
  { id: 'slack', group: 'Work', label: 'Slack off', hint: 'Less stress, worse performance', when: has, run: (c) => { stress(c, -12); c.stat('happy', 4); c.perf(-c.r.int(4, 9)); const b = bossOf(c.s); if (b && c.r.chance(0.3)) { c.bond(-12, b); return `You were reading about otters when ${b.first} walked past, slowly.`; } return 'You moved the same document around all week. It looks great.'; } },
  { id: 'side', group: 'Work', label: 'Start a side hustle', hint: 'Extra cash, extra stress', ages: [18, 75], when: has, run: (c) => { const n = c.r.int(300, 5200); c.cash(n); stress(c, 9); return `You sold ${c.r.pick(['candles', 'refurbished chairs', 'very small paintings', 'advice', 'jam'])} at weekends, and made ${money(n)}.`; } },
];
