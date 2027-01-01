import { addDays, Ate, dayKey, Meal } from './body';
import { State } from './state';

/** The same foods count as the same meal, whatever the order or exact amount. */
export const mealId = (items: Ate[]) => items.map((a) => (a.id ?? a.name).toLowerCase()).sort().join('+');
export const copy = (items: Ate[]): Ate[] => items.map((a) => ({ ...a }));
/** What she eats most, leaving out saved meals. Meals usually eaten around this time of day come first. */
export function usual(s: Pick<State, 'meals' | 'favorites'>, now = new Date(), most = 5): Ate[][] {
  const from = now.getTime() - 60 * 86400000; const saved = new Set(s.favorites.map((f) => mealId(f.items)));
  const seen = new Map<string, { items: Ate[]; score: number }>();
  for (const m of [...s.meals].sort((a, b) => a.date.localeCompare(b.date))) {
    const t = new Date(m.date); if (t.getTime() < from || !m.items.length) continue;
    const k = mealId(m.items); if (saved.has(k)) continue;
    const gap = Math.abs(t.getHours() - now.getHours()); const near = Math.min(gap, 24 - gap) <= 2 ? 2 : 1; const fresh = 1 - (now.getTime() - t.getTime()) / (120 * 86400000);
    seen.set(k, { items: m.items, score: (seen.get(k)?.score ?? 0) + near * fresh }); // the newest amounts win
  }
  return [...seen.values()].sort((a, b) => b.score - a.score).slice(0, most).map((x) => copy(x.items));
}
/** Everything from the day before, when this day is still empty. */
export function dayBefore(s: Pick<State, 'meals'>, key: string): Ate[] {
  const on = (k: string) => s.meals.filter((m: Meal) => dayKey(m.date) === k); return on(key).length ? [] : copy(on(addDays(key, -1)).flatMap((m) => m.items));
}
export const isSaved = (s: Pick<State, 'favorites'>, items: Ate[]) => s.favorites.some((f) => mealId(f.items) === mealId(items));
