// What happens to your life when you do something in the streets of town.ts.
import { arrest, clamp, makePerson, money, parentsOf, type Ctx } from './sim';
import type { Charge, Town, Walker } from './town';

/** Street crimes a year before everyone in town knows your face. */
export const STREET_LIMIT = 12;

function count(c: Ctx): boolean {
  if ((c.s.did.street ?? 0) >= STREET_LIMIT) return false;
  c.s.did.street = (c.s.did.street ?? 0) + 1;
  c.s.crimes++;
  return true;
}
const KNOWN = 'Everyone in town is watching their pockets. Lie low until next year.';

export function talk(c: Ctx, w: Walker): string {
  if (w.state === 'flee') return `${w.name} is in no mood to chat.`;
  const key = `talk:${w.id}`;
  if (!c.s.did[key]) c.stat('happy', 1);
  c.s.did[key] = 1;
  return `${w.name}: "${c.r.pick([
    `You're from ${c.s.city} too? Of course you are. Look at your shoes.`, 'Lovely weather, if you like that sort of thing.', 'The café does a good pie. Do not ask what kind.',
    'I once saw a man rob the bank and escape on foot. Never looked back. Tripped.', 'If the police are after you, get out of their sight. I read that. In a book.', 'Do I know you? You have one of those faces.',
    'My cousin plays for the team. Well, he sells the hot dogs.', 'Nice day for it.', 'They say the back room has work, if you do not mind the hours.'])}"`;
}

export function befriend(c: Ctx, w: Walker): string {
  c.s.did.met = (c.s.did.met ?? 0) + 1;
  if (!c.r.chance(0.45 + c.s.stats.happy / 250)) return `${w.name} says "sure, yeah" and walks away quite fast.`;
  const f = makePerson(c.s, c.r, 'friend', { first: w.name, surname: w.surname, sex: w.sex, age: w.age, look: { ...w.look }, bond: c.r.int(50, 70) });
  c.s.people.push(f);
  c.stat('happy', 4);
  c.log(`You made a new friend in the street, ${f.first} ${f.surname}.`, 'good');
  return `You and ${f.first} swap numbers. You have a new friend.`;
}

export function askOut(c: Ctx, w: Walker): void {
  c.s.did.met = (c.s.did.met ?? 0) + 1;
  const stranger = makePerson(c.s, c.r, 'partner', { first: w.name, surname: w.surname, sex: w.sex, age: w.age, look: { ...w.look }, bond: c.r.int(50, 75), tie: 'dating' });
  c.s.pending.unshift({ id: 'date', stranger });
}

export function pickpocket(c: Ctx, t: Town, w: Walker): string {
  if (!count(c)) return KNOWN;
  w.robbed = true;
  const haul = c.r.int(8, 140);
  if (c.r.chance(0.38 - c.s.stats.smarts / 500)) {
    t.scare(w);
    t.offend(1.2, { name: 'pickpocketing', years: 1 });
    return `${w.name} felt your hand and is shouting. Run.`;
  }
  c.cash(haul);
  t.loot += haul;
  return `You lifted ${money(haul)} from ${w.name}, who noticed nothing.`;
}

export function mug(c: Ctx, t: Town, w: Walker): string {
  if (!count(c)) return KNOWN;
  w.robbed = true;
  if (!c.r.chance(0.45 + c.s.stats.health / 250)) {
    c.stat('health', -c.r.int(4, 10));
    t.offend(1.5, { name: 'attempted robbery', years: 2 });
    return `${w.name} does judo. You are briefly horizontal.`;
  }
  const haul = c.r.int(40, 420);
  c.cash(haul);
  t.scare(w);
  t.offend(2, { name: 'robbery', years: 4 }, haul);
  return `${w.name} hands over ${money(haul)} and runs for help.`;
}

export function attack(c: Ctx, t: Town, w: Walker): string {
  if (w.state !== 'down') {
    if (!count(c)) return KNOWN;
    if (!c.r.chance(0.4 + c.s.stats.health / 220)) {
      c.stat('health', -c.r.int(6, 14));
      t.scare(w);
      t.offend(1.5, { name: 'assault', years: 2 });
      return `${w.name} hit you first, and then second.`;
    }
    w.state = 'down';
    w.timer = 25;
    t.offend(2, { name: 'assault', years: 4 });
    return `${w.name} is out cold. People saw.`;
  }
  w.state = 'gone';
  w.timer = 40;
  c.s.crimes++;
  c.s.flags.kills = (c.s.flags.kills ?? 0) + 1;
  c.s.flags.unsolved = (c.s.flags.unsolved ?? 0) + 1;
  c.s.heat = clamp(c.s.heat + 26);
  c.stat('happy', -10);
  c.log(`You murdered a stranger, ${w.name} ${w.surname}, in the street.`, 'bad');
  t.offend(3, { name: 'murder', years: c.r.int(20, 32) });
  return `${w.name} is dead. The street goes very quiet, and then very loud.`;
}

export function stealCar(c: Ctx, t: Town): string {
  const { car } = t.near();
  if (!car) return '';
  if (car.own) {
    t.takeCar(car);
    return 'Mirror, signal, and away.';
  }
  if (!count(c)) return KNOWN;
  const traffic = car.kind === 'traffic';
  t.takeCar(car);
  const noticed = traffic || c.r.chance(0.5);
  if (noticed) t.offend(1.6, { name: 'car theft', years: 3 });
  return traffic ? 'You pull the driver out, politely, and take the wheel.' : noticed ? 'The alarm is going off. So should you.' : 'It was unlocked, with the keys in it. Trusting town.';
}

/** Sold for parts at the back room. */
export function fenceCar(c: Ctx, t: Town): string {
  const pay = c.r.int(18, 95) * 100;
  t.scrapCar();
  c.cash(pay);
  c.log(`You sold a stolen car for ${money(pay)}.`);
  return `By the time you have counted ${money(pay)}, it has no doors.`;
}

/** The cash is yours at once, but only for good once the police lose you. */
export function raid(c: Ctx, t: Town, what: 'bank' | 'museum'): string {
  c.s.did[`raid:${what}`] = 1;
  c.s.crimes++;
  const haul = what === 'bank' ? c.r.int(45, 260) * 1000 : c.r.int(70, 420) * 1000;
  c.cash(haul);
  t.offend(4, { name: what === 'bank' ? 'bank robbery' : 'art theft', years: what === 'bank' ? 10 : 8 }, haul);
  c.log(`You robbed the ${what === 'bank' ? 'bank' : 'museum'} in ${c.s.city}, and left with ${money(haul)}.`, 'bad');
  return `${money(haul)} in the bag, and every siren in ${c.s.city} is singing. You will not outrun this on foot: find a car.`;
}

/** Caught, or gave up. The loot goes back. */
export function caught(c: Ctx, charge: Charge | null, loot: number): string {
  const { s } = c;
  const lost = Math.min(loot, Math.max(0, s.money));
  c.cash(-lost);
  const back = lost ? ` They take back ${money(lost)}.` : '';
  const { name, years } = charge ?? { name: 'disorderly conduct', years: 1 };
  if (s.age < 18) {
    c.stat('happy', -12);
    parentsOf(s).forEach((p) => c.bond(-15, p));
    c.log(`You were caught ${name === 'pickpocketing' || name === 'car theft' ? `for ${name}` : 'by the police'} and driven home.`, 'bad');
    return `You are driven home in a police car, slowly, past everyone you know.${back}`;
  }
  return arrest(c, name, years) + back;
}
