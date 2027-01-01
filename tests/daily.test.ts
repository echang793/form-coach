import { describe, expect, it } from 'vitest';
import { addDays, Body, dayKey, fromKey } from '../src/coach/body';
import { easierWeek, mondayOf } from '../src/coach/easier';
import { ideas } from '../src/coach/ideas';
import { byId, LIBRARY } from '../src/coach/library';
import { change, due, hiddenProgress, lengthText } from '../src/coach/measure';
import { mealId } from '../src/coach/meals';
import { estimate, nextSession, progress, todaySession } from '../src/coach/planner';
import { pullupSet, readyToMove } from '../src/coach/pullups';
import { EMPTY, Mood, parseState, Profile, State, Workout } from '../src/coach/state';
import { warmUp } from '../src/coach/warmup';
import { ate, foodById, proteinIn, readMeal } from '../src/food';

const P: Profile = { name: '', goal: 'muscle', level: 2, days: 3, minutes: 45, equip: ['dumbbells', 'bench', 'bar'], avoid: [], enjoys: [], mains: ['squat', 'pushup', 'curl', 'pullup'], tone: 'gentle', units: 'lb' };
const st = (p: Partial<Profile> = {}, o: Partial<State> = {}): State => ({ ...EMPTY, profile: { ...P, ...p }, ...o });
const NOW = new Date(2027, 2, 10, 9).getTime(); // a Wednesday
const at = (key: string, h = 10) => { const d = fromKey(key); d.setHours(h); return d.toISOString(); };
const w = (key: string, slot: number, ex: Workout['exercises'] = [], more: Partial<Workout> = {}): Workout => ({ id: `${key}${slot}`, date: at(key), title: 'Full body A', kind: 'strength', slot, exercises: ex, ...more });
const did = (id: string, reps: number, weight: number, n = 3, effort: 'easy' | 'ok' | 'hard' = 'ok') => ({ id, effort, sets: Array.from({ length: n }, () => ({ reps, weight, done: true })) });
const LEGS = ['squat', 'lunge', 'glute', 'hinge', 'complex', 'cardio']; const ARMS = ['push', 'pull', 'overhead', 'arms', 'complex'];

describe('how is today', () => {
  const people: Partial<Profile>[] = []; for (const goal of ['strength', 'muscle', 'fitness', 'mobility', 'endurance'] as const) for (const level of [1, 2, 3] as const) for (const minutes of [20, 45, 60]) people.push({ goal, level, minutes }, { goal, level, minutes, equip: [], avoid: ['floor', 'deepKnee'], enjoys: ['run', 'yoga'] });
  const all: Mood[][] = [['short'], ['tired'], ['legs'], ['arms'], ['noKit'], ['legs', 'arms'], ['short', 'tired', 'legs', 'arms', 'noKit']];
  it('every answer, for every kind of person, still gives a usable workout that respects it', () => {
    for (const p of people) for (const mood of all) for (const slot of [0, 1, 2, 3, 4, 5]) {
      const s = st(p, { workouts: slot ? [w('2027-03-07', slot - 1)] : [] }); const n = nextSession(s, NOW, mood); const who = `${JSON.stringify(p)} ${mood} ${slot}`;
      if (n.kind === 'activity') { expect(n.minutes, who).toBeGreaterThanOrEqual(10); if (mood.includes('short')) expect(n.minutes, who).toBeLessThanOrEqual(15); if (mood.includes('legs')) expect(n.activity, who).not.toBe('run'); continue; }
      expect(n.items.length, who).toBeGreaterThanOrEqual(2); const pats = n.items.map((i) => i.ex.pattern);
      if (mood.includes('legs')) expect(pats.some((x) => LEGS.includes(x)), who).toBe(false); if (mood.includes('arms')) expect(pats.some((x) => ARMS.includes(x)), who).toBe(false);
      if (mood.includes('noKit')) expect(n.items.every((i) => !(i.ex.equip ?? []).length), who).toBe(true);
      if (mood.includes('short')) expect(estimate(n.items, s.profile!.goal), who).toBeLessThanOrEqual(20);
      for (const i of n.items) { expect(i.sets, who).toBeGreaterThanOrEqual(1); expect((i.ex.loads ?? []).some((l) => s.profile!.avoid.includes(l)), who).toBe(false); }
    }
  });
  it('tired means fewer sets and a lighter weight', () => {
    const s = st({}, { workouts: [w('2027-03-06', 0, [did('goblet-squat', 12, 30, 3, 'easy')]), w('2027-03-08', 1)] }); const normal = nextSession(s, NOW); const tired = nextSession(s, NOW, ['tired']); const sets = (x: typeof normal) => x.items.reduce((n, i) => n + i.sets, 0);
    expect(tired.light).toBe(true); expect(sets(tired)).toBeLessThan(sets(normal)); const f = (x: typeof normal) => x.items.find((i) => i.ex.id === 'goblet-squat' || i.ex.id === 'bw-squat')!; if (f(normal).ex.weighted) expect(f(tired).weight).toBeLessThan(30);
  });
  it('a light day never lowers what comes next', () => {
    const full = w('2027-03-05', 0, [did('goblet-squat', 10, 30)]); const light = w('2027-03-08', 1, [did('goblet-squat', 10, 25, 2, 'hard')], { light: true });
    expect(progress(st({}, { workouts: [full, light] }), byId('goblet-squat')!, null, NOW)).toEqual(progress(st({}, { workouts: [full] }), byId('goblet-squat')!, null, NOW)); expect(progress(st({}, { workouts: [full, light] }), byId('goblet-squat')!, null, NOW).weight).toBe(30);
  });
  it('the pull-up plan skips over light days too', () => {
    const pull = { step: 'hang' as const, since: at('2027-02-01') }; const h = (k: string, n: number, more = {}) => w(k, 0, [did('dead-hang', 30, 0, n)], more);
    const s = st({}, { pullup: pull, workouts: [h('2027-03-01', 3), h('2027-03-03', 2, { light: true }), h('2027-03-05', 3)] }); expect(readyToMove(s)).toBe(true); expect(pullupSet(s)!.reps).toBe(30);
  });
  it('only counts on the day she said it', () => { const s = st({}, { today: { date: dayKey(NOW), mood: ['legs'] } }); expect(todaySession(s, NOW).changes).toHaveLength(1); expect(todaySession(s, NOW + 86400000).changes).toHaveLength(0); });
});

describe('easier weeks', () => {
  const weeks = (n: number, each = 3, more: Partial<Workout> = {}) => Array.from({ length: n }, (_, k) => Array.from({ length: each }, (_, i) => w(addDays(mondayOf(NOW), -7 * (k + 1) + i * 2), i, [did('goblet-squat', 10, 30)], more))).flat();
  it('comes after five full weeks, lasts all week, and then starts over', () => {
    expect(easierWeek(st({}, { workouts: weeks(4) }), NOW)).toBe('off'); const s = st({}, { workouts: weeks(5) }); for (let d = -2; d <= 4; d++) expect(easierWeek(s, NOW + d * 86400000), `${d}`).toBe('on'); expect(todaySession(s, NOW).light).toBe(true);
    const after = st({}, { workouts: [...weeks(5), ...[0, 2, 4].map((i) => w(addDays(mondayOf(NOW), i), i, [did('goblet-squat', 10, 25)], { light: true }))] }); expect(easierWeek(after, NOW + 7 * 86400000)).toBe('off');
  });
  it('can be turned down, is offered again the week after, and leaves people who train twice a week alone', () => {
    const s = st({}, { workouts: weeks(5), easySkip: mondayOf(NOW) }); expect(easierWeek(s, NOW)).toBe('skipped'); expect(todaySession(s, NOW).light).toBe(false);
    const on = { ...s, workouts: [...s.workouts, ...[0, 2, 4].map((i) => w(addDays(mondayOf(NOW), i), i, [did('goblet-squat', 10, 30)]))] }; expect(easierWeek(on, NOW + 7 * 86400000)).toBe('on'); expect(easierWeek(st({ days: 2 }, { workouts: weeks(6, 3) }), NOW)).toBe('off'); expect(easierWeek(st({}, { workouts: weeks(6, 2) }), NOW)).toBe('off');
  });
});

describe('warm-up', () => {
  it('fits the day, needs nothing, and respects what she avoids', () => {
    for (const avoid of [[], ['floor'], ['deepKnee', 'overhead', 'wrists', 'floor', 'impact', 'hinge']] as Profile['avoid'][]) for (const minutes of [20, 45]) for (let slot = 0; slot < 4; slot++) {
      const s = st({ avoid, minutes }, { workouts: slot ? [w('2027-03-07', slot - 1)] : [] }); const n = nextSession(s, NOW); const ids = warmUp(s, n.items.map((i) => i.ex));
      expect(ids.length, `${avoid} ${slot}`).toBeGreaterThanOrEqual(3); expect(ids.length).toBeLessThanOrEqual(4); expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) { const e = byId(id)!; expect(e.equip ?? []).toEqual([]); expect((e.loads ?? []).some((l) => avoid.includes(l)), id).toBe(false); expect(n.items.some((i) => i.ex.id === id), id).toBe(false); }
    }
  });
  it('matches the muscles, is shorter on short days, and leaves out what hurt', () => {
    const e = (...ids: string[]) => ids.map((i) => byId(i)!); expect(warmUp(st(), e('goblet-squat', 'rdl'))).toEqual(expect.arrayContaining(['bw-squat', 'bodyweight-hinge'])); expect(warmUp(st(), e('pushup', 'db-row'))).toEqual(expect.arrayContaining(['arm-circles', 'wall-pushup']));
    expect(warmUp(st(), e('goblet-squat'), true)).toHaveLength(2); expect(warmUp(st({}, { paused: { 'bw-squat': 'x' } }), e('goblet-squat'))).not.toContain('bw-squat'); expect(warmUp(st(), [])).toEqual([]); for (const x of LIBRARY) expect(warmUp(st(), [x]).length, x.id).toBeGreaterThanOrEqual(3);
  });
});

describe('waist and hips', () => {
  const m = (date: string, waist: number | null, hips: number | null = null) => ({ date, waist, hips });
  it('waits two weeks, and compares the first with the newest', () => {
    expect(due({ measures: [] })).toBe(true); expect(due({ measures: [m('2027-03-01', 80)] }, new Date(NOW))).toBe(false); expect(due({ measures: [m('2027-02-20', 80)] }, new Date(NOW))).toBe(true);
    expect(change({ measures: [m('2027-03-01', 78), m('2027-02-01', 82)] }, 'waist')).toEqual({ part: 'waist', from: '2027-02-01', cm: -4 }); expect(change({ measures: [m('2027-03-01', 78), m('2027-02-25', 82)] }, 'waist')).toBeNull(); expect(change({ measures: [m('2027-03-01', 78)] }, 'hips')).toBeNull();
    expect(lengthText(81.28, 'lb')).toBe('32 in'); expect(lengthText(81.28, 'kg')).toBe('81.3 cm');
  });
  it('notices progress the scale hides, and only then', () => {
    const measures = [m('2027-02-01', 82), m('2027-03-01', 79)]; const kg = (a: number, b: number) => [{ date: '2027-02-01', kg: a }, { date: '2027-03-02', kg: b }];
    expect(hiddenProgress({ measures, weights: kg(64, 63.8) })).toBe(true); expect(hiddenProgress({ measures, weights: kg(64, 62) })).toBe(false); expect(hiddenProgress({ measures, weights: [] })).toBe(false); expect(hiddenProgress({ measures: [m('2027-02-01', 82), m('2027-03-01', 81.5)], weights: kg(64, 64) })).toBe(false); expect(hiddenProgress({ measures: [], weights: [] })).toBe(false);
  });
  it('older saves and damaged entries still open', () => { const { measures: _, today: __, easySkip: ___, ...old } = EMPTY; expect(parseState(JSON.stringify(old))).toMatchObject({ measures: [], today: null, easySkip: null }); expect(parseState(JSON.stringify({ ...EMPTY, measures: [null, { date: 'x' }, m('2027-01-01', 80)], today: 'bad' }))).toMatchObject({ measures: [{ waist: 80 }], today: null }); });
});

describe('meal ideas', () => {
  const body: Body = { sex: 'f', born: 1996, cm: 165, startKg: 64, startDate: '2027-02-01', goalKg: 60, goalDate: '2027-06-01', move: 1, pledge: true };
  const noon = new Date(2027, 2, 10, 12); const meal = (d: string, h: number, text: string) => ({ id: d + h, date: at(d, h), items: readMeal(text).items }); const sum = (x: { kcal: number }[]) => x.reduce((n, a) => n + a.kcal, 0);
  it('fits what is left at any hour, and gives three different choices', () => {
    for (const h of [7, 9, 12, 16, 20, 23]) for (const eaten of [0, 400, 900, 1200]) {
      const s = st({}, { body, meals: eaten ? [{ id: 'e', date: new Date(2027, 2, 10, 6).toISOString(), items: [{ name: 'x', g: 0, kcal: eaten }] }] : [] }); const r = ideas(s, new Date(2027, 2, 10, h));
      if (r.left < 150) { expect(r.list).toEqual([]); continue; } expect(r.list.length, `${h} ${eaten}`).toBeGreaterThanOrEqual(2); for (const x of r.list) expect(sum(x.items), `${h} ${eaten}`).toBeLessThanOrEqual(r.left); expect(new Set(r.list.map((x) => mealId(x.items))).size).toBe(r.list.length);
    }
  });
  it('puts her own meals first when they fit, and never repeats one from today', () => {
    const hers = meal('2027-03-08', 12, 'chicken breast and rice'); const r = ideas(st({}, { body, meals: [hers] }), noon); expect(r.list.some((x) => x.hers && mealId(x.items) === mealId(hers.items))).toBe(true);
    const again = ideas(st({}, { body, meals: [hers, meal('2027-03-10', 8, 'chicken breast and rice')] }), noon); expect(again.list.some((x) => mealId(x.items) === mealId(hers.items))).toBe(false);
  });
  it('the same foods in another order are still one meal', () => { for (const text of ['chicken breast, rice and broccoli', 'broccoli, rice and chicken breast', 'rice, broccoli, chicken breast']) { const r = ideas(st({}, { body, meals: [meal('2027-03-08', 12, text)] }), noon); expect(r.list.filter((x) => x.items.some((a) => a.id === 'chicken-breast')), text).toHaveLength(1); } });
  it('the simple meals all exist and count protein', () => { const s = st({}, { body }); for (const h of [8, 12, 20]) for (const x of ideas(s, new Date(2027, 2, 10, h)).list) for (const a of x.items) { expect(foodById(a.id)).toBeTruthy(); expect(proteinIn(a)).not.toBeNull(); } expect(ate(foodById('tofu')!, 180).p).toBeGreaterThan(10); });
});
