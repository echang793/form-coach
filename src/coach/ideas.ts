import { ate, foodById, proteinIn } from '../food';
import { Ate, dayKey, proteinGoal, targetFor, trendKg } from './body';
import { mealId, usual } from './meals';
import { State } from './state';
import { suits } from '../food/limits';
import { plate, RECIPES } from '../food/recipes';

/** Simple meals for when her own don't fit. Each is a list of foods and grams. Anything she doesn't eat is left out below. */
const SIMPLE: [string, number][][] = [
  [['chicken-breast', 120], ['white-rice', 158], ['broccoli', 90]], [['salmon', 140], ['brown-rice', 195], ['asparagus', 100]], [['tofu', 180], ['bok-choy', 88], ['white-rice', 158]],
  [['tomato-and-egg', 200], ['white-rice', 158]], [['beef-stir-fry', 250], ['white-rice', 158]], [['fish', 120], ['sweet-potato', 150], ['green-beans', 90]], [['chicken-salad', 300]], [['turkey-sandwich', 170], ['apple', 180]],
  [['greek-yogurt', 170], ['blueberries', 75]], [['greek-yogurt', 170], ['banana', 118], ['granola', 40]], [['egg', 100], ['whole-wheat-bread', 72]], [['egg', 100], ['avocado-toast', 90]], [['lentil-soup', 300], ['whole-wheat-bread', 72]],
  [['congee', 350], ['egg', 100]], [['soy-milk', 244], ['steamed-bun', 100]], [['cottage-cheese', 105], ['peach', 150]], [['edamame', 80], ['orange', 140]], [['apple', 180], ['cheese', 21]], [['chicken-breast', 120], ['pasta', 210], ['spinach', 93]], [['chickpeas', 180], ['brown-rice', 195], ['plain-salad', 120]],
];
const kcal = (m: Ate[]) => m.reduce((n, a) => n + a.kcal, 0); const grams = (m: Ate[]) => m.reduce((n, a) => n + (proteinIn(a) ?? 0), 0);
export type Ideas = { left: number; protein: number; list: { items: Ate[]; hers: boolean }[] };
/** Up to three meals that fit what is left of today, shared over the meals still to come. Her own come first when they fit about as well. */
export function ideas(s: State, now = new Date()): Ideas {
  const today = s.meals.filter((m) => dayKey(m.date) === dayKey(now)); const foods = today.flatMap((m) => m.items);
  const left = Math.round(targetFor(s, now).target - kcal(foods)); const protein = Math.max(0, Math.round(proteinGoal(s.body!, trendKg(s)) - grams(foods)));
  if (left < 150) return { left, protein, list: [] };
  const h = now.getHours(); let meals = h < 10 ? 3 : h < 15 ? 2 : 1; while (meals > 1 && left / meals < 250) meals--;
  const room = Math.min(800, left / meals); const want = Math.min(45, protein / meals);
  const all = [...s.favorites.map((f) => ({ items: f.items, hers: true })), ...usual(s, now, 30).map((items) => ({ items, hers: true })), ...SIMPLE.map((m) => ({ items: m.map(([id, g]) => ate(foodById(id)!, g)), hers: false })), ...RECIPES.map((r) => ({ items: plate(r), hers: false }))].filter((x) => (x.hers && s.noFood === null) || suits(x.items, s.noFood));
  const had = new Set(today.map((m) => mealId(m.items))); const taken: string[][] = [];
  const score = (x: { items: Ate[]; hers: boolean }) => -Math.abs(kcal(x.items) - room) / room - (0.8 * Math.max(0, want - grams(x.items))) / Math.max(10, want) + (x.hers ? 0.35 : 0);
  const list = all.filter((x) => { const k = kcal(x.items); return k >= room * 0.4 && k <= Math.min(left, room * 1.1) && !had.has(mealId(x.items)); }).sort((a, b) => score(b) - score(a))
    // Three different meals: no two share their main protein or most of their foods.
    .filter((x) => { const k = x.items.map((a) => a.id ?? a.name); const main = [...x.items].sort((a, b) => (proteinIn(b) ?? 0) - (proteinIn(a) ?? 0))[0]; const m = main.id ?? main.name; if (taken.some((t) => t.includes(m) || k.filter((i) => t.includes(i)).length > 1)) return false; taken.push(k); return true; }).slice(0, 3);
  return { left, protein, list };
}
