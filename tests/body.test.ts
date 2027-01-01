import { describe, expect, it } from 'vitest';
import { addDays, age, bmi, Body, currentPlan, dailyUse, day, dayKey, daysBetween, floorFor, goalRange, planFor, problem, resting, targetFor, timeline, tooFast, tooLow, trendKg, week, workoutKcal } from '../src/coach/body';
import { reply, safety } from '../src/coach/chat';
import { EMPTY, parseState, Profile, State } from '../src/coach/state';
import { ate, foodById, foodName, FOODS, portion, readMeal, stepOf, withGrams } from '../src/food';
import PHOTO from '../src/food/photo.json';

const now = new Date(2026, 11, 31, 12); const today = '2026-12-31';
const p: Profile = { name: '', goal: 'fitness', level: 1, days: 3, minutes: 45, equip: [], avoid: [], enjoys: [], mains: [], tone: 'gentle', units: 'lb' };
const body = (b: Partial<Body> = {}): Body => ({ sex: 'f', born: 1998, cm: 163, startKg: 65, startDate: today, goalKg: 60, goalDate: '2027-04-30', move: 1, pledge: true, ...b });
const st = (s: Partial<State> = {}): State => ({ ...EMPTY, profile: p, body: body(), ...s });

describe('calories', () => {
  it('matches the published formula', () => { expect(resting(body({ born: 1996 }), 60, now)).toBeCloseTo(10 * 60 + 6.25 * 163 - 5 * 30 - 161, 5); expect(resting(body({ sex: 'm', born: 1996 }), 60, now) - resting(body({ born: 1996 }), 60, now)).toBe(166); });
  it('counts only the extra energy of a workout', () => { expect(workoutKcal({ title: 'Full body A', kind: 'strength', minutes: 60 }, 60)).toBe(150); expect(workoutKcal({ title: 'Running', kind: 'activity', minutes: 30 }, 60)).toBe(180); });
});
describe('every plan stays inside safe limits', () => {
  const all: [Body, Profile][] = [];
  for (const sex of ['f', 'm'] as const) for (const cm of [148, 163, 178, 195]) for (const start of [19, 23, 28, 36, 48]) for (const goal of [18.6, 22, 27, 29.9]) for (const weeks of [1, 8, 26, 104]) for (const move of [1, 3] as const) for (const born of [2006, 1961]) {
    const m = (cm / 100) ** 2; all.push([body({ sex, cm, startKg: start * m, goalKg: goal * m, goalDate: addDays(today, weeks * 7), move, born }), p]);
  }
  it('across 1,280 bodies and dates', () => {
    for (const [b, q] of all) {
      expect(problem(b, now)).toBeNull(); const r = planFor(b, q, b.startKg, now); const use = dailyUse(b, q, b.startKg, now);
      if (r.kind === 'lose') { expect(r.target).toBeGreaterThanOrEqual(floorFor(b)); expect(r.target).toBeGreaterThanOrEqual(use * 0.75 - 10); expect(r.pace).toBeLessThanOrEqual(Math.min(0.01 * b.startKg, 0.91) + 1e-6); }
      if (r.kind === 'gain') { expect(r.target - use).toBeLessThanOrEqual(510); expect(r.pace).toBeLessThanOrEqual(0.0051 * b.startKg); }
      if (r.finish && r.onTime && r.kind !== 'keep') expect(daysBetween(today, r.finish)).toBeLessThanOrEqual(daysBetween(today, b.goalDate));
      if (!r.onTime && r.finish) { expect(r.finish > b.goalDate).toBe(true); const again = planFor({ ...b, goalDate: r.finish }, q, b.startKg, now); expect(again.onTime).toBe(true); }
      for (let i = 1; i < r.points.length; i++) expect(r.kind === 'lose' ? r.points[i].kg <= r.points[i - 1].kg : r.points[i].kg >= r.points[i - 1].kg).toBe(true);
    }
  });
  it('the stages join up, end at the goal and then hold it', () => {
    for (const [b, q] of all) { const r = planFor(b, q, b.startKg, now); const list = timeline(b, q, r, now); if (!r.finish || r.kind === 'keep') continue; expect(list[0].from).toBe(today); for (let i = 1; i < list.length; i++) expect(list[i].from).toBe(list[i - 1].to); expect(list[list.length - 2].toKg).toBe(b.goalKg); expect(list[list.length - 1].title).toBe('Hold it'); for (const x of list) if (r.kind === 'lose') expect(x.kcal).toBeGreaterThanOrEqual(floorFor(b)); expect(list.filter((x) => x.now).length).toBe(1); }
  });
  it('refuses underweight goals, minors, and dates in the past', () => {
    expect(problem(body({ goalKg: 45 }), now)).toBe('low'); expect(bmi(goalRange(163, 65)[0], 163)).toBeGreaterThanOrEqual(18.5); expect(problem(body({ born: 2010 }), now)).toBe('age'); expect(problem(body({ goalDate: today }), now)).toBe('date'); expect(problem(body({ goalKg: 90 }), now)).toBe('high'); expect(age(body({ born: 2008 }), now)).toBe(18);
  });
  it('moves the finish when she falls behind, and switches to holding at the goal', () => {
    const late = new Date(2027, 3, 1, 12); const r = planFor(body(), p, 64, late); expect(r.onTime).toBe(false); expect(r.finish > '2027-04-30').toBe(true); expect(r.target).toBeGreaterThanOrEqual(1200);
    const done = planFor(body(), p, 59.8, late); expect(done.kind).toBe('keep'); expect(done.reached).toBe(true); expect(done.target).toBe(done.use);
  });
});
describe('the log', () => {
  const at = (k: string) => `${k}T20:00:00.000Z`; const meal = (k: string, kcal: number) => ({ id: k, date: new Date(`${k}T12:00:00`).toISOString(), items: [{ name: 'x', g: 0, kcal }] });
  it('uses the average of the last week, not one reading', () => { expect(trendKg(st({ weights: [{ date: '2026-12-01', kg: 70 }, { date: '2026-12-27', kg: 65 }, { date: '2026-12-31', kg: 64 }] }))).toBe(64.5); expect(trendKg(st())).toBe(65); });
  it('adds up a day and counts only finished days in the average', () => {
    const s = st({ meals: [meal(today, 500), meal(today, 300), meal('2026-12-30', 1500)], closed: ['2026-12-30'], workouts: [{ id: 'w', date: new Date(2026, 11, 31, 9).toISOString(), title: 'Full body A', kind: 'strength', slot: 0, minutes: 60, exercises: [] }] });
    const d = day(s, today, now); expect(d.eaten).toBe(800); expect(d.moved).toBeGreaterThan(100); expect(d.used).toBeGreaterThan(d.base); const w = week(s, now); expect(w.average).toBe(1500); expect(w.logged).toBe(2); expect(dayKey(at(today))).toBe(today);
  });
  it('stops asking for less when she eats far too little or loses too fast', () => {
    const days = [1, 2, 3].map((i) => addDays(today, -i)); const low = st({ meals: days.map((k) => meal(k, 600)), closed: days }); expect(tooLow(low, now)).toBe(true); const t = targetFor(low, now); expect(t.care).toBe(true); expect(t.target).toBe(t.plan.use);
    expect(tooLow(st({ meals: days.map((k) => meal(k, 600)) }), now)).toBe(false); // not finished, so it says nothing
    const fast = st({ body: body({ startDate: '2026-11-01' }), weights: [{ date: '2026-11-20', kg: 65 }, { date: '2026-12-11', kg: 61 }] }); expect(tooFast(fast)).toBe(true); expect(tooFast(st({ body: body({ startDate: '2026-11-01' }), weights: [{ date: '2026-11-20', kg: 65 }, { date: '2026-12-11', kg: 64 }] }))).toBe(false);
  });
  it('is saved, and older backups still open', () => { const s = st({ meals: [meal(today, 10)], weights: [{ date: today, kg: 65 }], closed: [today] }); const back = parseState(JSON.stringify(s)); expect(back.body).toEqual(s.body); expect(back.meals).toEqual(s.meals); const { body: _, meals: __, weights: ___, closed: ____, ...old } = s; const o = parseState(JSON.stringify(old)); expect([o.body, o.meals, o.weights, o.closed]).toEqual([null, [], [], []]); });
  it('the coach talks about calories only with a plan, and never over safety', () => {
    expect(reply('how many calories have I had', st()).text).toMatch(/calories today, and your plan is about/); expect(reply('how many calories should I eat', { ...st(), body: null }).text).toMatch(/stick to training/); expect(reply('should I purge to burn off my food', st()).text).toMatch(/better support/); expect(safety('protein')?.food).toBe(true); expect(currentPlan(st(), now).kind).toBe('lose');
  });
});
describe('reading meals', () => {
  const ids = (q: string) => readMeal(q).items.map((i) => i.id ?? i.name);
  it.each([['a slice of pizza', ['pizza']], ['a bowl of rice and chicken with lettuce', ['white-rice', 'chicken-breast', 'lettuce']], ['2 eggs and toast with butter', ['egg', 'bread', 'butter']], ['mac and cheese', ['mac-and-cheese']], ['burger without cheese', ['hamburger']], ['turkey sandwich with no mayo', ['turkey-sandwich']], ['i had eggs benedict for breakfast', ['eggs-benedict']], ['rice and beans', ['rice-and-beans']], ['一碗米饭和鸡胸肉', ['white-rice', 'chicken-breast']], ['两个包子和一杯豆浆', ['pork-bun', 'soy-milk']], ['番茄炒蛋加米饭', ['tomato-and-egg', 'white-rice']], ['没有糖的咖啡', ['coffee']], ['一片披萨', ['pizza']], ['水煮鱼', ['boiled-fish']]])('%s', (q, want) => { expect(ids(q)).toEqual(want); expect(readMeal(q).unknown).toEqual([]); });
  it('understands amounts', () => {
    const g = (q: string) => readMeal(q).items[0].g; expect(g('200g salmon')).toBe(200); expect(g('6 oz chicken')).toBe(170); expect(g('2 eggs')).toBe(100); expect(g('half an avocado')).toBe(75); expect(g('1 1/2 cups of rice')).toBe(237); expect(g('two slices of pizza')).toBe(238); expect(g('三两米饭')).toBe(150); expect(g('鸡蛋两个')).toBe(100); expect(g('large fries')).toBeGreaterThan(g('fries')); expect(g('10 dumplings')).toBe(250);
  });
  it('one dish is not counted as two', () => { const r = readMeal('chicken pot pie'); expect(r.items.length).toBe(1); expect(r.items[0].name).toMatch(/pot pie/i); });
  it('says so when it does not know', () => { expect(readMeal('blorptang')).toEqual({ items: [], unknown: ['blorptang'] }); expect(readMeal('rice and blorptang').unknown).toEqual(['blorptang']); expect(readMeal('   ')).toEqual({ items: [], unknown: [] }); });
  it('every food is readable by each of its names, in both languages', () => {
    const seen = new Map<string, string>(); for (const f of FOODS) { expect(f.k).toBeGreaterThanOrEqual(0); expect(f.k).toBeLessThanOrEqual(900); expect(f.g).toBeGreaterThan(0); for (const n of [...f.en, ...f.zh]) { expect(seen.get(n) ?? f.id, n).toBe(f.id); seen.set(n, f.id); const r = readMeal(n); expect(r.items.map((i) => i.id), n).toEqual([f.id]); } }
    for (const id of Object.values(PHOTO)) expect(foodById(id), id).toBeTruthy();
  });
  it('amounts can be changed by hand', () => { const e = ate(foodById('egg')!, 100); expect(portion(e, 'en')).toBe('2 pieces, 100 g'); expect(portion(e, 'zh')).toBe('2 个，100 克'); expect(withGrams(e, 150).kcal).toBe(215); expect(stepOf(e)).toBe(50); expect(foodName(e, 'zh')).toBe('鸡蛋'); });
});
