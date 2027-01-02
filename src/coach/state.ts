import { Analysis, FormId } from '../engine/types';
import type { Ate, Body, Meal, Weigh } from './body';
import { Avoid, Equip } from './library';
import type { Measure } from './measure';
import type { PlannedMeal } from './mealplan';
import type { Skip } from '../food/limits';

export type Goal = 'strength' | 'muscle' | 'fitness' | 'mobility' | 'endurance';
export type Tone = 'gentle' | 'direct' | 'detailed';
export type Activity = 'run' | 'yoga' | 'pilates';
export type Profile = {
  name: string; goal: Goal; level: 1 | 2 | 3; days: number; minutes: number;
  equip: Equip[]; avoid: Avoid[]; enjoys: Activity[];
  /** The exercises this person mainly does. They lead the plan and the form check list. */
  mains: FormId[]; tone: Tone; units: 'lb' | 'kg';
};
export type SetLog = { reps: number; weight: number; done: boolean };
export type Effort = 'easy' | 'ok' | 'hard';
export type LoggedExercise = { id: string; sets: SetLog[]; effort: Effort | null };
/** How she feels today. 'legs' and 'arms' mean sore there; 'arms' covers the chest and back too. */
export type Mood = 'short' | 'tired' | 'legs' | 'arms' | 'noKit';
export const MOODS: Record<Mood, string> = { short: 'Only 15 minutes', tired: 'Tired', legs: 'Sore legs', arms: 'Sore upper body', noKit: 'No equipment' };
export type Workout = { id: string; date: string; title: string; kind: 'strength' | 'activity'; slot: number; minutes?: number;
  /** Made easier on purpose, so it isn't used to set the next weights. */
  light?: true;
  /** Only used while a workout is under way. */
  startedAt?: number; warm?: { ids: string[]; at: number; /** When this move started. Null until she taps Start. */ from: number | null }; step?: number; restUntil?: number; notes?: string; exercises: LoggedExercise[] };
export type Msg = { id: string; from: 'you' | 'coach'; text: string; action?: Action;
  /** True when this message went to, or came from, the online coach. */
  online?: boolean };
export type Action =
  | { kind: 'swap'; from: string; to: string; label: string; used?: boolean }
  | { kind: 'go'; to: 'today' | 'food' | 'check' | 'progress' | 'profile'; label: string };
export type State = {
  v: 1; profile: Profile | null; workouts: Workout[]; analyses: Analysis[]; chat: Msg[];
  swaps: Record<string, string>;
  /** Exercises that hurt. The planner leaves them out until the user brings them back. */
  paused: Record<string, string>;
  draft: Workout | null;
  /** Personal targets: best reps in a set, or seconds held. */
  targets: Record<string, number>;
  /** The workout whose summary is still on screen. */
  finished: string | null;
  /** Where she is on the way to more pull-ups. `movedBy` is the workout that earned the latest step. */
  pullup: { step: PullStep; since: string; movedBy?: string } | null;
  routines: Routine[];
  /** The week (its Monday) whose recap was dismissed. */
  recapSeen: string | null;
  /** Weight plan. Null when she only wants workouts and form checks. */
  body: Body | null;
  weights: Weigh[];
  measures: Measure[];
  meals: Meal[];
  /** Meals she saved to use again. */
  favorites: { id: string; items: Ate[] }[];
  /** What she doesn't eat. Null until she has been asked. */
  noFood: Skip[] | null;
  /** Planned meals by day, such as 2026-12-31. */
  mealPlan: Record<string, PlannedMeal[]>;
  /** Shopping list items already in the basket. */
  bought: string[];
  /** Foods she typed in herself, remembered for next time. Calories and protein are for one serving. */
  myFoods: { name: string; kcal: number; p?: number }[];
  /** Days she marked as fully logged, such as 2026-12-31. */
  closed: string[];
  /** When a backup was last saved, and when she last chose to do it later. */
  lastBackup: string | null; backupLater: string | null;
  /** What she said about one day, such as 2026-12-31. It is ignored on any other day. */
  today: { date: string; mood: Mood[] } | null;
  /** The week (its Monday) in which she turned down an easier week. */
  easySkip: string | null;
  voice: boolean;
  theme: 'auto' | 'light' | 'dark';
  /** Null follows the phone until she picks one. */
  lang: 'en' | 'zh' | null;
  /** Who the drawings show. */
  figure: 'woman' | 'man';
  /** Skin tone of the drawn figure. */
  skin: 'pale' | 'tan' | 'brown' | 'deep';
  /** Days count from Monday as 0. */
  reminders: { days: number[]; hour: number; minute: number } | null;
  /** Online coach: off unless she turns it on. */
  online: { on: boolean; code: string };
};
export type PullStep = 'hang' | 'lower' | 'help' | 'full';
export type Routine = { id: string; name: string; items: { id: string; sets: number; reps: number }[] };
export const EMPTY: State = { v: 1, profile: null, workouts: [], analyses: [], chat: [], swaps: {}, paused: {}, draft: null, targets: {}, finished: null, pullup: null, routines: [], recapSeen: null, figure: 'woman', lastBackup: null, backupLater: null, body: null, weights: [], measures: [], meals: [], favorites: [], noFood: null, mealPlan: {}, bought: [], myFoods: [], closed: [], today: null, easySkip: null, voice: true, theme: 'auto', lang: null, skin: 'pale', reminders: null, online: { on: false, code: '' } };

export const GOALS: Record<Goal, string> = { strength: 'Get stronger', muscle: 'Build muscle', fitness: 'Feel fitter', mobility: 'Move better', endurance: 'Improve cardio' };
export const ACTIVITIES: Record<Activity, string> = { run: 'Running', yoga: 'Yoga', pilates: 'Pilates' };
export const AVOIDS: Record<Avoid, string> = { deepKnee: 'Deep knee bending', hinge: 'Loaded bending over', overhead: 'Reaching overhead', wrists: 'Weight on wrists', impact: 'Jumping', floor: 'Getting on the floor' };
export const EQUIPS: Record<Equip, string> = { dumbbells: 'Dumbbells', bands: 'Bands', bench: 'Bench', bar: 'Pull-up bar', station: 'Leg raise station', gym: 'Gym machines' };

/** Rejects damaged or unrelated files before they can replace real data. */
export function parseState(text: string): State {
  const s = JSON.parse(text);
  const list = (v: unknown) => Array.isArray(v);
  if (!s || s.v !== 1 || !list(s.workouts) || !list(s.analyses) || !list(s.chat) || (s.profile && (typeof s.profile.goal !== 'string' || !(s.profile.goal in GOALS) || !list(s.profile.equip) || !list(s.profile.avoid) || !list(s.profile.enjoys)))) {
    throw new Error('This is not a Good Habits backup.');
  }
  if (s.workouts.some((w: Workout) => !w || !w.date || !list(w.exercises)) || s.analyses.some((a: Analysis) => !a || !a.form || !list(a.checks) || !list(a.stills))) {
    throw new Error('This backup is damaged.');
  }
  if (s.profile && !list(s.profile.mains)) s.profile.mains = []; // saved before main exercises existed
  delete s.pictures; // kept apart from the saved state, see backup.ts
  return { ...EMPTY, ...s, swaps: s.swaps ?? {}, paused: s.paused ?? {}, targets: s.targets ?? {}, finished: null, figure: s.figure === 'man' ? 'man' : 'woman', body: s.body && typeof s.body.cm === 'number' && typeof s.body.goalKg === 'number' ? s.body : null, weights: list(s.weights) ? s.weights.filter((w: Weigh) => w && typeof w.kg === 'number' && w.date) : [], measures: list(s.measures) ? s.measures.filter((m: Measure) => m && m.date && (typeof m.waist === 'number' || typeof m.hips === 'number')) : [], today: s.today && list(s.today.mood) ? s.today : null, meals: list(s.meals) ? s.meals.filter((m: Meal) => m && m.date && list(m.items)) : [], favorites: list(s.favorites) ? s.favorites.filter((m: Meal) => m && m.id && list(m.items)) : [], noFood: list(s.noFood) ? s.noFood : null, mealPlan: Object.fromEntries(Object.entries(s.mealPlan && typeof s.mealPlan === 'object' ? (s.mealPlan as State['mealPlan']) : {}).filter(([, v]) => list(v) && v.every((m) => m && m.slot && m.id && m.x > 0))), bought: list(s.bought) ? s.bought : [], myFoods: list(s.myFoods) ? s.myFoods.filter((f: State['myFoods'][number]) => f && f.name && typeof f.kcal === 'number') : [], closed: list(s.closed) ? s.closed : [], lang: s.lang === 'en' || s.lang === 'zh' ? s.lang : null, routines: list(s.routines) ? s.routines.filter((r: Routine) => r && r.id && list(r.items)) : [], online: { ...EMPTY.online, ...s.online } };
}
