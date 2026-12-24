/** Everything that is saved: progress, reputation, the relationship with Sol, skills, coats. */
import type { Effects, Mission, Side } from '../content/types';

export const SAVE_VERSION = 1;
export const RANKS = ['Unknown Hand', 'Harbour Hand', 'Lineholder', 'Storm Warden', "The City's Own"];
export const RANK_AT = [0, 120, 320, 620, 1000];
export const LOVE = ['Distance', 'Complicated', 'Growing Closer', 'Strong Relationship', 'Deep Connection'];
export const LOVE_AT = [0, 20, 42, 65, 85];

export interface Invite { date: string; until: number; asked: boolean }
export interface GameState {
  version: number;
  mission: number; step: number;
  finished: boolean; ngPlus: number;
  xp: number; level: number; points: number; skills: string[];
  rank: number; love: number;
  flags: string[];
  sides: string[]; found: string[]; dates: string[]; achievements: string[];
  suit: string; accent: number; civvies: number;
  health: number; focus: number;
  /** Hours, 0..24. */
  clock: number; day: number;
  /** Seconds of play. */
  time: number; lastSol: number; invite: Invite | null;
  messages: { from: string; text: string; read: boolean }[];
  news: string[];
  stats: { swings: number; ko: number; saved: number; photos: number; distance: number; tricks: number; crimes: number };
  pos: [number, number, number];
}

export function newState(): GameState {
  return {
    version: SAVE_VERSION, mission: 0, step: 0, finished: false, ngPlus: 0, xp: 0, level: 1, points: 0, skills: [], rank: 0, love: 45,
    flags: [], sides: [], found: [], dates: [], achievements: [], suit: 'oilskin', accent: 0, civvies: 0, health: 100, focus: 0,
    clock: 6.2, day: 1, time: 0, lastSol: 0, invite: null, messages: [], news: [],
    stats: { swings: 0, ko: 0, saved: 0, photos: 0, distance: 0, tricks: 0, crimes: 0 }, pos: [0, 0, 0],
  };
}

const band = (v: number, at: number[]) => { let i = 0; while (i + 1 < at.length && v >= at[i + 1]!) i++; return i; };
export const rankLevel = (s: GameState) => band(s.rank, RANK_AT);
export const loveLevel = (s: GameState) => band(s.love, LOVE_AT);
export const xpFor = (level: number) => 300 + level * 180;
export const has = (s: GameState, flag: string) => (flag.startsWith('!') ? !s.flags.includes(flag.slice(1)) : s.flags.includes(flag));

export function addXp(s: GameState, n: number): number {
  s.xp += Math.round(n);
  let ups = 0;
  while (s.xp >= xpFor(s.level) && s.level < 40) { s.xp -= xpFor(s.level); s.level++; s.points++; ups++; }
  return ups;
}
export function addRank(s: GameState, n: number): void { s.rank = Math.max(0, Math.min(1200, s.rank + n)); }
export function addLove(s: GameState, n: number): void {
  s.love = Math.max(0, Math.min(100, s.love + n));
  if (n > 0) s.lastSol = s.time;
}
export function apply(s: GameState, fx?: Effects): number {
  if (!fx) return 0;
  if (fx.love) addLove(s, fx.love);
  if (fx.rank) addRank(s, fx.rank);
  if (fx.flag && !s.flags.includes(fx.flag)) s.flags.push(fx.flag);
  return fx.xp ? addXp(s, fx.xp) : 0;
}

export function finishMission(s: GameState, m: Mission, total: number): number {
  s.mission = Math.min(total, s.mission + 1);
  s.step = 0;
  if (s.mission >= total) s.finished = true;
  addRank(s, m.rank);
  if (m.love) addLove(s, m.love);
  return addXp(s, m.xp);
}
export function finishSide(s: GameState, m: Side): number {
  const first = !s.sides.includes(m.id);
  if (first) s.sides.push(m.id);
  addRank(s, first ? m.rank : Math.ceil(m.rank / 3));
  if (m.love && first) addLove(s, m.love);
  return addXp(s, first ? m.xp : m.xp / 3);
}

/**
 * Time passing in the relationship. Exploring costs nothing for a long while; only a date that was
 * accepted and then missed, or well over half an hour of silence, moves the meter down.
 */
export function relationshipTick(s: GameState): 'missed' | 'neglect' | null {
  if (s.invite && s.time > s.invite.until) {
    const accepted = s.invite.asked;
    s.invite = null;
    if (accepted) { addLove(s, -7); s.lastSol = s.time; return 'missed'; }
    return null;
  }
  if (s.time - s.lastSol > 2400) { s.lastSol = s.time - 1200; addLove(s, -2); return 'neglect'; }
  return null;
}

export type Ending = 'harbour' | 'keeper' | 'quiet' | 'tide';
/** The four endings: loved and trusted, trusted, loved, or neither. */
export function ending(s: GameState): Ending {
  const loved = loveLevel(s) >= 3;
  const trusted = rankLevel(s) >= 3;
  return loved && trusted ? 'harbour' : trusted ? 'keeper' : loved ? 'quiet' : 'tide';
}

export function newGamePlus(s: GameState): GameState {
  const n = newState();
  return { ...n, ngPlus: s.ngPlus + 1, level: s.level, xp: s.xp, points: s.points, skills: [...s.skills], suit: s.suit, accent: s.accent, achievements: [...s.achievements], found: [...s.found], stats: { ...s.stats }, flags: s.flags.filter((f) => f.startsWith('suit:')) };
}

/** Checks shape and clamps numbers, so a damaged or older save loads instead of crashing the game. */
export function restore(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.version !== 'number' || r.version > SAVE_VERSION) return null;
  const base = newState() as unknown as Record<string, unknown>;
  for (const k of Object.keys(base)) {
    const v = r[k];
    if (v === undefined) continue;
    if (k === 'invite') { base[k] = v && typeof v === 'object' ? v : null; continue; }
    if (typeof v !== typeof base[k] || Array.isArray(v) !== Array.isArray(base[k])) continue;
    if (typeof v === 'number' && !Number.isFinite(v)) continue;
    base[k] = k === 'stats' ? { ...(base[k] as object), ...(v as object) } : v;
  }
  const s = base as unknown as GameState;
  s.love = Math.max(0, Math.min(100, s.love));
  s.rank = Math.max(0, Math.min(1200, s.rank));
  s.health = Math.max(1, s.health);
  if (s.pos.length !== 3 || s.pos.some((n) => !Number.isFinite(n))) s.pos = [0, 0, 0];
  return s;
}

export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export interface SlotInfo { slot: string; when: number; state: GameState }
export const SLOTS = ['auto', '1', '2', '3'];

export class Saves {
  private readonly mem = new Map<string, string>();
  /** False when the browser refuses storage, so the menu can say so. */
  persistent = true;
  constructor(private readonly store: Store | null) { if (!store) this.persistent = false; }
  private get(k: string): string | null {
    if (this.mem.has(k)) return this.mem.get(k)!;
    try { return this.store?.getItem(k) ?? null; } catch { this.persistent = false; return null; }
  }
  private set(k: string, v: string): boolean {
    try { if (!this.store) throw new Error('no storage'); this.store.setItem(k, v); this.mem.delete(k); return true; } catch { this.persistent = false; this.mem.set(k, v); return false; }
  }
  save(slot: string, state: GameState): boolean { return this.set(`halyard:${slot}`, JSON.stringify({ when: Date.now(), state })); }
  load(slot: string): SlotInfo | null {
    const raw = this.get(`halyard:${slot}`);
    if (!raw) return null;
    try {
      const d = JSON.parse(raw) as { when: number; state: unknown };
      const state = restore(d.state);
      return state ? { slot, when: Number(d.when) || 0, state } : null;
    } catch { return null; }
  }
  list(): (SlotInfo | null)[] { return SLOTS.map((s) => this.load(s)); }
  latest(): SlotInfo | null { return this.list().filter((x): x is SlotInfo => !!x).sort((a, b) => b.when - a.when)[0] ?? null; }
  setting<T extends object>(d: T): T { try { return { ...d, ...(JSON.parse(this.get('halyard:settings') ?? '{}') as Partial<T>) }; } catch { return d; } }
  saveSettings(v: object): void { this.set('halyard:settings', JSON.stringify(v)); }
}
