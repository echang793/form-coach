import { foodById } from '../food';
import { Skip, suits } from '../food/limits';
import { kcalOf, plate, proteinOf, Recipe, recipeById, recipesFor, Slot } from '../food/recipes';
import { addDays, dayKey, eatenOn, proteinGoal, targetFor, trendKg } from './body';
import { State } from './state';

/** `x` is how many servings of the recipe. */
export type PlannedMeal = { slot: Slot; id: string; x: number; eaten?: true };
export const SLOTS: Record<Slot, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
const ORDER: Slot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
const SHARE: Record<Slot, number> = { breakfast: 0.25, lunch: 0.32, dinner: 0.33, snack: 0.1 };
const SIZES = [0.75, 1, 1.25, 1.5, 1.75, 2];
/** How many days ahead can be planned, today included. */
export const AHEAD = 7;

const of = (r: Recipe, x: number) => { const p = plate(r, x); return { k: kcalOf(p), p: proteinOf(p) }; };
export const dayTotal = (meals: PlannedMeal[]) => meals.reduce((t, m) => { const r = recipeById(m.id); if (!r) return t; const v = of(r, m.x); return { kcal: t.kcal + v.k, protein: t.protein + v.p }; }, { kcal: 0, protein: 0 });
/** What is still to plan. Today only the meals to come, and only the calories left. */
export function room(s: State, key: string, now = new Date()): { slots: Slot[]; kcal: number; protein: number } {
  const { target } = targetFor(s, now); const goal = proteinGoal(s.body!, trendKg(s)); if (key !== dayKey(now)) return { slots: ORDER, kcal: target, protein: goal };
  const eaten = eatenOn(s, key); const h = now.getHours(); const protein = s.meals.filter((m) => dayKey(m.date) === key).reduce((n, m) => n + proteinOf(m.items), 0);
  const left = Math.max(0, target - eaten); const slots = eaten === 0 && h < 11 ? ORDER : h < 15 ? (['lunch', 'snack', 'dinner'] as Slot[]) : left > 750 ? (['snack', 'dinner'] as Slot[]) : (['dinner'] as Slot[]);
  return { slots, kcal: left, protein: Math.max(0, goal - protein) };
}
/** A number that is the same for the same day and try, so a plan can be made again but never changes by itself. */
const seed = (key: string, turn: number) => { let h = 7 + turn * 7919; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
/** Picks meals that add up to the day's calories and reach the protein goal, without repeating what is planned nearby. */
export function planDay(s: State, key: string, turn = 0, now = new Date()): PlannedMeal[] {
  const { slots, kcal, protein } = room(s, key, now); if (kcal < 150) return [];
  const near = new Map<string, number>(); for (let d = -2; d <= 2; d++) if (d) for (const m of s.mealPlan[addDays(key, d)] ?? []) near.set(m.id, (near.get(m.id) ?? 0) + 3 - Math.abs(d));
  const total = slots.reduce((n, q) => n + SHARE[q], 0); let best: { meals: PlannedMeal[]; score: number } | null = null; let rand = seed(key, turn);
  const next = () => { rand = (rand * 1103515245 + 12345) >>> 0; return rand / 4294967296; };
  for (let t = 0; t < 160; t++) {
    const meals: PlannedMeal[] = []; let cost = 0;
    for (const slot of slots) {
      const list = recipesFor(slot, s.noFood).filter((r) => !meals.some((m) => m.id === r.id)); if (!list.length) continue;
      const r = list[Math.floor(next() * list.length)]; const want = (kcal * SHARE[slot]) / total; cost += (near.get(r.id) ?? 0) * 0.12;
      meals.push({ slot, id: r.id, x: SIZES.reduce((a, b) => (Math.abs(of(r, b).k - want) < Math.abs(of(r, a).k - want) ? b : a)) });
    }
    const score = () => { const d = dayTotal(meals); return (3 * Math.abs(d.kcal - kcal)) / kcal + (1.3 * Math.max(0, protein - d.protein)) / Math.max(20, protein); };
    // Nudge one portion at a time toward the target.
    let now2 = score(); for (let k = 0; k < 8; k++) { let move: [number, number, number] | null = null; meals.forEach((m, i) => { const at = SIZES.indexOf(m.x); for (const j of [at - 1, at + 1]) if (SIZES[j]) { m.x = SIZES[j]; const v = score(); if (v < now2 - 1e-6 && (!move || v < move[2])) move = [i, SIZES[j], v]; m.x = SIZES[at]; } }); if (!move) break; meals[move[0]].x = move[1]; now2 = move[2]; }
    if (meals.length && (!best || now2 + cost < best.score)) best = { meals, score: now2 + cost };
  }
  return best?.meals ?? [];
}
/** The next recipe for one meal, in the size closest to the one it replaces. */
export function swapMeal(s: State, key: string, at: number): PlannedMeal[] {
  const meals = s.mealPlan[key] ?? []; const m = meals[at]; const old = recipeById(m.id); const list = recipesFor(m.slot, s.noFood).filter((r) => r.id === m.id || !meals.some((x) => x.id === r.id)); if (list.length < 2 && list[0]?.id === m.id) return meals;
  const r = list[(list.findIndex((x) => x.id === m.id) + 1) % list.length]; if (!r) return meals; const want = old ? of(old, m.x).k : 400;
  return meals.map((x, i) => (i === at ? { slot: m.slot, id: r.id, x: SIZES.reduce((a, b) => (Math.abs(of(r, b).k - want) < Math.abs(of(r, a).k - want) ? b : a)) } : x));
}
/** Saves one day and forgets days that are long past. */
export const withDay = (s: State, key: string, meals: PlannedMeal[], now = new Date()): State['mealPlan'] => { const old = addDays(dayKey(now), -3); return Object.fromEntries(Object.entries({ ...s.mealPlan, [key]: meals }).filter(([k, v]) => k >= old && v.length)); };
/** Takes out planned meals that no longer fit what she eats. Eaten ones are history and stay. */
export const keepSuited = (plan: State['mealPlan'], skip: Skip[]): State['mealPlan'] => Object.fromEntries(Object.entries(plan).map(([k, v]) => [k, v.filter((m) => m.eaten || suits((recipeById(m.id)?.items ?? []).map(([id]) => ({ id })), skip))] as const).filter(([, v]) => v.length));
/** Plans every empty day from today on. Days she already has stay as they are. */
export function planAhead(s: State, days: number, skip: Skip[] | null = s.noFood, now = new Date()): State['mealPlan'] {
  let o: State = { ...s, noFood: skip }; const today = dayKey(now);
  for (let i = 0; i < days; i++) { const k = addDays(today, i); if (!o.mealPlan[k]?.length) o = { ...o, mealPlan: withDay(o, k, planDay(o, k, 0, now), now) }; }
  return o.mealPlan;
}

/** Raw or dry weight to buy for each gram on the plate, from usual cooking changes. Everything else is bought at the weight it is eaten. */
const BUY: Record<string, [number, 'dry' | 'raw' | 'drained' | 'shelled']> = {
  'white-rice': [0.36, 'dry'], 'brown-rice': [0.4, 'dry'], quinoa: [0.35, 'dry'], oatmeal: [0.17, 'dry'], pasta: [0.45, 'dry'], noodles: [0.45, 'dry'], lentils: [0.4, 'dry'], beans: [1, 'drained'], chickpeas: [1, 'drained'], tuna: [1, 'drained'], edamame: [1, 'shelled'],
  'chicken-breast': [1.35, 'raw'], beef: [1.35, 'raw'], steak: [1.3, 'raw'], pork: [1.35, 'raw'], turkey: [1.35, 'raw'], salmon: [1.25, 'raw'], fish: [1.25, 'raw'], shrimp: [1.25, 'raw'], spinach: [1.4, 'raw'], 'bok-choy': [1.2, 'raw'], mushrooms: [1.4, 'raw'],
};
/** Bought by the piece rather than by weight. */
const PIECES = ['egg', 'whole-wheat-bread', 'steamed-bun', 'tortilla', 'banana', 'apple', 'orange', 'pear', 'peach', 'tomato', 'cucumber', 'carrots', 'peppers', 'onion', 'avocado', 'sweet-potato', 'baked-potato'];
export const PANTRY = ['olive-oil', 'soy-sauce', 'honey', 'peanut-butter'];
export type Buy = { id: string; g: number; pieces?: number; state?: 'dry' | 'raw' | 'drained' | 'shelled' };
/** Everything for the meals still to come, added up. Oil, sauces and the like come back separately, to check at home. */
export function shopping(s: State, now = new Date()): { buy: Buy[]; pantry: string[]; days: number } {
  const need = new Map<string, number>(); const today = dayKey(now); const pantry = new Set<string>(); let days = 0;
  for (const [k, meals] of Object.entries(s.mealPlan)) {
    if (k < today) continue; const left = meals.filter((m) => !m.eaten && recipeById(m.id)); if (left.length) days++;
    for (const m of left) for (const a of plate(recipeById(m.id)!, m.x)) { if (PANTRY.includes(a.id!)) { pantry.add(a.id!); continue; } const [id, g] = a.id === 'congee' ? ['white-rice', a.g * 0.28] : [a.id!, a.g]; need.set(id, (need.get(id) ?? 0) + g); }
  }
  const buy = [...need].map(([id, g]): Buy => { const f = foodById(id)!; const b = BUY[id]; const raw = g * (b?.[0] ?? 1); return { id, g: Math.ceil(raw / 10) * 10, ...(b ? { state: b[1] } : {}), ...(!b && PIECES.includes(id) ? { pieces: Math.max(1, Math.ceil(raw / f.one! - 0.15)) } : {}) }; });
  return { buy: buy.sort((a, b) => b.g - a.g), pantry: [...pantry], days };
}
