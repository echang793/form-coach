import { backupDue, backupText, readBackup } from '../src/coach/backup';
import { describe, expect, it } from 'vitest';
import { reply } from '../src/coach/chat';
import { feedback } from '../src/coach/feedback';
import { AVOIDS, EMPTY, EQUIPS, GOALS, Goal, parseState, Profile, State, Workout } from '../src/coach/state';
import { Avoid, byId, Equip, LIBRARY } from '../src/coach/library';
import { addSwap, alternatives, nextSession, progress } from '../src/coach/planner';
import { bests, focusFor, newBests, restSeconds, thisWeek } from '../src/coach/records';
import { analyzeClip, combine } from '../src/engine/analyze';
import { FORM_LIST } from '../src/engine/forms';
import { synth } from '../src/engine/synth';

const profile: Profile = { name: 'Sam', goal: 'fitness', level: 1, days: 3, minutes: 30, equip: ['dumbbells'], avoid: [], enjoys: [], mains: [], tone: 'gentle', units: 'lb' };
const st = (p: Partial<Profile> = {}, s: Partial<State> = {}): State => ({ ...EMPTY, profile: { ...profile, ...p }, ...s });
const day = (n: number) => new Date(Date.UTC(2026, 11, n)).toISOString();
const w = (slot: number, d: number, id = 'goblet-squat', effort: 'easy' | 'ok' | 'hard' = 'ok', reps = 8, weight = 20): Workout =>
  ({ id: `w${d}`, date: day(d), title: 't', kind: 'strength', slot, exercises: [{ id, effort, sets: [{ reps, weight, done: true }, { reps, weight, done: true }] }] });
const check = (o: object, d: number) => { const r = analyzeClip(synth('squat', o), 'squat'); if (!r.ok) throw new Error(r.title); return combine('squat', [r], `a${d}`, day(d)); };

it('library ids are unique and form links exist', () => {
  expect(new Set(LIBRARY.map((e) => e.id)).size).toBe(LIBRARY.length);
  for (const f of FORM_LIST) { expect(byId(f.easier)).toBeTruthy(); expect(byId(f.harder)).toBeTruthy(); }
});

describe('planner', () => {
  it('never breaks equipment, avoid or paused rules, for every combination', () => {
    const equips = Object.keys(EQUIPS) as Equip[]; const avoids = Object.keys(AVOIDS) as Avoid[];
    let n = 0;
    for (const goal of Object.keys(GOALS) as Goal[]) for (let e = 0; e < 64; e += 3) for (let a = 0; a < 64; a++) for (const level of [1, 3] as const) for (let slot = 0; slot < 6; slot++) {
      const equip = equips.filter((_, i) => e & (1 << i)); const avoid = avoids.filter((_, i) => a & (1 << i));
      const s = st({ goal, equip, avoid, level, minutes: 60 }, { workouts: slot ? [w(slot - 1, 20)] : [], paused: { 'side-steps': day(1) } });
      const p = nextSession(s, Date.parse(day(22)));
      expect(p.items.length, JSON.stringify({ goal, equip, avoid, slot })).toBeGreaterThanOrEqual(3);
      expect(new Set(p.items.map((i) => i.ex.id)).size).toBe(p.items.length);
      for (const { ex } of p.items) { if (ex.id === 'side-steps' || (ex.equip ?? []).some((q) => !equip.includes(q)) || (ex.loads ?? []).some((q) => avoid.includes(q))) throw new Error(`${ex.id} not allowed`); n++; }
    }
    expect(n).toBeGreaterThan(10000);
  }, 30000);
  it('different people get different plans', () => {
    const ids = (p: Partial<Profile>) => nextSession(st(p)).items.map((i) => i.ex.id).join();
    expect(ids({ equip: ['gym'], goal: 'strength' })).not.toBe(ids({ equip: [], goal: 'mobility' }));
  });
  it('missed days do not stack and a long break eases in', () => {
    const s = st({}, { workouts: [w(0, 1)] });
    expect(nextSession(s, Date.parse(day(3))).slot).toBe(1); expect(nextSession(s, Date.parse(day(25))).slot).toBe(1);
    const t = st({ goal: 'muscle' }, { workouts: [w(0, 1)] });
    expect(nextSession(t, Date.parse(day(25))).items[0].sets).toBeLessThan(nextSession(t, Date.parse(day(3))).items[0].sets);
  });
  it('progresses only after two good sessions', () => {
    const ex = byId('goblet-squat')!;
    expect(progress(st({}, { workouts: [w(0, 1)] }), ex, null)).toMatchObject({ reps: 8, weight: 20 });
    expect(progress(st({}, { workouts: [w(0, 1), w(1, 3)] }), ex, null)).toMatchObject({ reps: 9, weight: 20 });
    expect(progress(st({}, { workouts: [w(0, 1, ex.id, 'ok', 12), w(1, 3, ex.id, 'easy', 12)] }), ex, null)).toMatchObject({ reps: 8, weight: 22.5 });
    expect(progress(st({}, { workouts: [w(0, 1), w(1, 3, ex.id, 'hard', 10)] }), ex, null)).toMatchObject({ reps: 9, weight: 20 });
    expect(progress(st({}, { workouts: [w(0, 1), w(1, 3, ex.id, 'hard')] }), ex, null)).toMatchObject({ reps: 8, weight: 17.5 });
    expect(progress(st({}, { workouts: [w(0, 1), w(1, 3)] }), ex, 'depth')).toMatchObject({ reps: 8, weight: 20 });
  });
  it('a repeated fault brings an easier version', () => {
    const s = st({ goal: 'muscle', level: 2 }, { analyses: [check({ range: 0 }, 1), check({ range: 0 }, 3)] });
    expect(nextSession(s).items[0]).toMatchObject({ ex: { id: 'box-squat' } });
  });
  it('uses running, yoga and Pilates when she enjoys them', () => {
    const titles = [0, 1, 2, 3, 4, 5].map((i) => nextSession(st({ enjoys: ['run', 'yoga', 'pilates'] }, { workouts: i ? [w(i - 1, 20)] : [] }), Date.parse(day(22))).title);
    expect(titles).toContain('Running'); expect(titles.some((t) => t === 'Yoga' || t === 'Pilates')).toBe(true);
  });
});

describe('feedback', () => {
  it('gives no more than two corrections and follows tone', () => {
    const a = check({ range: 0, lean: 70, kneesIn: 0.55, down: 0.4, yaw: 40 }, 1);
    expect(feedback(a, 'gentle').fixes.length).toBe(2);
    expect(feedback(a, 'direct').fixes[0].why).toBeNull();
    expect(feedback(a, 'gentle').fixes[0].cue).toMatch(/^Next set/);
  });
});

describe('coach chat', () => {
  const s = st({}, { analyses: [check({ range: 0 }, 1)] });
  const say = (m: string) => reply(m, s);
  it('puts safety first', () => {
    for (const m of ['I have chest pain, what is my plan today', 'my chest feels tight, chest tightness after squats', 'I almost fainted']) expect(say(m).text).toMatch(/emergency/i);
    for (const m of ['my knee hurts when I squat', 'swap squats, sharp pain in my back', 'I felt dizzy', 'I think I injured my wrist']) { expect(say(m).text).toMatch(/Stop that exercise/); expect(say(m).action).toBeUndefined(); }
    expect(say('I want to hurt myself').text).toMatch(/988/);
    expect(say('how do I burn off what I ate').text).toMatch(/don't need to earn food/);
  });
  it('never gives food or weight targets', () => { for (const m of ['how many calories should I eat', 'best diet to lose weight', 'how much protein']) expect(say(m).text).toMatch(/dietitian/); });
  it('answers everyday questions from her own data', () => {
    expect(say('how was my squat?').text).toMatch(/depth/i);
    expect(say('what should I do today').action).toMatchObject({ to: 'today' });
    expect(say('swap squats').action).toMatchObject({ kind: 'swap' });
    expect(say('how should I film push-ups').text).toMatch(/beside you/);
    expect(say('how do I do a glute bridge').text).toMatch(/heels/);
    expect(say("I'm sore").text).toMatch(/soreness/);
  });
  it('swaps only to allowed exercises, and the plan uses them', () => {
    const a = say('swap squats').action; if (a?.kind !== 'swap') throw new Error();
    expect(alternatives(s, a.from).map((e) => e.id)).toContain(a.to);
    expect(nextSession({ ...s, swaps: { [a.from]: a.to } }).items.map((i) => i.ex.id)).toContain(a.to);
  });
  it('admits when it does not know', () => expect(say('what is the capital of France').text).toMatch(/don't have a good answer/));
});

describe('backup', () => {
  it('asks a week after the first record or the last backup, and never with nothing new', () => {
    const day = 86400000; const t0 = Date.parse('2026-03-01T12:00:00Z'); const at = (n: number) => new Date(t0 + n * day).toISOString(); const w = (n: number) => ({ date: at(n), kg: 60 });
    const s = (x: Partial<State>): State => ({ ...EMPTY, ...x });
    expect(backupDue(EMPTY, t0)).toBe(false); expect(backupDue(s({ weights: [w(0)] }), t0 + 6 * day)).toBe(false); expect(backupDue(s({ weights: [w(0)] }), t0 + 7 * day)).toBe(true);
    expect(backupDue(s({ weights: [w(0)], backupLater: at(7) }), t0 + 8 * day)).toBe(false); expect(backupDue(s({ weights: [w(0)], backupLater: at(7) }), t0 + 9 * day)).toBe(true);
    expect(backupDue(s({ weights: [w(0), w(10)], lastBackup: at(9) }), t0 + 15 * day)).toBe(false); expect(backupDue(s({ weights: [w(0), w(10)], lastBackup: at(9) }), t0 + 16 * day)).toBe(true); expect(backupDue(s({ weights: [w(0)], lastBackup: at(9) }), t0 + 90 * day)).toBe(false);
  });
  it('carries pictures, drops the online code and ignores anything that is not a picture', () => {
    const pic = 'data:image/jpeg;base64,AAAA'; const text = backupText({ ...EMPTY, online: { ...EMPTY.online, code: 'secret' } as State['online'] }, { 'a-0.jpg': pic }); expect(text).not.toContain('secret');
    const r = readBackup(text); expect(r.pictures).toEqual({ 'a-0.jpg': pic }); expect('pictures' in r.state).toBe(false);
    const bad = JSON.stringify({ ...JSON.parse(text), pictures: { 'x/../y': pic, 'b.jpg': 'data:text/html;base64,AAAA', 'c.jpg': 5 } }); expect(readBackup(bad).pictures).toEqual({});
    const { pictures: _, ...old } = JSON.parse(text); expect(readBackup(JSON.stringify(old)).pictures).toEqual({}); expect(() => readBackup('{}')).toThrow();
  });
  it('round trips', () => { const s = st({}, { workouts: [w(0, 1)], analyses: [check({}, 1)] }); expect(parseState(JSON.stringify(s))).toEqual(s); });
  it('rejects other files', () => { for (const t of ['{}', 'null', '[]', '{"v":2}', '{"v":1,"workouts":[{}],"analyses":[],"chat":[]}', 'hello']) expect(() => parseState(t)).toThrow(); });
});

it('swaps can be changed and undone', () => {
  expect(addSwap({}, 'a', 'b')).toEqual({ a: 'b' }); expect(addSwap({ a: 'b' }, 'b', 'c')).toEqual({ a: 'c' }); expect(addSwap({ a: 'b' }, 'b', 'a')).toEqual({});
});

it('a swap offered in chat always changes the next workout', () => {
  for (const goal of Object.keys(GOALS) as Goal[]) for (const word of ['push-ups', 'squats', 'lunges', 'rows', 'plank', 'glute bridge', 'deadlift']) for (const equip of [[], ['dumbbells'], ['gym']] as Equip[][]) {
    const s = st({ goal, equip }); const a = reply(`swap ${word}`, s).action;
    if (a?.kind !== 'swap') continue;
    const ids = nextSession({ ...s, swaps: addSwap({}, a.from, a.to) }).items.map((i) => i.ex.id);
    expect(ids, `${goal} ${word} ${equip}`).toContain(a.to);
  }
});

describe('her main exercises lead the plan', () => {
  const mains = ['plank', 'pullup', 'kneeRaise', 'curl', 'complex'] as Profile['mains'];
  const hers = (p: Partial<Profile> = {}, slot = 0) => nextSession(st({ goal: 'muscle', level: 2, equip: ['dumbbells', 'bar', 'station'], mains, ...p }, { workouts: slot ? [w(slot - 1, 20, 'x')] : [] }), Date.parse(day(22)));
  const legs = (s: ReturnType<typeof hers>) => s.items.some((i) => ['squat', 'lunge', 'glute'].includes(i.ex.pattern));
  it('covers all five across two workouts, always with leg work, hardest first', () => {
    for (const minutes of [30, 45, 60]) {
      const [a, b] = [hers({ minutes }, 0), hers({ minutes }, 1)]; const ids = [...a.items, ...b.items].map((i) => i.ex.id);
      for (const id of ['plank', 'pullup', 'knee-raise', 'curl', 'complex']) expect(ids, `${minutes}`).toContain(id);
      expect(legs(a) && legs(b)).toBe(true); expect(a.items[0].ex.id).toBe('complex');
    }
  });
  it('still obeys avoid, equipment and paused rules', () => {
    expect(hers({ avoid: ['overhead', 'floor'] }).items.some((i) => ['pullup', 'plank', 'complex'].includes(i.ex.id))).toBe(false);
    expect(hers({ equip: [] }).items.every((i) => !(i.ex.equip ?? []).length)).toBe(true);
  });
  it('someone else gets a different plan', () => expect(hers({ mains: ['squat', 'rdl'] }).items.map((i) => i.ex.id)).not.toEqual(hers().items.map((i) => i.ex.id)));
  it('chat understands how she names them', () => {
    const s = st({ equip: ['dumbbells', 'bar', 'station', 'bands'], mains, level: 2 });
    for (const [q, r] of [['how do I do pull ups', /hang/], ['how to film leg raises', /hip height/], ["how do I film the captain's chair", /pads/], ['how do I do a bicep curl', /elbows/], ['how should I film the combo', /knee height/], ['tips for planks', /hips drop/]] as [string, RegExp][]) expect(reply(q, s).text, q).toMatch(r);
  });
  it('plank feedback gives the time it went wrong', () => {
    const r = analyzeClip(synth('plank', { seconds: 50, sag: 0.13, sagFrom: 30 }), 'plank'); if (!r.ok) throw new Error(r.title);
    expect(feedback(combine('plank', [r], 'p', day(1)), 'direct').fixes[0].title).toMatch(/Hips sagging about 3[01] seconds in|Hips sagging from about 3[01] seconds in/);
  });
  it('older saves without main exercises still open', () => { const s = st(); const { mains: _, ...old } = s.profile!; expect(parseState(JSON.stringify({ ...s, profile: old })).profile!.mains).toEqual([]); });
});

it('the combo is left out for anyone avoiding overhead movement', () => {
  const s = st({ equip: ['dumbbells'], level: 3, mains: ['complex'], avoid: ['overhead'] });
  expect(nextSession(s).items.some((i) => i.ex.pattern === 'complex')).toBe(false);
  expect(nextSession(st({ equip: ['dumbbells'], level: 3, mains: ['complex'] })).items.some((i) => i.ex.pattern === 'complex')).toBe(true);
});

describe('records, focus and week', () => {
  it('finds bests by weight, reps or seconds, and only counts done sets', () => {
    const a = w(0, 1, 'curl', 'ok', 8, 15); const b = w(1, 3, 'pullup', 'ok', 4, 0); const c = w(2, 5, 'plank', 'ok', 45, 0); c.exercises[0].sets[1] = { reps: 90, weight: 0, done: false };
    const r = bests([a, b, c]); expect([r.curl.value, r.pullup.value, r.plank.value]).toEqual([15, 4, 45]);
  });
  it('a first attempt is not a record, a better one is, an equal one is not', () => {
    const a = w(0, 1, 'pullup', 'ok', 4, 0); const b = w(1, 3, 'pullup', 'ok', 5, 0); const c = w(2, 5, 'pullup', 'ok', 5, 0);
    expect(newBests([a], a)).toEqual([]); expect(newBests([a, b], b)[0].value).toBe(5); expect(newBests([a, b, c], c)).toEqual([]);
  });
  it('carries the latest correction into the workout and drops it once fixed', () => {
    const ex = byId('goblet-squat')!; const bad = check({ range: 0 }, 1); const ok = check({}, 5);
    expect(focusFor(st({}, { analyses: [bad] }), ex)?.cue).toMatch(/lower/); expect(focusFor(st({}, { analyses: [bad, ok] }), ex)).toBeNull(); expect(focusFor(st({}, { analyses: [{ ...bad, sample: true }] }), ex)).toBeNull();
  });
  it('shows Monday to Sunday, including on a Sunday', () => {
    const sun = new Date(2026, 11, 27, 9); const x = { ...w(0, 1), date: new Date(2026, 11, 21, 20).toISOString() };
    const week = thisWeek([x], sun); expect(week.map((d) => d.trained)).toEqual([true, false, false, false, false, false, false]); expect(week[6].today).toBe(true);
  });
  it('rests longer for the hardest work', () => expect(restSeconds(byId('pullup')!, 'muscle')).toBeGreaterThan(restSeconds(byId('curl')!, 'muscle')));
  it('older backups open with no targets', () => { const { targets: _, finished: __, ...old } = st(); expect(parseState(JSON.stringify(old)).targets).toEqual({}); });
});

describe('planks are shortened, not demoted, when form breaks late', () => {
  const p = (from: number, d: number) => { const r = analyzeClip(synth('plank', { seconds: 60, sag: 0.13, sagFrom: from }), 'plank'); if (!r.ok) throw new Error(r.title); return combine('plank', [r], `p${d}`, day(d)); };
  const plan = (a: ReturnType<typeof p>[]) => nextSession(st({ level: 2, minutes: 60, goal: 'muscle', mains: ['plank'] }, { analyses: a })).items.find((i) => i.ex.form === 'plank')!;
  it('late break: same plank, stop just before it', () => { const i = plan([p(38, 1), p(41, 3)]); expect(i.ex.id).toBe('plank'); expect(i.reps).toBe(40); expect(i.why).toMatch(/Stop at 40/); });
  it('early break twice: easier plank', () => expect(plan([p(3, 1), p(3, 3)]).ex.id).toBe('knee-plank'));
});
it('more reps at the same weight is a new best', () => { const a = w(0, 1, 'curl', 'ok', 8, 15); const b = w(1, 3, 'curl', 'ok', 9, 15); expect(newBests([a, b], b)).toHaveLength(1); });
