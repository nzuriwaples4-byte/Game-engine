export type Sex = 'f' | 'm';
export type Gender = Sex | 'x';
export type StatName = 'happy' | 'health' | 'smarts' | 'looks';
export type SkillName = 'music' | 'sport' | 'basketball' | 'acting' | 'writing';
export type Tone = 'good' | 'bad' | 'big';
export type Kind = 'mother' | 'father' | 'sibling' | 'friend' | 'partner' | 'ex' | 'child' | 'pet'
  | 'classmate' | 'teacher' | 'colleague' | 'boss';

/** Appearance, as indexes into the palettes in portrait.ts. */
export interface Look {
  skin: number;
  hair: number;
  style: number;
  shirt: number;
}

export interface Person {
  id: number;
  kind: Kind;
  first: string;
  surname: string;
  sex: Sex;
  age: number;
  alive: boolean;
  /** 0..100 */
  bond: number;
  look: Look;
  smarts: number;
  looks: number;
  /** Yearly income. */
  income: number;
  tie?: 'dating' | 'engaged' | 'married';
  /** Shares your home without being married. */
  livein?: boolean;
  prenup?: boolean;
  /** An ex who was once a partner, rather than a lapsed friend. */
  romance?: boolean;
  species?: 'dog' | 'cat';
  /** Partners only, 0..100. */
  trust?: number;
  spark?: number;
  /** You have asked what they are like. */
  known?: boolean;
  best?: boolean;
  degree?: boolean;
  /** Your age when you met. */
  met?: number;
  /** Lines from the journal that were about them. */
  memories?: { age: number; text: string }[];
}

export interface Job {
  career: string;
  rank: number;
  salary: number;
  perf: number;
  /** Years in the current rank. */
  years: number;
  employer: string;
  /** 0 short, 1 normal, 2 long. */
  hours?: 0 | 1 | 2;
  stress?: number;
  /** Your age when you started. */
  since?: number;
}

export interface PastJob {
  career: string;
  rank: number;
  employer: string;
  from: number;
  to: number;
}

export interface School {
  name: string;
  stage: 'primary' | 'secondary' | 'university';
  pop: number;
  conduct: number;
  /** 0 coast, 1 keep up, 2 work hard. */
  effort: 0 | 1 | 2;
  /** Index of the favourite subject, or -1. */
  focus: number;
  /** How far each subject is above or below the overall mark. */
  offsets: number[];
  clubs: { id: string; years: number; lead?: boolean }[];
}

export interface Opening {
  career: string;
  employer: string;
  salary: number;
}

export interface Asset {
  id: number;
  kind: 'home' | 'car';
  name: string;
  value: number;
  loan: number;
}

export interface Illness {
  id: string;
  years: number;
}

export interface Study {
  kind: 'university' | 'graduate';
  course: string;
  left: number;
  fee: number;
}

export interface Pending {
  id: string;
  person?: number;
  /** Someone the player has not met yet (a possible date). */
  stranger?: Person;
  /** For events in several steps: which question, how many so far, and the score. */
  n?: number;
  step?: number;
  score?: number;
  offer?: Opening;
}

export interface Hoops {
  team: 'school' | 'college' | null;
  seasons: number;
  /** Career points as a professional. */
  points: number;
  rings: number;
  /** Shots made out of five in this year's big game, or -1 if it was not played. */
  form: number;
}

export interface LogLine {
  text: string;
  tone?: Tone;
}

/** The whole state of one life. Plain JSON, so saving is just JSON.stringify. */
export interface Life {
  version: 1;
  first: string;
  surname: string;
  gender: Gender;
  country: string;
  city: string;
  birthYear: number;
  generation: number;
  age: number;
  stats: Record<StatName, number>;
  skills: Record<SkillName, number>;
  fame: number;
  look: Look;
  money: number;
  fund: number;
  studentLoan: number;
  /** Parents' savings, handed down when the last parent dies. */
  familyWealth: number;
  people: Person[];
  nextId: number;
  log: { age: number; lines: LogLine[] }[];
  grades: number;
  /** 0 none, 1 secondary school, 2 degree, 3 graduate degree. */
  education: 0 | 1 | 2 | 3;
  droppedOut: boolean;
  degrees: string[];
  study: Study | null;
  school?: School | null;
  cv?: PastJob[];
  job: Job | null;
  pension: number;
  yearsWorked: number;
  openings: Opening[];
  market: Asset[];
  assets: Asset[];
  illnesses: Illness[];
  prison: number;
  crimes: number;
  /** 0..100: how closely the police are looking at you. Only murder raises it. */
  heat: number;
  /** What you are on trial for. */
  charge: { name: string; years: number } | null;
  crew: { rank: number; respect: number } | null;
  hoops: Hoops;
  /** Counters: once-only events seen, grandchildren, countries lived in... */
  flags: Record<string, number>;
  /** Actions already taken this year. */
  did: Record<string, number>;
  pending: Pending[];
  death: { cause: string; ribbon: string } | null;
}
