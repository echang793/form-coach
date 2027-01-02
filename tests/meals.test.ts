import { describe, expect, it } from 'vitest';
import { addDays, dayKey, proteinGoal, targetFor, trendKg } from '../src/coach/body';
import { ideas } from '../src/coach/ideas';
import { dayTotal, planAhead, planDay, shopping, swapMeal, withDay } from '../src/coach/mealplan';
import { EMPTY, parseState, State } from '../src/coach/state';
import { foodById, ate, FOODS } from '../src/food';
import { PANTRY } from '../src/coach/mealplan';
import { dish, hasArt } from '../src/ui/foodart';
import { holds, parts, PARTS, portions, Skip, SKIPS, suits, unknownIds } from '../src/food/limits';
import { kcalOf, plate, proteinOf, RECIPES, recipeById, recipesFor, Slot } from '../src/food/recipes';

const NOW = new Date(2027, 2, 8, 8); const TODAY = dayKey(NOW);
const st = (kg = 65, goalKg = 60, more: Partial<State> = {}, sex: 'f' | 'm' = 'f'): State => ({ ...EMPTY, profile: { name: '', goal: 'fitness', level: 1, days: 3, minutes: 30, equip: [], avoid: [], enjoys: [], mains: [], tone: 'gentle', units: 'lb' }, body: { sex, born: 1995, cm: sex === 'm' ? 180 : 165, startKg: kg, startDate: '2027-03-01', goalKg, goalDate: '2027-08-01', move: 1, pledge: true }, weights: [{ date: '2027-03-01', kg }], ...more });
const SETS: (Skip[] | null)[] = [null, [], ['vegetarian'], ['vegan'], ['vegan', 'wheat'], ['dairy', 'egg', 'nuts'], ['wheat'], ['soy'], ['pork', 'shellfish'], ['meat', 'fish', 'shellfish', 'wheat'], ['vegan', 'soy'], ['vegan', 'nuts']];

describe('recipes', () => {
  it('use foods the app knows, in both languages, with sensible amounts', () => {
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
    for (const r of RECIPES) { for (const [id, g] of r.items) { expect(foodById(id), `${r.id} ${id}`).toBeTruthy(); expect(g).toBeGreaterThan(4); } expect(r.steps.length, r.id).toBe(r.stepsZh.length); expect(r.zh + r.stepsZh.join(''), r.id).not.toMatch(/[a-z]/); const k = kcalOf(plate(r)); if (r.meal.includes('snack')) { expect(k, r.id).toBeGreaterThan(120); expect(k, r.id).toBeLessThan(280); } else { expect(k, r.id).toBeGreaterThan(300); expect(k, r.id).toBeLessThan(640); } }
  });
  it('numbers in the steps match in both languages', () => { const n = (t: string[]) => (t.join(' ').match(/\d+/g) ?? []).sort().join(); for (const r of RECIPES) expect(n(r.stepsZh), r.id).toBe(n(r.steps)); });
  it('poultry is cooked to 165°F', () => { for (const r of RECIPES) if (r.items.some(([id]) => ['chicken-breast', 'turkey'].includes(id)) && r.id !== 'chicken-wrap') expect(r.steps.join(' '), r.id).toMatch(/165°F/); });
});
it('every recipe has a picture that shows at least its two main foods', () => {
  for (const r of RECIPES) { const ids = r.items.map(([id]) => id); expect(dish(ids), r.id).toBeTruthy(); const drawn = ids.filter((id) => !PANTRY.includes(id) || id === 'peanut-butter'); expect(drawn.filter((id) => !hasArt(id)), r.id).toEqual([]); }
  expect(dish(['pizza', undefined])).toBeNull(); for (const f of FOODS) expect(JSON.stringify(dish([f.id])) ?? '', f.id).not.toMatch(/NaN|undefined/);
});
describe('what she does not eat', () => {
  it('only names foods that exist', () => expect(unknownIds()).toEqual([]));
  it('knows the obvious ones', () => {
    const yes: [string, string][] = [['egg', 'egg'], ['omelette', 'egg'], ['mayonnaise', 'egg'], ['soy-sauce', 'wheat'], ['soy-sauce', 'soy'], ['tofu', 'soy'], ['greek-yogurt', 'dairy'], ['butter', 'dairy'], ['granola', 'nuts'], ['peanut-butter', 'nuts'], ['almond-milk', 'nuts'], ['shrimp', 'shellfish'], ['paella', 'shellfish'], ['salmon', 'fish'], ['chicken-breast', 'meat'], ['bacon', 'meat'], ['steak', 'meat'], ['bacon', 'pork'], ['steak', 'beef'], ['oatmeal', 'wheat'], ['whole-wheat-bread', 'wheat'], ['steamed-bun', 'wheat'], ['tortilla', 'wheat'], ['kung-pao-chicken', 'nuts'], ['pad-thai', 'nuts']];
    for (const [id, p] of yes) expect(holds(id, p as never), `${id} has ${p}`).toBe(true); for (const id of ['apple', 'white-rice', 'broccoli', 'quinoa', 'lentils']) for (const p of PARTS) expect(holds(id, p), `${id} ${p}`).toBe(false);
  });
  it('vegan covers every animal food, honey too', () => { expect(parts(['vegan']).sort()).toEqual(['dairy', 'egg', 'fish', 'meat', 'shellfish']); expect(suits([{ id: 'honey' }], ['vegan'])).toBe(false); expect(suits([{ id: 'honey' }], [])).toBe(true); });
  it('no plan or idea ever includes something she said she skips', () => {
    for (const skip of SETS) for (const [kg, goal] of [[55, 55], [80, 65], [60, 66]]) {
      const s = st(kg, goal, { noFood: skip }); const plan = planAhead(s, 7, skip, NOW); const out = skip === null ? ['pork', 'shellfish', 'nuts'] as const : parts(skip);
      for (const m of Object.values(plan).flat()) for (const [id] of recipeById(m.id)!.items) for (const p of out) expect(holds(id, p), `${skip} ${m.id} ${id}`).toBe(false);
      for (const x of ideas(s, NOW).list) for (const i of x.items) for (const p of out) expect(holds(i.id!, p), `${skip} idea ${i.id}`).toBe(false);
    }
  }, 60000);
  it('a past meal is no longer suggested once it breaks a rule', () => { const s = st(65, 60, { favorites: [{ id: 'f', items: [ate(foodById('steak')!, 170)] }], noFood: ['vegetarian'] }); expect(ideas(s, NOW).list.flatMap((x) => x.items.map((i) => i.id))).not.toContain('steak'); });
  it('every choice leaves at least two options for each meal', () => { for (const skip of [...SETS, ...(Object.keys(SKIPS) as Skip[]).map((k) => [k])]) for (const slot of ['breakfast', 'lunch', 'dinner', 'snack'] as Slot[]) expect(recipesFor(slot, skip).length, `${skip} ${slot}`).toBeGreaterThanOrEqual(2); });
});
describe('the meal plan', { timeout: 60000 }, () => {
  it('lands close to the calorie target and protein goal, for many people', () => {
    for (const [kg, goal, sex] of [[50, 50, 'f'], [65, 60, 'f'], [90, 70, 'f'], [70, 75, 'm'], [100, 85, 'm']] as const) for (const skip of SETS) {
      const s = st(kg, goal, { noFood: skip }, sex); const t = targetFor(s, NOW).target; const p = proteinGoal(s.body!, trendKg(s));
      for (const [k, meals] of Object.entries(planAhead(s, 5, skip, NOW))) { const d = dayTotal(meals); const who = `${kg} ${skip} ${k}`; expect(Math.abs(d.kcal - t) / t, who).toBeLessThan(0.1); expect(d.protein, `${who} protein of ${p}`).toBeGreaterThan(p * (skip?.includes('vegan') ? (skip.includes('soy') ? 0.45 : 0.6) : 0.8)); expect(meals.map((m) => m.slot)).toEqual(['breakfast', 'lunch', 'snack', 'dinner']); }
    }
  }, 60000);
  it('varies from day to day, and stays the same once made', () => { const s = st(65, 60, { noFood: [] }); const plan = planAhead(s, 5, [], NOW); expect(new Set(Object.values(plan).flat().map((m) => m.id)).size).toBeGreaterThan(12); expect(planAhead({ ...s, mealPlan: plan }, 5, [], NOW)).toEqual(plan); expect(planDay(s, TODAY, 1, NOW)).not.toEqual(planDay(s, TODAY, 0, NOW)); });
  it('later in the day it only plans what is left', () => { const s = st(65, 60, { noFood: [], meals: [{ id: 'a', date: new Date(2027, 2, 8, 9).toISOString(), items: [{ name: 'x', g: 0, kcal: 900 }] }] }); const eve = new Date(2027, 2, 8, 18); const m = planDay(s, TODAY, 0, eve); expect(m.every((x) => ['snack', 'dinner'].includes(x.slot))).toBe(true); const left = targetFor(s, eve).target - 900; expect(Math.abs(dayTotal(m).kcal - left) / left).toBeLessThan(0.25); });
  it('swapping changes one meal and keeps its size', () => { const s = st(65, 60, { noFood: [] }); const plan = planAhead(s, 1, [], NOW); const a = plan[TODAY]; const b = swapMeal({ ...s, mealPlan: plan }, TODAY, 1); expect(b[1].id).not.toBe(a[1].id); expect(b.filter((_, i) => i !== 1)).toEqual(a.filter((_, i) => i !== 1)); const k = (m: typeof a[0]) => kcalOf(plate(recipeById(m.id)!, m.x)); expect(Math.abs(k(a[1]) - k(b[1]))).toBeLessThan(170); });
  it('the shopping list adds up dry and raw weights and skips what was eaten', () => {
    const s = st(65, 60, { noFood: [], mealPlan: { [TODAY]: [{ slot: 'lunch', id: 'chicken-rice-broccoli', x: 1 }, { slot: 'dinner', id: 'tomato-egg-rice', x: 1, eaten: true }], [addDays(TODAY, 1)]: [{ slot: 'lunch', id: 'chicken-rice-broccoli', x: 2 }, { slot: 'breakfast', id: 'eggs-toast', x: 1 }], [addDays(TODAY, -1)]: [{ slot: 'lunch', id: 'steak-potato', x: 1 }] } });
    const l = shopping(s, NOW); const g = (id: string) => l.buy.find((b) => b.id === id); expect(g('white-rice')).toMatchObject({ state: 'dry', g: 180 }); expect(g('chicken-breast')).toMatchObject({ state: 'raw' }); expect(g('egg')!.pieces).toBe(2); expect(g('steak')).toBeUndefined(); expect(l.pantry).toEqual(['olive-oil']); expect(l.days).toBe(2);
  });
  it('old days are dropped, and damaged plans never stop the app', () => { const s = st(65, 60, { mealPlan: { '2027-02-01': [{ slot: 'lunch', id: 'eggs-toast', x: 1 }] } }); expect(Object.keys(withDay(s, TODAY, planDay(s, TODAY, 0, NOW), NOW))).toEqual([TODAY]); const b = parseState(JSON.stringify({ ...s, mealPlan: { a: 'x', b: [null], c: [{ slot: 'lunch', id: 'gone', x: 1 }] }, noFood: 'x', myFoods: [null, { name: 'a', kcal: 5 }] })); expect(Object.keys(b.mealPlan)).toEqual(['c']); expect(b.noFood).toBeNull(); expect(b.myFoods).toHaveLength(1); expect(shopping(b, NOW).buy).toEqual([]); });
});
it('fruit and vegetables are counted in 80 g portions, without potatoes, and beans once', () => {
  const f = (id: string, g: number) => ate(foodById(id)!, g); expect(portions([f('broccoli', 160)])).toBe(2); expect(portions([f('baked-potato', 300), f('orange-juice', 250)])).toBe(0); expect(portions([f('beans', 400)])).toBe(1); expect(portions([f('apple', 180), f('tomato', 60)])).toBe(3); expect(proteinOf([f('egg', 100)])).toBeGreaterThan(12);
});
