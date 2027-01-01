// @ts-expect-error The app itself has no Node types.
import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { Body, proteinGoal } from '../src/coach/body';
import { applePage, firstTime, googleLink, spreadDays } from '../src/coach/calendar';
import { dayBefore, isSaved, mealId, usual } from '../src/coach/meals';
import { repeatedFault } from '../src/coach/planner';
import { byId } from '../src/coach/library';
import { EMPTY, parseState, State } from '../src/coach/state';
import { analyzeClip, combine } from '../src/engine/analyze';
import { makeReport } from '../src/engine/report';
import { synth } from '../src/engine/synth';
import { ate, foodById, FOODS, proteinIn, readMeal, withGrams } from '../src/food';
import USDA from '../src/food/usda.json';
import { drawMove, moveBox, moveKey } from '../src/ui/moves';
import { nodesToSvg } from '../src/ui/svg';
import { look } from '../src/ui/theme';

const at = (d: string) => new Date(d).toISOString();
const meal = (id: string, d: string, text: string) => ({ id, date: at(d), items: readMeal(text).items });

describe('repeat and saved meals', () => {
  const now = new Date('2027-01-10T08:00:00');
  const meals = [meal('a', '2027-01-07T08:00:00', 'two eggs and toast'), meal('b', '2027-01-08T08:10:00', 'toast and three eggs'), meal('c', '2027-01-09T19:00:00', 'rice and chicken'), meal('d', '2026-09-01T08:00:00', 'pizza')];
  it('groups the same foods, puts this time of day first and forgets old meals', () => {
    const u = usual({ meals, favorites: [] }, now); expect(u).toHaveLength(2); expect(mealId(u[0])).toBe(mealId(meals[0].items)); expect(u[0].find((x) => x.id === 'egg')!.g, 'newest amount').toBe(150);
  });
  it('saved meals are not listed twice', () => { const favorites = [{ id: 'f', items: meals[0].items }]; expect(usual({ meals, favorites }, now)).toHaveLength(1); expect(isSaved({ favorites }, meals[1].items)).toBe(true); });
  it('copies the day before only into an empty day, without sharing the same objects', () => { const d = dayBefore({ meals }, '2027-01-10'); expect(d.length).toBe(2); d[0].g = 1; expect(meals[2].items[0].g).not.toBe(1); expect(dayBefore({ meals }, '2027-01-09')).toEqual([]); });
  it('older saves and damaged favorites still open', () => { const { favorites: _, ...old } = EMPTY; expect(parseState(JSON.stringify(old)).favorites).toEqual([]); expect(parseState(JSON.stringify({ ...EMPTY, favorites: [{ id: 'x' }, null, { id: 'y', items: [] }] })).favorites).toHaveLength(1); });
});

describe('protein', () => {
  it('every food has a believable amount', () => {
    for (const f of FOODS) { expect(typeof f.p, f.id).toBe('number'); expect(f.p * 4, `${f.id}: protein alone has more calories than the food`).toBeLessThanOrEqual(f.k * 1.1 + 4); }
    for (const [d, k, , p] of USDA as [string, number, number, number][]) { expect(p, d).toBeGreaterThanOrEqual(0); expect(p, d).toBeLessThan(90); void k; }
  });
  it('follows the amount, works for meals logged before, and is honest when unknown', () => {
    const egg = ate(foodById('egg')!, 100); expect(egg.p).toBeCloseTo(12.4, 1); expect(withGrams(egg, 50).p).toBeCloseTo(6.2, 1);
    expect(proteinIn({ id: 'egg', name: 'Egg', g: 50, kcal: 70 })).toBeCloseTo(6.2, 1); expect(proteinIn({ name: 'Grandma soup', g: 0, kcal: 300 })).toBeNull(); expect(withGrams({ name: 'x', g: 0, kcal: 300 }, 10).p).toBeUndefined();
  });
  it('the goal is steady and never grows with extra body fat', () => { const b = { cm: 165 } as Body; expect(proteinGoal(b, 60)).toBe(85); expect(proteinGoal(b, 120)).toBe(proteinGoal(b, 90)); expect(proteinGoal(b, 120)).toBeLessThan(100); });
});

describe('calendar', () => {
  const t = { days: [0, 2, 4], hour: 17, minute: 30 }; const friday = new Date(2027, 0, 1, 18, 0);
  // @ts-ignore Plain browser script, run here the way the page runs it.
  const event = new Function(`${readFileSync('public/calendar.js', 'utf8')}; return workoutEvent;`)() as (q: string, now: Date) => { text: string; when: string; zh: boolean } | null;
  it('starts on a chosen day that is still to come', () => { const d = firstTime(t, friday); expect([d.getDay(), d.getDate(), d.getHours()]).toEqual([1, 4, 17]); expect(firstTime(t, new Date(2027, 0, 1, 9)).getDate()).toBe(1); for (let n = 1; n <= 7; n++) expect(spreadDays(n)).toHaveLength(n); });
  it('Google gets a repeating event in her own time zone', () => {
    const q = new URL(googleLink(t, { minutes: 45 }, 'Workout: Good Habits', 'Ready', 'Asia/Shanghai', friday)).searchParams;
    expect(q.get('text')).toBe('Workout: Good Habits'); expect(q.get('dates')).toBe('20270104T173000/20270104T181500'); expect(q.get('ctz')).toBe('Asia/Shanghai'); expect(q.get('recur')).toBe('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR');
  });
  it('Apple gets the same days and time, with an alert', () => {
    for (const lang of ['en', 'zh'] as const) {
      const e = event(applePage(t, { minutes: 45 }, lang).split('?')[1], friday)!; expect(e.zh).toBe(lang === 'zh');
      for (const line of ['DTSTART:20270104T173000', 'DURATION:PT45M', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR', 'TRIGGER:-PT15M', 'BEGIN:VEVENT', 'END:VCALENDAR']) expect(e.text).toContain(`${line}\r\n`);
      for (const line of e.text.split('\r\n')) expect(new TextEncoder().encode(line).length, line).toBeLessThanOrEqual(75);
    }
  });
  it('ignores a broken or edited link', () => { for (const q of ['', 'days=9&at=100&for=30', 'days=0&at=99999&for=30', 'days=0&at=100&for=9999', 'days=0&at=x&for=30']) expect(event(q, friday), q).toBeNull(); expect(event('days=0&at=100&for=30&lang=en%0d%0aATTACH:x', friday)!.text).not.toContain('ATTACH'); });
});

describe('wrong results', () => {
  const clip = synth('squat', { range: 0, yaw: 40 }); const r = analyzeClip(clip, 'squat'); if (!r.ok) throw new Error(r.title);
  const a = (n: number, wrong?: string[]) => ({ ...combine('squat', [r], `a${n}`, `2027-01-0${n}T10:00:00Z`), ...(wrong ? { wrong } : {}) });
  it('a report gives the same result again', () => {
    const back = JSON.parse(JSON.stringify(makeReport('squat', [clip], ['depth'], ' I went lower ', a(1)))); const again = analyzeClip(back.clips[0], back.form); if (!again.ok) throw new Error(again.title);
    expect(again.reps).toBe(r.reps); expect(again.checks.map((c) => c.status)).toEqual(r.checks.map((c) => c.status)); expect(back.note).toBe('I went lower');
  });
  it('a report holds nothing personal', () => { const text = JSON.stringify(makeReport('squat', [clip], ['other'], '', { ...a(1), stills: [{ clip: 0, t: 1, aspect: 1, pose: {}, caption: 'depth', file: 'picture.jpg' }] })); expect(text).not.toContain('picture.jpg'); expect(text).not.toMatch(/file|name|kg|meal/); });
  it('stays small enough to send', () => expect(JSON.stringify(makeReport('squat', [synth('squat', { reps: 15 })], [], '')).length).toBeLessThan(600000));
  it('a refused clip can be reported too', () => expect(makeReport('squat', [clip], ['refused'], '', undefined, 'I only found one rep').said.title).toContain('one rep'));
  it('the plan ignores a check she marked as wrong', () => { const s = (w?: string[]): State => ({ ...EMPTY, analyses: [a(1), a(2, w)] }); expect(repeatedFault(s(), byId('bw-squat')!)).toBe('depth'); expect(repeatedFault(s(['depth']), byId('bw-squat')!)).toBeNull(); });
});

it('the figure for the shared picture is complete', () => { for (const id of ['goblet-squat', 'lateral-raise', 'db-row']) { const t = nodesToSvg(drawMove(id, moveKey(id), look('pale', 'light')).nodes, moveBox(id), 300, 400); expect(t).not.toMatch(/undefined|NaN|null/); expect(t.match(/<clipPath/g)?.length ?? 0).toBe(t.match(/url\(#/g)?.length ?? 0); } });
