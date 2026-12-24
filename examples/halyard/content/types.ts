export type CharId = 'idris' | 'sol' | 'kech' | 'pa' | 'lunt' | 'dray' | 'roe' | 'gantry' | 'choir' | 'magpie' | 'breakwater' | 'medic' | 'citizen' | 'narrator';
export type Mood = 'calm' | 'happy' | 'sad' | 'angry' | 'worried' | 'wry';
export type Shot = 'wide' | 'close' | 'over' | 'low' | 'two' | 'crane';

export interface Effects { love?: number; rank?: number; flag?: string; xp?: number }
export interface Choice { text: string; fx?: Effects; reply?: Line[]; right?: boolean }
export interface Line {
  who: CharId; text: string; mood?: Mood; shot?: Shot;
  choice?: Choice[];
  /** Only shown when the flag is set ("!flag" for unset). */
  when?: string;
  /** A small timing activity: stop the needle in the bright band. */
  game?: { label: string; rounds: number };
}
export interface SceneDef {
  /** A room id or a named place. */
  at: string;
  cast: CharId[];
  suited?: boolean;
  hour?: number;
  lines: Line[];
}

export type EnemyKind = 'scrapper' | 'hauler' | 'slinger' | 'greycoat' | 'spark';
export type BossId = 'gantry' | 'choir' | 'magpie' | 'breakwater' | 'barometer';

export type Objective =
  | { t: 'go'; at: string; text: string; r?: number; time?: number }
  | { t: 'rings'; from: string; to: string; n: number; text: string; time: number; rival?: boolean }
  | { t: 'fight'; at: string; waves: EnemyKind[][]; text: string; ally?: boolean; time?: number }
  | { t: 'stealth'; at: string; n: number; text: string }
  | { t: 'rescue'; at: string; n: number; text: string; time?: number }
  | { t: 'chase'; from: string; text: string; time: number }
  | { t: 'clues'; at: string; found: string[]; text: string }
  | { t: 'hold'; at: string; n: number; text: string; label: string; time?: number }
  | { t: 'enter'; room: string; text: string }
  | { t: 'leave'; text: string }
  | { t: 'scene'; id: string }
  | { t: 'boss'; boss: BossId; at: string; text: string };

export interface Mission {
  id: string; act: number; title: string; blurb: string; start: string;
  steps: Objective[];
  xp: number; rank: number; love?: number;
  weather?: Weather; hour?: number;
  suit?: string;
}
export type Weather = 'clear' | 'cloud' | 'rain' | 'fog' | 'storm';
export type SideKind = 'rescue' | 'crime' | 'sol' | 'kech' | 'swing' | 'combat' | 'stealth' | 'rush';
export interface Side { id: string; kind: SideKind; title: string; blurb: string; start: string; steps: Objective[]; xp: number; rank: number; love?: number; act: number; reward?: string }
