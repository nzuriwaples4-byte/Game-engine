import type { EnemyKind, Line, Objective, Side } from './types';

type W = EnemyKind[][];
const rescue = (at: string, n: number, text: string, time?: number): Objective => ({ t: 'rescue', at, n, text, time });
const fight = (at: string, waves: W, text: string, ally = false): Objective => ({ t: 'fight', at, waves, text, ally });
const rings = (from: string, to: string, n: number, time: number, text = 'Swing through the marks', rival = false): Objective => ({ t: 'rings', from, to, n, time, text, rival });
const clues = (at: string, text: string, ...found: string[]): Objective => ({ t: 'clues', at, text, found });
const hold = (at: string, n: number, label: string, text: string): Objective => ({ t: 'hold', at, n, label, text });
const stealth = (at: string, n: number, text: string): Objective => ({ t: 'stealth', at, n, text });
const chase = (from: string, time: number, text: string): Objective => ({ t: 'chase', from, time, text });

let n = 0;
const side = (kind: Side['kind'], act: number, title: string, blurb: string, start: string, steps: Objective[], reward?: string): Side => {
  const pay = { rescue: [140, 14], crime: [140, 12], sol: [170, 8], kech: [170, 10], swing: [160, 4], combat: [160, 4], stealth: [170, 6], rush: [180, 14] }[kind];
  return { id: `s${++n}`, kind, act, title, blurb, start, steps, xp: pay[0]! + act * 20, rank: pay[1]!, love: kind === 'sol' ? 4 : 0, reward };
};

export const SIDES: Side[] = [
  side('rescue', 1, 'The Balcony Choir', 'Six pensioners, one collapsed fire escape, no panic whatsoever.', 'terraceStreet', [rescue('terraceStreet', 3, 'Bring the singers down')]),
  side('rescue', 1, 'Wrong Side of the Weir', 'A rowing club has been over-ambitious.', 'bridge', [rescue('bridge', 3, 'Help the rowers up on to the bridge', 120)]),
  side('rescue', 1, 'Kitchen Fire', 'Smoke in Kite Market. The soup is lost.', 'market', [rescue('market', 4, 'Get the cooks out', 130), hold('market', 2, 'Smother the flames', 'Put the fires out')]),
  side('rescue', 1, 'Lift Stuck, Send Jokes', 'Four clerks and a wedding cake between floors.', 'highStreet', [hold('highStreet', 1, 'Work the winch', 'Bring the lift down'), rescue('highStreet', 3, 'Help them out')]),
  side('rescue', 2, 'The Slow Landslip', 'The quay is moving a finger-width an hour.', 'quay', [hold('quay', 3, 'Drive the pin', 'Pin the quay'), rescue('quay', 3, 'Clear the workers')]),
  side('rescue', 2, 'Snow Globe', 'A burst steam main has filled the square with fog.', 'opera', [rescue('opera', 5, 'Lead people out of the steam', 140)]),
  side('rescue', 3, 'Upper Floors Only', 'Greywater families are living above the water line.', 'boardwalk', [rescue('boardwalk', 5, 'Take supplies to the upper floors')]),
  side('rescue', 3, 'The Night Ward', 'The hospital generator has coughed its last.', 'hospital', [hold('hospital', 3, 'Crank the generator', 'Get the lights back'), rescue('hospital', 2, 'Move the ward')]),
  side('crime', 1, 'Five-Finger Tram', 'Pickpockets working the tramworks queue.', 'tramworks', [fight('tramworks', [['scrapper', 'scrapper', 'scrapper']], 'Stop the pickpockets')]),
  side('crime', 1, 'Cold Bread', "Somebody has stolen the bakery's only van.", 'market', [chase('market', 80, 'Get the bread van back')], 'Free bread. For life. It is a lot of bread.'),
  side('crime', 1, 'The Copper Thieves', 'They are pulling the cable out of the ground.', 'yard', [fight('yard', [['scrapper', 'hauler'], ['scrapper', 'scrapper', 'slinger']], 'Protect the cable')]),
  side('crime', 2, 'Bank Holiday', 'The alarm is a formality at this point.', 'highStreet', [fight('highStreet', [['greycoat', 'scrapper', 'slinger'], ['hauler', 'greycoat']], 'Break up the robbery'), chase('highStreet', 80, 'Stop the getaway van')]),
  side('crime', 2, 'Borrowed Uniforms', 'Those are not Harbour Watch officers.', 'watch', [clues('watch', 'Look into it', 'A badge made from a jam lid', 'A van with two number plates'), fight('watch', [['greycoat', 'greycoat', 'slinger']], 'Confront the impostors')]),
  side('crime', 2, 'Protection Money', 'The stallholders have stopped sleeping.', 'market', [fight('market', [['scrapper', 'slinger', 'scrapper'], ['hauler', 'spark']], 'Send the collectors home')]),
  side('crime', 3, 'Storm Prices', 'Selling sandbags for a month\'s wages.', 'greyStreet', [fight('greyStreet', [['scrapper', 'greycoat', 'hauler']], 'Shut the racket down'), hold('greyStreet', 2, 'Hand out sandbags', 'Give the sandbags away')]),
  side('crime', 3, 'Ward of Court', 'They want a witness. She wants her crossword finished.', 'hospital', [fight('hospital', [['greycoat', 'spark'], ['greycoat', 'greycoat', 'slinger'], ['hauler', 'spark']], 'Protect the witness')]),
  side('sol', 1, 'Sounding Line', 'Sol needs depth readings from somebody who can stand on a crane.', 'mapDoor', [clues('quay', 'Take three soundings at the quay', 'Four metres twenty', 'Four metres and falling', 'No bottom at all'), clues('bridge', 'Check the weir', 'A mark painted over')]),
  side('sol', 1, 'Off the Record', 'A crane operator will talk to a friendly face. Not at work.', 'quay', [clues('quay', 'Hear her out', '"They loaded at night, no lights."', '"The boss had a lovely voice."', '"He said thank you. They never say thank you."')]),
  side('sol', 2, 'Paper Trail', 'Someone is burning tide tables behind the school.', 'school', [stealth('school', 3, 'Take the guards down quietly'), clues('school', 'Rescue the pages', 'March, scorched', 'October, legible')]),
  side('sol', 2, 'The Lighthouse Clock', 'It has been three minutes slow since the year your mother died.', 'light', [clues('light', 'Look inside the clock', 'A folded note: "R. was right"', 'A second hand, bent on purpose')]),
  side('sol', 3, 'Escort the Printer', 'One printing press. One handcart. Many hills.', 'ferry', [fight('ferry', [['greycoat', 'greycoat', 'spark'], ['slinger', 'hauler']], 'Protect the press'), hold('ferry', 1, 'Lash the press down', 'Get it aboard')]),
  side('sol', 4, 'Every Name', 'Sol is writing down everyone who was in Greywater that night.', 'boardwalk', [clues('boardwalk', 'Collect the names', 'The Adlers, all five', 'A man called Bear', 'Eleven Street, everyone out')]),
  side('kech', 1, 'Knots', 'She learned nine from a book. Four of them are real.', 'station', [hold('station', 3, 'Tie it properly', 'Practise with Kech')]),
  side('kech', 2, 'The Long Way Down', 'How to fall, in three easy lessons.', 'bankRoof', [rings('bankRoof', 'terraceStreet', 8, 70, 'Show Kech how to come down')]),
  side('kech', 2, 'Two on One', 'She has been practising. It shows.', 'yard', [fight('yard', [['scrapper', 'scrapper', 'scrapper'], ['hauler', 'greycoat', 'slinger']], 'Fight beside Kech', true)]),
  side('kech', 3, 'Somebody\'s Dog', 'It is always somebody\'s dog.', 'greyStreet', [clues('greyStreet', 'Follow the barking', 'A chewed boot', 'A second chewed boot'), rescue('greyStreet', 1, 'Rescue the dog. And its owner')]),
  side('kech', 4, 'Rematch', 'She has been waiting for this since Act One.', 'scholarRoof', [rings('scholarRoof', 'marketRoof', 11, 85, 'Beat Kech. If you can', true)]),
  side('swing', 1, 'Terrace Run', 'Low roofs, tight corners.', 'loftRoof', [rings('loftRoof', 'marketRoof', 9, 62)]),
  side('swing', 1, 'Under the Light', 'Two laps of the tallest tower in the city.', 'highRoof', [rings('highRoof', 'bankRoof', 10, 62)]),
  side('swing', 2, 'Crane Alley', 'Nothing to hold but cranes.', 'harbourRoof', [rings('harbourRoof', 'yard', 9, 58)]),
  side('swing', 2, 'Over the Water', 'The canal has no anchors. Bring a kite.', 'marketRoof', [rings('marketRoof', 'greyRoof', 8, 48)]),
  side('swing', 3, 'The Whole City', 'North wall to sea wall.', 'nestRoof', [rings('nestRoof', 'barrage', 18, 125)]),
  side('combat', 1, 'Yard Rules', 'Three waves. No referee.', 'yard', [fight('yard', [['scrapper', 'scrapper', 'scrapper'], ['scrapper', 'slinger', 'slinger'], ['hauler', 'scrapper', 'scrapper']], 'Beat three waves')]),
  side('combat', 2, 'Heavy Weather', 'Haulers only.', 'tramworks', [fight('tramworks', [['hauler', 'hauler'], ['hauler', 'hauler', 'hauler']], 'Beat the haulers')]),
  side('combat', 3, 'Live Wires', 'Mind the sparks.', 'opera', [fight('opera', [['spark', 'spark'], ['spark', 'slinger', 'spark'], ['spark', 'spark', 'spark', 'hauler']], 'Ground them')]),
  side('combat', 4, 'Everyone He Hired', 'Four waves of professionals.', 'basin', [fight('basin', [['greycoat', 'greycoat', 'greycoat'], ['spark', 'greycoat', 'slinger'], ['hauler', 'hauler', 'spark'], ['greycoat', 'greycoat', 'spark', 'spark']], 'Outlast them')]),
  side('stealth', 1, 'Lights Out at the Quay', 'Five lookouts. No noise.', 'quay', [stealth('quay', 5, 'Take down every lookout')]),
  side('stealth', 2, 'Reading Room', 'Quiet, please.', 'scholarStreet', [stealth('scholarStreet', 5, 'Take down every guard')]),
  side('stealth', 3, 'Greycoat Weather', 'They are looking up now. Look further up.', 'basin', [stealth('basin', 6, 'Take down every Greycoat')]),
  side('rush', 1, 'Rush Hour', 'Eight people, ninety seconds.', 'park', [rescue('park', 6, 'Reach everyone in time', 90)]),
  side('rush', 2, 'High Water Drill', 'The Lifeboat Station is timing you.', 'station', [rescue('station', 6, 'Reach everyone in time', 80), hold('station', 2, 'Coil the line', 'Finish the drill')]),
  side('rush', 3, 'Double Shift', 'Bridge, then basin, no break.', 'bridge', [rescue('bridge', 4, 'Clear the bridge', 70), rescue('basin', 4, 'Clear the basin', 100)]),
];

// ---------------------------------------------------------------------------- skills

export interface Skill { id: string; tree: 'combat' | 'traversal' | 'hero'; name: string; text: string; cost: number; need?: string }
const sk = (tree: Skill['tree'], id: string, name: string, text: string, cost = 1, need?: string): Skill => ({ id, tree, name, text, cost, need });
export const SKILLS: Skill[] = [
  sk('combat', 'heavy', 'Haymaker', 'Your fourth hit in a row lands twice as hard.'),
  sk('combat', 'window', 'Quick Hands', 'A wider window for perfect dodges.'),
  sk('combat', 'counter', 'Turn the Tide', 'Striking just after a perfect dodge counters for triple damage.', 1, 'window'),
  sk('combat', 'snare', 'Double Hitch', 'Two snare lines bind a foe instead of three.', 1, 'heavy'),
  sk('combat', 'air', 'Undertow', 'Air strikes pull nearby foes up with you.', 2, 'heavy'),
  sk('combat', 'finish', 'Last Orders', 'Finishers need half as much focus.', 2, 'counter'),
  sk('traversal', 'reel', 'Tight Reel', 'Swing faster.'),
  sk('traversal', 'release', 'Clean Hands', 'Clean releases throw you further.', 1, 'reel'),
  sk('traversal', 'kite', 'Trimmed Kite', 'The kite sinks more slowly.'),
  sk('traversal', 'zip', 'Short Splice', 'Zips pull harder.', 1, 'reel'),
  sk('traversal', 'legs', 'Tram Legs', 'Run and climb faster.', 1),
  sk('traversal', 'show', 'Showing Off', 'Air tricks earn double focus and experience.', 2, 'kite'),
  sk('hero', 'aid', 'First Aid', 'Rescues are twice as quick.'),
  sk('hero', 'heart', 'Second Wind', 'More health.', 1),
  sk('hero', 'sense', 'Weather Sense', 'Sounding pulses reach much further and show collectibles.', 1),
  sk('hero', 'mend', 'Patch Up', 'Healing costs less focus.', 1, 'heart'),
  sk('hero', 'storm', 'Storm Call', 'Your burst ability hits a wider ring.', 2, 'mend'),
  sk('hero', 'voice', 'Calm Voice', 'Rescues restore health and earn extra reputation.', 2, 'aid'),
];

// ---------------------------------------------------------------------------- coats

export interface Coat { id: string; name: string; text: string; body: number; trim: number; leg: number; glow: number; metal: number; tail: number; plate: boolean; hood: boolean; need: string }
export const COATS: Coat[] = [
  { id: 'oilskin', name: 'The Oilskin', text: "Ruth Calloway's lifeboat coat, let out at the shoulders.", body: 0xf2b21b, trim: 0xf3efe2, leg: 0x22343a, glow: 0x5fe0d2, metal: 0, tail: 1, plate: false, hood: true, need: '' },
  { id: 'tram', name: 'Tramways Issue', text: 'Work overalls. Regulation pockets.', body: 0x2f6f73, trim: 0xe07a3a, leg: 0x2a4a50, glow: 0xffd27a, metal: 0, tail: 0.4, plate: false, hood: false, need: 'level:3' },
  { id: 'fog', name: 'Fog Coat', text: 'Lookouts notice you more slowly.', body: 0x6f7f86, trim: 0x4b575d, leg: 0x3a4449, glow: 0xb8c8cc, metal: 0, tail: 1.2, plate: false, hood: true, need: 'side:s37' },
  { id: 'diver', name: 'Deep Diver', text: 'Brass and canvas. Takes a beating.', body: 0xa9824a, trim: 0x5d4630, leg: 0x7d6a4c, glow: 0xffb347, metal: 0.7, tail: 0.3, plate: true, hood: true, need: 'mission:6' },
  { id: 'regatta', name: 'Regatta', text: 'Won in a race against a sixteen-year-old. She was seventeen.', body: 0xf3efe2, trim: 0xe5533d, leg: 0x24566b, glow: 0xffffff, metal: 0, tail: 0.6, plate: false, hood: false, need: 'side:s28' },
  { id: 'lantern', name: 'Lantern Festival', text: 'Hand-stitched by the Kite Market. Glows in the dark.', body: 0xd1495b, trim: 0xffc857, leg: 0x3b1f3a, glow: 0xffa53a, metal: 0.1, tail: 1.5, plate: false, hood: true, need: 'found:10' },
  { id: 'warden', name: 'Storm Warden', text: 'Dark blue, silver braid. The city paid for it with a whip-round.', body: 0x1f3b5c, trim: 0xc9d3d8, leg: 0x15242f, glow: 0x9fe8ff, metal: 0.3, tail: 1.4, plate: true, hood: true, need: 'rank:3' },
  { id: 'chart', name: "Cartographer's Gift", text: 'Lined with an old chart of the bay. Sol did the hems.', body: 0xe9ddc2, trim: 0x2f6a6c, leg: 0x3d5a5c, glow: 0xff8f6b, metal: 0, tail: 1.2, plate: false, hood: true, need: 'love:4' },
  { id: 'second', name: 'The Third Draft', text: 'Kech made you one. It has too many buckles.', body: 0x7a4bb0, trim: 0xb8e04a, leg: 0x2c2440, glow: 0xb8e04a, metal: 0.2, tail: 0.8, plate: true, hood: false, need: 'side:s27' },
  { id: 'morning', name: 'Morning Tide', text: 'For whoever sees it through to daylight.', body: 0xffd9c2, trim: 0xf08a7a, leg: 0x4a6a7a, glow: 0xfff0c0, metal: 0.15, tail: 1.6, plate: false, hood: true, need: 'finish' },
];
export const ACCENTS = [0, 0xe5533d, 0x2aa7a0, 0xf3efe2, 0x22343a, 0xb8e04a];
export const CIVVIES = [
  { name: 'Work jumper', top: 0x3f6d6e, leg: 0x4a4238 }, { name: 'Sunday shirt', top: 0xf0e6d2, leg: 0x2c3e50 }, { name: 'Rust cardigan', top: 0xb4532f, leg: 0x35424a }, { name: "Pa's old gansey", top: 0x27405a, leg: 0x5a5148 },
];

// ---------------------------------------------------------------------------- dates

export interface DateDef { id: string; name: string; at: string; hour: number; need: number; invite: string; lines: Line[] }
const S = 'sol' as const;
const I = 'idris' as const;
export const DATES: DateDef[] = [
  { id: 'd1', name: 'Coffee on the boardwalk', at: 'ferry', hour: 10, need: 0, invite: 'The kiosk by the ferry has real coffee today. Come before it stops being real?', lines: [
    { who: S, shot: 'wide', mood: 'happy', text: 'Two coffees. One has a boat drawn in the foam. It was supposed to be a heart. I like the boat better.' },
    { who: I, shot: 'two', text: 'What do you want to talk about?', choice: [
      { text: 'Tell me about the first map you ever made.', fx: { love: 4 }, reply: [{ who: S, mood: 'happy', shot: 'close', text: 'My grandmother\'s flat. I was six. I marked the biscuit tin with a cross and got caught within the hour.' }] },
      { text: 'Is the north channel still shifting?', fx: { love: 2 }, reply: [{ who: S, mood: 'wry', shot: 'close', text: 'Shop talk! Yes. It is. Thank you for asking. It is awful.' }] },
      { text: 'I keep listening for sirens. Sorry.', fx: { love: 0 }, reply: [{ who: S, mood: 'calm', shot: 'close', text: 'I know. You do a thing with your head, like a dog. Drink your boat.' }] },
    ] },
    { who: S, shot: 'over', mood: 'happy', text: 'Skipping stones. Best of three. The loser buys pastries.', game: { label: 'Skip the stone', rounds: 3 } },
    { who: S, shot: 'two', mood: 'happy', text: 'Same time next week. I am writing it down in ink.' },
  ] },
  { id: 'd2', name: 'Noodles, properly', at: 'noodles', hour: 19, need: 0, invite: 'Dinner. A whole one. With a middle AND an end.', lines: [
    { who: S, shot: 'wide', mood: 'wry', text: 'They have given us the table by the window. They think you are my cousin from the islands who faints.' },
    { who: S, shot: 'close', text: 'Quick test. What did I order the night we met?', choice: [
      { text: 'Clams. You were allergic. You ordered them anyway.', right: true, fx: { love: 6 }, reply: [{ who: S, mood: 'happy', text: 'And you carried me to the hospital in a tablecloth. Correct. Full marks.' }] },
      { text: 'Soup?', fx: { love: 0 }, reply: [{ who: S, mood: 'wry', text: 'Clams, Idris. I nearly died. It was very romantic.' }] },
      { text: 'I remember your coat. Red, with one odd button.', fx: { love: 5 }, reply: [{ who: S, mood: 'happy', text: 'That is not what I asked. That is better.' }] },
    ] },
    { who: I, shot: 'over', mood: 'happy', text: 'I can fold these dumplings. Watch.', game: { label: 'Fold the dumpling', rounds: 3 } },
    { who: S, shot: 'close', mood: 'happy', text: 'That one looks like Perpetua Lunt.' },
  ] },
  { id: 'd3', name: 'Kites in Lantern Park', at: 'park', hour: 15, need: 1, invite: 'There is wind, there is a park, and I have built a kite that looks like your grandfather.', lines: [
    { who: S, shot: 'wide', mood: 'happy', text: 'Hold the string. Not like a rope. Like you are asking it something.' },
    { who: I, shot: 'over', mood: 'happy', text: 'I do this for a living.', game: { label: 'Catch the gust', rounds: 3 } },
    { who: S, shot: 'close', mood: 'calm', text: 'Do you ever think about stopping?', choice: [
      { text: 'Every time I hurt. Never when I am needed.', fx: { love: 4 }, reply: [{ who: S, mood: 'calm', text: 'That is honest. I do not love it. I love that it is honest.' }] },
      { text: 'I think about sharing it. Kech. Others.', fx: { love: 6 }, reply: [{ who: S, mood: 'happy', text: 'A whole crew. With days off. Imagine.' }] },
      { text: 'Let us not do this today.', fx: { love: -2 }, reply: [{ who: S, mood: 'sad', text: 'All right. Look at the kite, then.' }] },
    ] },
  ] },
  { id: 'd4', name: 'The Lyra picture house', at: 'cinema', hour: 20, need: 2, invite: 'The Lyra is showing something very old and very sad. I have two tickets and one handkerchief.', lines: [
    { who: S, shot: 'wide', mood: 'happy', text: 'The projector is older than the wall. If it catches fire you are to finish your popcorn first.' },
    { who: S, shot: 'close', mood: 'calm', text: 'She waits for him on the pier all winter. Is that love or a failure to make other plans?', choice: [
      { text: 'Love. But he should have written.', fx: { love: 5 }, reply: [{ who: S, mood: 'happy', text: 'He should have WRITTEN. Thank you. Somebody shushed me when I said that.' }] },
      { text: 'She should have taken the boat.', fx: { love: 4 }, reply: [{ who: S, mood: 'wry', text: 'I would have taken the boat.' }] },
      { text: '(You have fallen asleep.)', fx: { love: 1 }, reply: [{ who: S, mood: 'happy', text: 'You snored through the drowning. It was quite tender.' }] },
    ] },
    { who: S, shot: 'two', mood: 'happy', text: 'Stay for the credits. I like to know who built things.' },
  ] },
  { id: 'd5', name: 'The roof garden', at: 'loftRoof', hour: 21, need: 3, invite: 'Your roof. Blankets. I have borrowed a telescope from somebody who does not know yet.', lines: [
    { who: S, shot: 'wide', mood: 'calm', text: 'You can see the whole chart from here. There is my landing. There is your terrible chimney.' },
    { who: S, shot: 'over', mood: 'happy', text: 'Find me the harbour star. Turn it slowly.', game: { label: 'Focus the telescope', rounds: 3 } },
    { who: S, shot: 'close', mood: 'calm', text: 'What did you want to be, before all this?', choice: [
      { text: 'Dry.', fx: { love: 4 }, reply: [{ who: S, mood: 'happy', text: 'Ha! In this city? Ambitious.' }] },
      { text: 'Like her. My mother.', fx: { love: 7 }, reply: [{ who: S, mood: 'calm', text: 'I think you managed it. I think she would say you need a haircut.' }] },
      { text: 'This. Up here. With you.', fx: { love: 6 }, reply: [{ who: S, mood: 'happy', text: 'That is outrageous. Say it again.' }] },
    ] },
  ] },
  { id: 'd6', name: 'Top of the Meridian Light', at: 'light', hour: 6.3, need: 4, invite: 'Sunrise. The very top. I will take the stairs like a civilised person; you may show off.', lines: [
    { who: S, shot: 'crane', mood: 'happy', text: 'Eight hundred and twelve steps. I counted. I regret counting.' },
    { who: S, shot: 'close', mood: 'calm', text: 'I have mapped every street down there. This is the only place I never drew, because I wanted to show it to you first.', choice: [
      { text: 'Then let us not draw it. Keep one place just ours.', fx: { love: 8 }, reply: [{ who: S, mood: 'happy', text: 'A cartographer with a secret. I like that very much.' }] },
      { text: 'Draw it. Put both our names on it.', fx: { love: 8 }, reply: [{ who: S, mood: 'happy', text: 'In ink?' }, { who: I, mood: 'happy', text: 'In ink.' }] },
    ] },
    { who: 'narrator', shot: 'crane', text: 'The sun came up over the wall, as it had every day, whether or not anybody climbed up to look.' },
  ] },
];

/** Short calls from the phone's contact list. */
export const CALLS: Record<string, { name: string; lines: Line[][] }> = {
  sol: { name: 'Sol', lines: [
    [{ who: S, mood: 'happy', text: 'Halfway across with nineteen passengers and a goat. Talk to me.', choice: [{ text: 'What is the goat called?', fx: { love: 2 }, reply: [{ who: S, mood: 'happy', text: 'Ticket Inspector. Obviously.' }] }, { text: 'Just wanted to hear your voice.', fx: { love: 3 }, reply: [{ who: S, mood: 'calm', text: 'Well. Here it is.' }] }] }],
    [{ who: S, mood: 'calm', text: 'I found a street today that is only a street at low tide. Six hours old, twice a day.', choice: [{ text: 'Name it after yourself.', fx: { love: 3 }, reply: [{ who: S, mood: 'happy', text: 'Ibarra Mews. Very damp. Very exclusive.' }] }, { text: 'Is it safe to walk on?', fx: { love: 2 }, reply: [{ who: S, mood: 'wry', text: 'For six hours, yes.' }] }] }],
  ] },
  kech: { name: 'Kech', lines: [[{ who: 'kech', mood: 'happy', text: 'I am on a roof. Do not ask which roof. It is going fine. What does it mean when a gutter makes a creaking noise?' }, { who: I, mood: 'wry', text: 'It means get off the gutter.' }], [{ who: 'kech', mood: 'calm', text: 'Did you eat? Pa told me to ask. Pa is standing right next to me. He is nodding.' }]] },
  pa: { name: 'Pa', lines: [[{ who: 'pa', mood: 'happy', text: 'Admiral has laid an egg. We have had to rethink a number of things.' }], [{ who: 'pa', mood: 'calm', text: 'Your mother used to ring me from the top of the Light. Said the reception was good. It was not. She just liked it up there.' }]] },
};

export const MESSAGES: Record<number, [string, string][]> = {
  0: [['Sol', 'NOODLES. NINE. I have drawn you a map to a place you go every week.'], ['Pa', 'Wear a scarf under that hood. Your grandad']],
  1: [['Sol', 'Heard about the tram. Three people are alive this morning. Eat something.'], ['Kech', 'hi this is nkechi abara from the lifeboat station. I got your number from your grandfather. it is not weird']],
  2: [['Pa', 'The cadet wants to meet you. I said you were shy.'], ['Tramworks', 'SHIFT NOTICE: Calloway, I. absent again. Please see supervisor.']],
  3: [['Kech', 'that was the best day of my life and also my knee is the size of a melon'], ['Ansel', 'Good work this week, son. Do sleep.']],
  4: [['Sol', 'I need your eyes on a chart. Your actual eyes. In person.'], ['Pa', 'Ansel came by with a cake. Nice of him.']],
  5: [['Sol', 'Thinking about those initials. Are you all right?'], ['Tramworks', 'FINAL SHIFT NOTICE. This is the fourth final shift notice.']],
  6: [['Kech', 'I have opinions about how you handled the opera. good ones mostly'], ['Pa', 'Every window in our street has gone. Pigeons furious.']],
  7: [['Kech', 'my hands stopped shaking. took two hours and a sandwich'], ['Ansel', 'Quiet night. I will leave the channel open for you.']],
  8: [['Unknown', 'It is Magpie. For what it is worth I liked your landing.'], ['Sol', 'Where are you? Your line is dead. Idris?']],
  9: [['Sol', 'I love you. Turn the crank. Go.'], ['Kech', 'pump station map attached. I drew a skull where I think you will get hurt']],
  10: [['Pa', 'Station is full of wet children and one very wet teacher. All accounted for.'], ['Sol', 'Someone at Dray signs for the wall guards. Look upstairs.']],
  11: [['Sol', "I read your mother's report twice. She writes like you talk."], ['Kech', 'moving mum upstairs tonight. just in case']],
  12: [['Pa', 'I am at the station. I am all right. Come when you can. No rush.'], ['Sol', 'It was not you. I will say it as often as you need.']],
  13: [['Kech', 'finished it. come to the roof. do not bring a fire extinguisher. actually do'], ['Henrike Dray', 'I am told you like soup. A lorry is on its way.']],
  14: [['Sol', 'Pages copied. Boat fuelled. Hands steady. Mostly.'], ['Pa', 'Proud of you. Do not make a fuss about it.']],
  15: [['Sol', 'Whatever he says up there, remember you do not owe him an answer.'], ['Magpie', 'He has the tower lit up like a birthday. East side is the blind side. You are welcome.']],
  16: [['Kech', 'forty cadets. forty scarves. ready'], ['Sol', 'High ground marked. Go and be loud.']],
  17: [['Sol', 'Hill is filling up. There are SO many cats.'], ['Pa', 'Got my old jacket on. Fits. Mostly.']],
  18: [['Pa', 'She would be up there with you. She is, I think.'], ['Sol', 'I have the boat under the east gate. Do not argue.']],
  19: [['Sol', 'Come home.'], ['Kech', 'WE DID IT. all caps. first time ever']],
  20: [['Sol', 'Still here. Still have the good blanket.'], ['Kech', 'tram four again. your turn']],
};

export const REVIEWS: string[][] = [
  ['Perpetua Lunt: "A person in a raincoat. One waits to be persuaded."', 'Lunt: "The volunteer remains, chiefly, a rumour in yellow."'],
  ['Lunt: "Rough edges. Real nerve. I shall attend again."', 'Lunt: "Our Halyard is finding an audience."'],
  ['Lunt: "Four stars. I stood up. I did not intend to stand up."', 'Lunt: "Children are wearing yellow. Tailors report a shortage."'],
  ['Lunt: "One does not review the lighthouse. One is simply glad it is lit."', 'Lunt: "A commanding season. No notes."'],
  ['Lunt: "I have run out of stars. Send more stars."', 'Lunt: "The city sleeps with its windows open. I shall leave it there."'],
];
export const LOW_REVIEWS = ['Lunt: "A call went unanswered tonight. Where was he?"', 'Lunt: "The second act sags."'];
export const CHEERS = [['Who is that?', 'Nice coat.', 'Is he allowed up there?'], ['Oh, it is him!', 'Morning, Halyard!', 'Mind the washing!'], ['Halyard! Up here!', 'You got my brother out!', 'Go on, son!'], ['Three cheers for the line!', 'Bless you, Halyard!', 'My kid has your poster!'], ['That is our Halyard!', 'Free noodles! For life!', 'We love you!']];

export const FINDS = {
  bottle: { name: 'Messages in bottles', n: 24, notes: ['"If found: I was right about the boat."', '"Day 9. Still no rescue. Can see my house."', '"Dear sea, stop it."', '"R.C. tested this line to 400 kg. It held."', '"Marry me? Tick one."', '"Recipe for eel. Do not."', '"The gulls know."', '"Third bottle this week. Please write back."'] },
  plaque: { name: 'City plaques', n: 12, notes: ['Here the first sluice was opened, and at once closed.', 'On this spot the Great Tram Dispute was settled by a pie.', 'Ruth Calloway, lifeboat engineer, tested her lines here.', 'High water, the winter of the two storms.', 'The oldest door in Port Meridian. Please stop opening it.', 'Site of the first Lantern Festival, rained off.'] },
  photo: { name: 'Photograph spots', n: 10, notes: [] as string[] },
} as const;

export const ACHIEVEMENTS: { id: string; name: string; text: string }[] = [
  { id: 'first', name: 'First Light', text: 'Finish the first night shift.' }, { id: 'swing500', name: 'Frequent Flyer', text: 'Throw 500 lines.' }, { id: 'ko100', name: 'Crowd Control', text: 'Knock out 100 foes.' }, { id: 'save50', name: 'All Hands', text: 'Rescue 50 people.' }, { id: 'dates', name: 'In Ink', text: 'Go on every date.' }, { id: 'rank4', name: "The City's Own", text: 'Reach the highest Hero Rank.' }, { id: 'love4', name: 'Safe Harbour', text: 'Reach Deep Connection with Sol.' }, { id: 'sides', name: 'Odd Jobs', text: 'Finish every side activity.' }, { id: 'finds', name: 'Beachcomber', text: 'Find every collectible.' }, { id: 'finish', name: 'Morning Tide', text: 'Finish the story.' }, { id: 'tricks', name: 'Unnecessary', text: 'Land 100 air tricks.' }, { id: 'plus', name: 'Second Tide', text: 'Start New Game Plus.' },
];
