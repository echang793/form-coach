// @ts-expect-error The app itself has no Node types.
import { readFileSync, readdirSync } from 'fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readBackup, backupText } from '../src/coach/backup';
import { targetFor } from '../src/coach/body';
import { byId, LIBRARY } from '../src/coach/library';
import { nextSession, routineSession, todaySession } from '../src/coach/planner';
import { bests, showBest } from '../src/coach/records';
import { EMPTY, parseState, State } from '../src/coach/state';
import { FORMS } from '../src/engine/forms';
import { foodById } from '../src/food';
import { recipeById, RECIPES } from '../src/food/recipes';

/**
 * Promises to people who already use the app. Each file in tests/saved is real saved data from a past version.
 * Never edit or delete one. Add a new file after a release that saves something new. If a test here fails, fix the app, not the test.
 */
const files = readdirSync('tests/saved').filter((f: string) => f.endsWith('.json')) as string[];
const disk = new Map<string, string>(); let full = false;
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: async (k: string) => disk.get(k) ?? null, setItem: async (k: string, v: string) => { if (full && k.endsWith('.copy')) throw new Error('full'); disk.set(k, v); }, multiRemove: async (k: string[]) => { k.forEach((x) => disk.delete(x)); } } }));
vi.mock('../src/files', () => ({ initFiles: async () => {} }));
const KEY = 'form-coach.state'; const fresh = async () => { vi.resetModules(); return import('../src/store'); };
beforeEach(() => { disk.clear(); full = false; });

describe.each(files)('data saved on %s', (f) => {
  const text = readFileSync(`tests/saved/${f}`, 'utf8') as string; const old = JSON.parse(text); const s = parseState(text);
  it('opens with nothing missing', () => { const { finished: _, ...rest } = old; expect(s).toMatchObject(rest); for (const k of ['workouts', 'analyses', 'meals', 'weights', 'measures', 'favorites', 'routines', 'chat', 'closed', 'noFood', 'mealPlan', 'bought', 'myFoods'] as const) if (k in old) expect(s[k], k).toEqual(old[k]); });
  it('still plans, shows records and knows every exercise and food in it', () => {
    for (const w of s.workouts) for (const e of w.exercises) expect(byId(e.id), e.id).toBeTruthy();
    for (const m of s.meals) for (const i of m.items) if (i.id) expect(foodById(i.id), i.id).toBeTruthy(); for (const a of s.analyses) for (const c of a.checks) expect(FORMS[a.form].checks.some((d) => d.id === c.id), `${a.form} ${c.id}`).toBe(true);
    expect(nextSession(s).items.length).toBeGreaterThan(0); expect(todaySession(s).items.length).toBeGreaterThan(0); for (const r of s.routines) expect(routineSession(s, r).items.length).toBeGreaterThan(0); for (const b of Object.values(bests(s.workouts))) expect(showBest(b, 'lb')).toBeTruthy(); if (s.body) expect(targetFor(s).target).toBeGreaterThan(1000);
  });
  it('survives a backup and a restore', () => expect(readBackup(backupText(s, {})).state).toEqual(s));
  it('loads from the same place on the phone', async () => { disk.set(KEY, text); const st = await fresh(); expect(await st.load()).toBeNull(); await st.saved(); expect(st.getState()).toEqual(s); expect(disk.get(KEY)).toBe(text); });
});
it('no exercise or form check that people may have logged is ever removed or renamed', () => {
  const LIB = 'box-squat bw-squat goblet-squat leg-press wall-sit split-squat-hold reverse-lunge db-reverse-lunge step-up wall-pushup incline-pushup pushup tempo-pushup db-floor-press chest-press db-row band-row cable-row lat-pulldown pullup assisted-pullup dead-hang foot-pullup slow-negative prone-y towel-row bodyweight-hinge rdl leg-curl glute-bridge short-bridge single-leg-bridge hip-thrust side-steps knee-raise straight-leg-raise dead-bug knee-plank plank side-plank standing-march curl band-curl complex complex-knees db-press lateral-raise arm-circles hip-flexor open-book cat-cow ankle-rock calf-stretch chest-opener jumping-jack fast-march step-jack leg-extension calf-raise bulgarian db-bench-press band-pullapart donkey-kick bird-dog crunch superman leg-raise hollow-hold hammer-curl tri-extension kickback pushdown front-raise child-pose cobra down-dog forward-fold knee-hug quad-stretch high-knees butt-kicks mountain-climber squat-jump'.split(' ');
  const now = LIBRARY.map((e) => e.id); expect(LIB.filter((id) => !now.includes(id))).toEqual([]); expect(now.filter((id) => !LIB.includes(id)), 'add new ids to this list').toEqual([]);
  const F = 'plank pullup kneeRaise curl complex pushup squat lunge bridge rdl db-press lateral-raise side-plank hip-thrust db-row wall-sit'.split(' '); expect(Object.keys(FORMS).sort()).toEqual([...F].sort());
});
it('no recipe people may have planned is ever removed or renamed', () => { const R = 'oats-berries eggs-toast tofu-scramble congee-egg yogurt-bowl peanut-oats bun-soymilk avocado-egg cottage-peach rice-egg-edamame quinoa-fruit sweet-potato-hash chicken-rice-broccoli salmon-sweet-potato tomato-egg-rice tofu-bok-choy lentil-stew chicken-wrap beef-peppers chickpea-salad tuna-pasta bean-bowl shrimp-quinoa fish-potato tofu-mushrooms chicken-noodles pork-cabbage egg-fried-rice turkey-chili edamame-quinoa lentil-curry steak-potato yogurt-strawberries apple-peanut edamame-snack egg-orange hummus-carrots soy-banana cottage-pineapple almonds-pear chickpeas-crisp tofu-potato tofu-beans tofu-bites'.split(' '); expect(R.filter((id) => !recipeById(id))).toEqual([]); expect(RECIPES.map((r) => r.id).filter((id) => !R.includes(id)), 'add new ids to this list').toEqual([]); });
describe('if saved data is ever unreadable', () => {
  const text = readFileSync(`tests/saved/${files[0]}`, 'utf8') as string;
  it('the daily copy is used, and the unreadable data is kept', async () => {
    disk.set(KEY, text); const a = await fresh(); await a.load(); await a.saved(); disk.set(KEY, text.slice(0, 500)); const st = await fresh(); expect(await st.load()).toMatch(/copy/); await st.saved(); expect(st.getState().workouts).toEqual(JSON.parse(text).workouts); expect(disk.get(`${KEY}.damaged`)).toBe(text.slice(0, 500)); expect(await (await fresh()).load()).toBeNull();
  });
  it('without a copy the app stops instead of starting over, and overwrites nothing', async () => { disk.set(KEY, '{"v":1,"broken'); const st = await fresh(); await expect(st.load()).rejects.toThrow(); expect(disk.get(KEY)).toBe('{"v":1,"broken'); });
  it('a full phone does not stop it opening', async () => { full = true; disk.set(KEY, text); const st = await fresh(); expect(await st.load()).toBeNull(); expect(st.getState().profile).toBeTruthy(); });
  it('deleting everything removes the copies too', async () => { disk.set(KEY, text); const st = await fresh(); await st.load(); await st.saved(); expect(disk.has(`${KEY}.copy`)).toBe(true); st.update(() => ({ ...EMPTY }) as State); st.forgetCopies(); await new Promise((r) => setTimeout(r, 10)); expect([...disk.keys()]).toEqual([KEY]); expect(JSON.parse(disk.get(KEY)!).profile).toBeNull(); });
});
