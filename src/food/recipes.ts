import type { Ate } from '../coach/body';
import { getLang, Lang } from '../i18n';
import { ate, foodById, proteinIn } from './index';
import { Skip, suits } from './limits';
import LIST from './recipes.json';

export type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
/** One serving. Weights are of the food as eaten, so rice and meat are cooked weights. */
export type Recipe = { id: string; meal: Slot[]; min: number; en: string; zh: string; items: [string, number][]; steps: string[]; stepsZh: string[] };
export const RECIPES = LIST as unknown as Recipe[];
const BY = new Map(RECIPES.map((r) => [r.id, r]));
export const recipeById = (id: string) => BY.get(id);
export const recipeName = (r: Recipe, lang: Lang = getLang()) => (lang === 'zh' ? r.zh : r.en);
export const stepsOf = (r: Recipe, lang: Lang = getLang()) => (lang === 'zh' ? r.stepsZh : r.steps);
/** Food that comes in whole pieces stays whole: nobody cooks 1.3 eggs. */
const WHOLE: Record<string, number> = { egg: 50, tortilla: 45, 'whole-wheat-bread': 36, 'steamed-bun': 50 };
const amount = (id: string, g: number) => (WHOLE[id] ? Math.max(1, Math.round(g / WHOLE[id])) * WHOLE[id] : g < 20 ? Math.round(g) : Math.round(g / 5) * 5);
/** What goes on the plate for `x` servings. */
export const plate = (r: Recipe, x = 1): Ate[] => r.items.map(([id, g]) => ate(foodById(id)!, amount(id, g * x)));
export const kcalOf = (m: Ate[]) => m.reduce((n, a) => n + a.kcal, 0);
export const proteinOf = (m: Ate[]) => m.reduce((n, a) => n + (proteinIn(a) ?? 0), 0);
export const recipesFor = (slot: Slot, skip: Skip[] | null) => RECIPES.filter((r) => r.meal.includes(slot) && suits(r.items.map(([id]) => ({ id })), skip));
