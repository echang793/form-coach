import { describe, expect, it } from 'vitest';
import { addDays, Body, bodyNow, currentPlan, dailyUse, dayKey, floorFor, learned, ordinary, planFor, resting, targetFor } from '../src/coach/body';
import { EMPTY, State } from '../src/coach/state';
const NOW = new Date(2027, 2, 20, 9); const START = addDays(dayKey(NOW), -50);
const B: Body = { sex: 'f', born: 1995, cm: 165, startKg: 70, startDate: START, goalKg: 62, goalDate: '2027-08-01', move: 1, pledge: true };
const P = { name: '', goal: 'fitness', level: 1, days: 3, minutes: 30, equip: [], avoid: [], enjoys: [], mains: [], tone: 'gentle', units: 'lb' } as NonNullable<State['profile']>;
describe('how much she moves', () => {
  it('more steps always mean more burned, by a believable amount', () => {
    let last = 0; for (const steps of [0, 2000, 5000, 8000, 12000, 20000]) { const v = ordinary({ ...B, steps }, 70, NOW); expect(v).toBeGreaterThan(last); last = v; const pal = v / resting(B, 70, NOW); expect(pal).toBeGreaterThanOrEqual(1.2); expect(pal).toBeLessThan(1.75); }
    const per = (ordinary({ ...B, steps: 10000 }, 70, NOW) - ordinary({ ...B, steps: 0 }, 70, NOW)) / 10; expect(per, 'calories for 1,000 steps').toBeGreaterThan(18); expect(per).toBeLessThan(40);
  });
  it('without steps nothing changes for people already using the app', () => { for (const [m, f] of [[1, 1.3], [2, 1.45], [3, 1.6]] as const) expect(ordinary({ ...B, move: m }, 70, NOW)).toBeCloseTo(resting(B, 70, NOW) * f, 5); });
  it('few steps never lower the number for physical work', () => expect(ordinary({ ...B, move: 3, steps: 1000 }, 70, NOW)).toBe(ordinary({ ...B, move: 3 }, 70, NOW)));
  it('the parts add up to the total, and the cut stays inside the safe limits', () => { for (const steps of [undefined, 3000, 9000, 15000]) for (const adj of [undefined, -100, 150]) { const q = planFor({ ...B, steps, adj }, P, 70, NOW); const { rest, move, train, adj: a } = q.parts; expect(rest + move + train + a).toBe(q.use); expect(move).toBeGreaterThan(0); expect(q.target).toBeGreaterThanOrEqual(floorFor(B)); expect(q.use - q.target).toBeLessThanOrEqual(q.use * 0.25 + 10); } });
});
/** A person who truly burns `real` a day and logs what she eats, with a jumpy scale. */
function person(real: (kg: number) => number, eat: number, o: { days?: number; logged?: number; noise?: number; seen?: number } = {}): State {
  const { days = 50, logged = 1, noise = 0.5, seen = 1 } = o; let kg = 70; let r = 11; const rnd = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648 - 0.5; }; const s: State = { ...EMPTY, profile: P, body: B, weights: [], meals: [], closed: [] };
  for (let i = 0; i <= days; i++) { const k = addDays(START, i); kg += (eat - real(kg)) / 7700; if (i % 3 === 0) s.weights.push({ date: k, kg: kg + rnd() * 2 * noise }); if (rnd() + 0.5 < logged) { s.meals.push({ id: k, date: new Date(`${k}T12:00:00`).toISOString(), items: [{ name: 'food', g: 0, kcal: Math.round(eat * seen) }] }); s.closed.push(k); } }
  return s;
}
const formula = (kg: number) => dailyUse(B, P, kg, NOW);
describe('learning from her own logs', () => {
  it('moves toward the truth, and not past it', () => {
    for (const off of [-250, 250, 400]) { const s = person((kg) => formula(kg) + off, 1600); const a = learned(s, NOW); expect(Math.sign(a), `${off}`).toBe(Math.sign(off)); expect(Math.abs(a), `${off}`).toBeLessThan(Math.abs(off)); expect(currentPlan(s, NOW).parts.adj).toBe(a); }
  });
  it('stays small when the formula was right', () => expect(Math.abs(learned(person(formula, 1600), NOW))).toBeLessThanOrEqual(100));
  it('waits for enough days, weigh-ins and full logs', () => { const s = person((kg) => formula(kg) + 400, 1600); expect(learned({ ...s, closed: s.closed.slice(0, 20) }, NOW)).toBe(0); expect(learned({ ...s, weights: s.weights.slice(-4) }, NOW)).toBe(0); expect(learned({ ...s, body: { ...B, startDate: addDays(dayKey(NOW), -20) } }, NOW)).toBe(0); expect(learned({ ...s, body: null }, NOW)).toBe(0); });
  it('unlogged snacks can only lower the target a little, never under the floor', () => { const s = person(formula, 1700, { seen: 0.7 }); expect(learned(s, NOW)).toBeGreaterThanOrEqual(-0.081 * formula(70)); expect(targetFor(s, NOW).target).toBeGreaterThanOrEqual(floorFor(B)); });
  it('is never saved with her data', () => { const s = person((kg) => formula(kg) + 400, 1600); expect(bodyNow(s, NOW).adj).toBeGreaterThan(0); expect(s.body!.adj).toBeUndefined(); });
});
