import { describe, expect, it } from 'vitest';
import { City } from '../examples/halyard/sim/city';
import { ACTS, ENDINGS, MISSIONS, NAMES, SCENES } from '../examples/halyard/content/story';
import { ACHIEVEMENTS, COATS, DATES, MESSAGES, SIDES, SKILLS } from '../examples/halyard/content/activities';
import type { Line, Objective } from '../examples/halyard/content/types';
import * as S from '../examples/halyard/sim/state';

const city = new City();
const known = (at: string) => at in city.places || at in city.rooms;

function checkStep(o: Objective, where: string) {
  if (o.t === 'scene') return expect(SCENES[o.id], `${where}: scene ${o.id}`).toBeDefined();
  if (o.t === 'enter') return expect(city.doors.some((d) => d.room === o.room), `${where}: door to ${o.room}`).toBe(true);
  if ('at' in o) expect(known(o.at), `${where}: place ${o.at}`).toBe(true);
  if (o.t === 'rings') { expect(known(o.from)).toBe(true); expect(known(o.to)).toBe(true); }
  if (o.t === 'chase') expect(known(o.from), `${where}: ${o.from}`).toBe(true);
}
function checkLines(lines: Line[], where: string) {
  for (const l of lines) {
    expect(NAMES[l.who], `${where}: speaker`).toBeDefined();
    if (!l.choice && !l.game) expect(l.text.length, where).toBeGreaterThan(0);
    for (const c of l.choice ?? []) { expect(c.text.length).toBeGreaterThan(0); checkLines(c.reply ?? [], where); }
  }
}

describe('campaign content', () => {
  it('has five acts of four missions whose every reference resolves', () => {
    expect(MISSIONS).toHaveLength(20);
    for (let a = 1; a <= ACTS.length; a++) expect(MISSIONS.filter((m) => m.act === a)).toHaveLength(4);
    for (const m of MISSIONS) { expect(known(m.start), m.id).toBe(true); m.steps.forEach((s) => checkStep(s, m.id)); expect(MESSAGES[MISSIONS.indexOf(m)]).toBeDefined(); }
    expect(new Set(MISSIONS.flatMap((m) => m.steps).flatMap((s) => (s.t === 'boss' ? [s.boss] : []))).size).toBe(5);
  });
  it('has valid scenes, dates and endings, and plays every scene', () => {
    const used = new Set(MISSIONS.flatMap((m) => m.steps).flatMap((s) => (s.t === 'scene' ? [s.id] : [])));
    for (const [id, s] of Object.entries(SCENES)) { expect(used.has(id), `${id} is never played`).toBe(true); expect(known(s.at), id).toBe(true); checkLines(s.lines, id); }
    for (const d of DATES) { expect(known(d.at), d.id).toBe(true); checkLines(d.lines, d.id); }
    for (const e of Object.values(ENDINGS)) checkLines(e.lines, e.title);
  });
  it('has at least 40 distinct side activities', () => {
    expect(SIDES.length).toBeGreaterThanOrEqual(40);
    expect(new Set(SIDES.map((s) => s.title)).size).toBe(SIDES.length);
    for (const s of SIDES) { expect(known(s.start), s.title).toBe(true); s.steps.forEach((o) => checkStep(o, s.title)); }
  });
  it('only asks for skills and coat unlocks that exist', () => {
    for (const s of SKILLS) if (s.need) expect(SKILLS.find((o) => o.id === s.need && o.tree === s.tree), s.id).toBeDefined();
    const title: Record<string, string> = { fog: 'Lights Out at the Quay', regatta: 'Terrace Run', second: 'Rematch' };
    for (const c of COATS) if (c.need.startsWith('side:')) expect(SIDES.find((s) => s.id === c.need.slice(5))?.title, c.id).toBe(title[c.id]);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });
});

describe('progress', () => {
  it('reaches each of the four endings from play', () => {
    const s = S.newState();
    const at = (love: number, rank: number) => S.ending({ ...s, love, rank });
    expect([at(90, 900), at(20, 900), at(90, 100), at(20, 100)]).toEqual(['harbour', 'keeper', 'quiet', 'tide']);
    // The campaign alone, without side work or good choices, must not already decide everything.
    const c = S.newState();
    for (const m of MISSIONS) S.finishMission(c, m, MISSIONS.length);
    expect(c.finished).toBe(true);
    expect(S.rankLevel(c)).toBeGreaterThanOrEqual(2);
    expect(S.rankLevel(c)).toBeLessThan(4);
  });
  it('does not punish exploring, only a missed promise or long silence', () => {
    const s = S.newState();
    const { love, rank } = s;
    for (s.time = 0; s.time < 2300; s.time += 10) expect(S.relationshipTick(s)).toBeNull();
    expect([s.love, s.rank]).toEqual([love, rank]);
    s.lastSol = s.time;
    s.invite = { date: 'd1', until: s.time + 5, asked: false };
    s.time += 10;
    expect(S.relationshipTick(s)).toBeNull();
    s.invite = { date: 'd1', until: s.time + 5, asked: true };
    s.time += 10;
    expect(S.relationshipTick(s)).toBe('missed');
    expect(s.love).toBeLessThan(love);
  });
  it('round-trips saves, survives damage and works without storage', () => {
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    const saves = new S.Saves(store);
    const s = S.newState();
    S.apply(s, { love: 5, rank: 40, flag: 'promised', xp: 1000 });
    s.mission = 7;
    expect(saves.save('2', s)).toBe(true);
    expect(new S.Saves(store).load('2')!.state).toEqual(s);
    mem.set('halyard:3', '{broken');
    expect(saves.load('3')).toBeNull();
    const odd = S.restore({ version: 1, love: 'lots', rank: 9999, flags: 'x', pos: [1] })!;
    expect([odd.love, odd.rank, odd.flags, odd.pos]).toEqual([45, 1200, [], [0, 0, 0]]);
    const none = new S.Saves({ getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() {} });
    expect(none.save('1', s)).toBe(false);
    expect(none.load('1')!.state.mission).toBe(7);
    expect(none.persistent).toBe(false);
  });
  it('carries skills and coats into New Game Plus but restarts the story', () => {
    const s = { ...S.newState(), skills: ['reel'], mission: 20, finished: true, level: 9, love: 90 };
    const n = S.newGamePlus(s);
    expect([n.skills, n.level, n.mission, n.finished, n.ngPlus]).toEqual([['reel'], 9, 0, false, 1]);
  });
});
