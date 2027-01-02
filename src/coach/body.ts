import { Profile, State, Workout } from './state';

/** Everything needed to plan weight. Null in `State` when she only wants workouts. Kilograms and centimeters inside, whatever she sees. */
export type Body = {
  /** Only used to pick the calorie formula. */
  sex: 'f' | 'm'; born: number; cm: number; startKg: number; startDate: string; goalKg: number; goalDate: string;
  /** How active an ordinary day is, without workouts. */
  move: 1 | 2 | 3; pledge: boolean;
  /** Average steps on an ordinary day, if she knows them. More exact than `move`. */
  steps?: number;
  /** Calories a day to add to the formula, worked out from her own logs. Never saved: `bodyNow` fills it in. */
  adj?: number;
};
export type Weigh = { date: string; kg: number };
export type Ate = { name: string; id?: string; g: number; kcal: number;
  /** Grams of protein. Missing on meals logged before protein was counted. */
  p?: number };
export type Meal = { id: string; date: string; items: Ate[] };

export const KG_PER_LB = 0.45359237;
const DAY = 86400000;
/** Energy in a kilogram of body weight. A rule of thumb: real change is slower and bumpier. */
const KCAL_PER_KG = 7700;
export const MOVES: Record<1 | 2 | 3, string> = { 1: 'Mostly sitting', 2: 'On my feet for part of the day', 3: 'Physical work most of the day' };
const MOVE_FACTOR = { 1: 1.3, 2: 1.45, 3: 1.6 } as const;
/** How hard each activity is compared with resting, from the Compendium of Physical Activities. */
const MET = { strength: 3.5, cardio: 5, Running: 7, Yoga: 2.5, Pilates: 3 } as const;
/** Ready-made stretching sessions, which use much less energy than lifting. */
const GENTLE = ['Full-body stretch', 'Desk break', 'Before bed'];
export const MIN_AGE = 18;

export const dayKey = (d: Date | string | number) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/** Noon, so that daylight saving never moves a day. */
export const fromKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (k: string, n: number) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d); };
export const daysBetween = (a: string, b: string) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / DAY);
export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;
export const toUnit = (kg: number, units: Profile['units']) => Math.round((units === 'lb' ? kg / KG_PER_LB : kg) * 10) / 10;
export const fromUnit = (v: number, units: Profile['units']) => (units === 'lb' ? v * KG_PER_LB : v);
export const age = (b: Pick<Body, 'born'>, now = new Date()) => now.getFullYear() - b.born;

/** Mifflin-St Jeor, the usual estimate of what a body uses at rest. */
export const resting = (b: Body, kg: number, now = new Date()) => 10 * kg + 6.25 * b.cm - 5 * age(b, now) + (b.sex === 'm' ? 5 : -161);
/** Extra energy from a workout, on top of what resting would have used. */
export const workoutKcal = (w: Pick<Workout, 'title' | 'kind' | 'minutes'>, kg: number) => {
  const met = GENTLE.includes(w.title) ? 2.3 : w.kind === 'activity' ? MET[w.title as 'Running'] ?? MET.Pilates : ['Conditioning', 'Quiet cardio', 'Fast cardio'].includes(w.title) ? MET.cardio : MET.strength;
  return Math.round(((met - 1) * kg * Math.min(w.minutes ?? 30, 240)) / 60);
};
/** Walking costs about half a calorie for each kilogram and kilometer beyond resting, and a step is about 41% of height. */
const stepKcal = (b: Body, kg: number) => (b.steps ?? 0) * ((0.414 * b.cm) / 100000) * 0.5 * kg;
/**
 * An ordinary day without workouts. Steps replace the rough answer when she has given them: 1.2 times resting covers sitting, standing and digesting.
 * Physical work is more than steps, so there the larger of the two counts.
 */
export const ordinary = (b: Body, kg: number, now = new Date()) => { const rest = resting(b, kg, now); const rough = rest * MOVE_FACTOR[b.move]; if (b.steps === undefined) return rough; const walked = rest * 1.2 + stepKcal(b, kg); return b.move === 3 ? Math.max(rough, walked) : walked; };
const training = (p: Pick<Profile, 'days' | 'minutes'>, kg: number) => (p.days * workoutKcal({ title: '', kind: 'strength', minutes: p.minutes }, kg)) / 7;
/** An average day, with her planned workouts spread across the week. */
export const dailyUse = (b: Body, p: Pick<Profile, 'days' | 'minutes'>, kg: number, now = new Date()) => ordinary(b, kg, now) + training(p, kg) + (b.adj ?? 0);

/** Nobody is given less than this without a doctor. */
export const floorFor = (b: Pick<Body, 'sex'>) => (b.sex === 'm' ? 1500 : 1200);
/** The most the plan will cut: a quarter of daily use, 1% of body weight a week, 2 lb a week, and never below the floor. */
const maxCut = (b: Body, use: number, kg: number) => Math.max(0, Math.min(use * 0.25, (0.01 * kg * KCAL_PER_KG) / 7, (2 * KG_PER_LB * KCAL_PER_KG) / 7, use - floorFor(b)));
/** Gaining faster than about half a percent a week is mostly fat. */
const maxAdd = (kg: number) => Math.min(500, (0.005 * kg * KCAL_PER_KG) / 7);

export const SAFE = { low: 18.5, high: 30 };
/** The range of goal weights the app will plan for, in kilograms. */
export const goalRange = (cm: number, kg: number): [number, number] => [Math.ceil(SAFE.low * (cm / 100) ** 2 * 10) / 10, Math.max(Math.floor(SAFE.high * (cm / 100) ** 2 * 10) / 10, kg)];

export type Problem = 'age' | 'low' | 'high' | 'height' | 'weight' | 'date';
export function problem(b: Body, now = new Date()): Problem | null {
  if (!(age(b, now) >= MIN_AGE && age(b, now) <= 100)) return 'age';
  if (!(b.cm >= 120 && b.cm <= 230)) return 'height';
  if (!(b.startKg >= 30 && b.startKg <= 300)) return 'weight';
  const [lo, hi] = goalRange(b.cm, b.startKg);
  if (!(b.goalKg >= lo)) return 'low'; if (b.goalKg > hi) return 'high';
  if (!/^\d{4}-\d\d-\d\d$/.test(b.goalDate) || daysBetween(dayKey(now), b.goalDate) < 1) return 'date';
  return null;
}

type Path = { days: number; points: { day: number; kg: number }[] };
/** Walks forward a day at a time. Daily use falls as weight falls, so progress slows down, as it does in real life. */
function walk(b: Body, p: Profile, from: number, part: number, now: Date): Path {
  const down = b.goalKg < from; let kg = from; const points = [{ day: 0, kg }]; const last = 365 * 4;
  for (let d = 1; d <= last; d++) {
    const use = dailyUse(b, p, kg, now); const change = (part * (down ? maxCut(b, use, kg) : maxAdd(kg))) / KCAL_PER_KG;
    if (change < 0.001) return { days: Infinity, points };
    kg += down ? -change : change; const there = down ? kg <= b.goalKg : kg >= b.goalKg;
    if (there) { points.push({ day: d, kg: b.goalKg }); return { days: d, points }; }
    if (d % 7 === 0) points.push({ day: d, kg });
  }
  return { days: Infinity, points };
}

/** Scales jump around with water and food, so the plan follows the average of the last week instead of one reading. */
export function trendKg(s: Pick<State, 'weights' | 'body'>): number {
  const list = [...s.weights].sort((a, b) => a.date.localeCompare(b.date)); const last = list[list.length - 1];
  if (!last) return s.body!.startKg;
  const near = list.filter((w) => daysBetween(w.date, last.date) < 7);
  return near.reduce((n, w) => n + w.kg, 0) / near.length;
}

export type Plan = {
  kind: 'lose' | 'gain' | 'keep'; kg: number; target: number; use: number;
  /** Kilograms a week, always positive. */
  pace: number; finish: string; asked: string;
  /** False when her date is sooner than a safe pace allows. `finish` is then the earliest safe date. */
  /** What `use` is made of, in the same rounded calories. */
  parts: { rest: number; move: number; train: number; adj: number };
  onTime: boolean; points: { date: string; kg: number }[]; reached: boolean;
};
const round10 = (n: number) => Math.round(n / 10) * 10;
const partsOf = (b: Body, p: Profile, kg: number, now: Date): Plan['parts'] => { const rest = round10(resting(b, kg, now)); const train = round10(training(p, kg)); const adj = b.adj ?? 0; return { rest, train, adj, move: round10(dailyUse(b, p, kg, now)) - rest - train - adj }; };
/**
 * How far her real daily burn is from the formula. What she ate, minus what her weight change stored, is what she burned.
 * It needs about a month of steady logging, skips the first two weeks because that change is mostly water, and moves only half way,
 * since scales and food logs are both rough. It can take away less than it can add, so missed meals never push the target down far.
 */
export function learned(s: Pick<State, 'body' | 'profile' | 'weights' | 'meals' | 'closed'>, now = new Date()): number {
  const b = s.body; if (!b || !s.profile) return 0; const today = dayKey(now); const from = [addDays(b.startDate, 14), addDays(today, -35)].sort()[1];
  const list = s.weights.filter((w) => w.date >= from && w.date <= today).sort((x, y) => x.date.localeCompare(y.date)); if (list.length < 6) return 0;
  const first = list.filter((w) => daysBetween(list[0].date, w.date) < 7); const last = list.filter((w) => daysBetween(w.date, list[list.length - 1].date) < 7); if (first.length < 2 || last.length < 2) return 0;
  const avg = (v: number[]) => v.reduce((n, x) => n + x, 0) / v.length; const mid = (l: Weigh[]) => avg(l.map((w) => daysBetween(from, w.date))); const days = mid(last) - mid(first); if (days < 18 || daysBetween(list[list.length - 1].date, today) > 10) return 0;
  const span = Array.from({ length: daysBetween(list[0].date, list[list.length - 1].date) + 1 }, (_, i) => addDays(list[0].date, i)); const full = span.filter((k) => s.closed.includes(k)); if (full.length < 14 || full.length < span.length * 0.6) return 0;
  const ate = full.map((k) => eatenOn(s, k)); if (avg(ate) < floorFor(b) * 0.8) return 0;
  const kg = avg(last.map((w) => w.kg)); const burned = avg(ate) - ((kg - avg(first.map((w) => w.kg))) * KCAL_PER_KG) / days; const guess = dailyUse({ ...b, adj: 0 }, s.profile, kg, now);
  const adj = Math.max(-0.08 * guess, Math.min(0.15 * guess, (burned - guess) / 2)); return Math.abs(adj) < 40 ? 0 : Math.round(adj / 10) * 10;
}
/** Her body with what the app has learned. Use this, not `s.body`, wherever daily burn matters. */
export const bodyNow = (s: State, now = new Date()): Body => { const adj = learned(s, now); return adj ? { ...s.body!, adj } : s.body!; };
/** The plan from today. It is worked out again from her latest weight each time, so it corrects itself. */
export function planFor(b: Body, p: Profile, kg: number, now = new Date()): Plan {
  const today = dayKey(now); const use = dailyUse(b, p, kg, now); const gap = b.goalKg - kg; const parts = partsOf(b, p, kg, now); const down = b.goalKg < b.startKg - 0.25; const up = b.goalKg > b.startKg + 0.25;
  const reached = down ? gap >= 0 : up ? gap <= 0 : true;
  if (reached || Math.abs(gap) < 0.25) return { kind: 'keep', parts, kg, target: round10(use), use: round10(use), pace: 0, finish: today, asked: b.goalDate, onTime: true, points: [{ date: today, kg }], reached: down || up };
  const want = Math.max(1, daysBetween(today, b.goalDate)); let path = walk(b, p, kg, 1, now); let part = 1; const fast = path.days > want;
  if (!fast) { let lo = 0; let hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (walk(b, p, kg, m, now).days <= want) hi = m; else lo = m; } part = hi; path = walk(b, p, kg, part, now); }
  const daily = part * (gap < 0 ? maxCut(b, use, kg) : maxAdd(kg));
  return {
    kind: gap < 0 ? 'lose' : 'gain', parts, kg, use: round10(use), target: Math.max(gap < 0 ? floorFor(b) : 0, round10(gap < 0 ? use - daily : use + daily)),
    pace: (daily * 7) / KCAL_PER_KG, finish: Number.isFinite(path.days) ? addDays(today, path.days) : '', asked: b.goalDate, onTime: !fast,
    points: path.points.map((x) => ({ date: addDays(today, x.day), kg: x.kg })), reached: false,
  };
}
export const currentPlan = (s: State, now = new Date()) => planFor(bodyNow(s, now), s.profile!, trendKg(s), now);

export type Phase = { title: string; from: string; to: string; fromKg: number; toKg: number; kcal: number; todo: string[]; now: boolean };
/** The whole road from the first day to holding the goal, in stages she can follow. */
export function timeline(b: Body, p: Profile, start: Plan, now = new Date()): Phase[] {
  const first = fromKey(b.startDate); const plan = start; if (!plan.finish || plan.points.length < 2) return [];
  const total = Math.max(1, daysBetween(b.startDate, plan.finish)); const today = dayKey(now); const lose = plan.kind === 'lose';
  const at = (k: string) => { const i = plan.points.findIndex((x) => x.date >= k); if (i < 0) return b.goalKg; if (i === 0) return plan.points[0].kg; const [u, v] = [plan.points[i - 1], plan.points[i]]; return u.kg + ((v.kg - u.kg) * daysBetween(u.date, k)) / Math.max(1, daysBetween(u.date, v.date)); };
  const kcalAt = (kg: number) => round10(Math.max(lose ? floorFor(b) : 0, dailyUse(b, p, kg, now) + (plan.target - plan.use)));
  // Short plans have fewer stages. The first two weeks are always for settling in.
  const settle = Math.min(14, Math.round(total / 3)); const marks = total <= 42 ? [0, settle, total] : total <= 84 ? [0, settle, Math.round(settle + (total - settle) * 0.6), total] : [0, settle, Math.round(settle + (total - settle) * 0.33), Math.round(settle + (total - settle) * 0.72), total];
  const names = { 3: ['Settle in', 'Steady progress'], 4: ['Settle in', 'Steady progress', 'Final stretch'], 5: ['Settle in', 'Build momentum', 'Steady progress', 'Final stretch'] }[marks.length as 3 | 4 | 5];
  const todo: Record<string, string[]> = {
    'Settle in': ['Log everything you eat. Getting close to the target is enough for now.', 'Weigh in two or three mornings a week.', lose ? 'Expect a quick drop at first. Most of it is water.' : 'Add one extra snack a day to get used to eating more.'],
    'Build momentum': ['Do every planned workout, even if you shorten it.', 'Have protein at each meal, such as eggs, tofu, fish or chicken.', 'Check your form on your main exercises.'],
    'Steady progress': ['Add a rep or a little weight when a set feels easy. This helps you keep muscle.', 'The scale can stall for two weeks. Keep logging before you change anything.', lose ? 'If you feel worn out, eat at your daily use for a week, then go on.' : 'If you gain faster than planned, cut back a little.'],
    'Final stretch': [lose ? 'Progress slows down near the goal. That is normal.' : 'Keep your workouts heavy so the gain is mostly muscle.', 'Choose the meals you could happily keep eating.', 'Compare your first and latest form checks.'],
  };
  const out: Phase[] = names.map((title, i) => { const from = addDays(b.startDate, marks[i]); const to = addDays(b.startDate, marks[i + 1]); const a = from <= today ? (i === 0 ? b.startKg : plan.kg) : at(from); const z = at(to < today ? today : to); return { title, from, to, fromKg: a, toKg: i === names.length - 1 ? b.goalKg : z, kcal: kcalAt(Math.max(Math.min(a, 400), 30)), todo: todo[title], now: today >= from && (today < to || (i === names.length - 1 && today <= to)) }; });
  out.push({ title: 'Hold it', from: plan.finish, to: addDays(plan.finish, 56), fromKg: b.goalKg, toKg: b.goalKg, kcal: round10(dailyUse(b, p, b.goalKg, now)), todo: [lose ? 'Go back up to your daily use over two weeks.' : 'Come back down to your daily use.', 'Weigh in once a week and keep the same workouts.', 'Pick your next goal, such as a full pull-up or a longer plank.'], now: false });
  void first; return out;
}

// Food and the day
/**
 * Grams of protein for a day: 1.4 g for each kilogram, the low end of what sports nutrition groups suggest for people who train (1.4 to 2).
 * Weight above a BMI of 25 is left out, because fat needs little protein.
 */
export const proteinGoal = (b: Body, kg: number) => Math.round((1.4 * Math.min(kg, 25 * (b.cm / 100) ** 2)) / 5) * 5;
export const mealKcal = (m: Meal) => m.items.reduce((n, i) => n + i.kcal, 0);
export const eatenOn = (s: Pick<State, 'meals'>, day: string) => s.meals.filter((m) => dayKey(m.date) === day).reduce((n, m) => n + mealKcal(m), 0);
export function day(s: State, key: string, now = new Date()) {
  const b = bodyNow(s, now); const kg = trendKg(s); const base = ordinary(b, kg, now) + (b.adj ?? 0);
  const moved = s.workouts.filter((w) => dayKey(w.date) === key).reduce((n, w) => n + workoutKcal(w, kg), 0);
  const eaten = eatenOn(s, key);
  return { eaten, base: round10(base), moved, used: round10(base + moved), closed: s.closed.includes(key) };
}
/** Days she marked as complete count. Half-logged days would make the average look far too low. */
export function week(s: State, now = new Date()) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(dayKey(now), i - 6)); const full = days.filter((d) => s.closed.includes(d));
  return { logged: days.filter((d) => s.closed.includes(d) || eatenOn(s, d) > 0).length, full: full.length, average: full.length ? round10(full.reduce((n, d) => n + eatenOn(s, d), 0) / full.length) : null, days };
}
/** True when complete days this week were mostly far too low. The app then stops asking for less. */
export function tooLow(s: State, now = new Date()): boolean {
  const low = floorFor(s.body!) * 0.8; const w = week(s, now); return w.days.filter((d) => s.closed.includes(d) && eatenOn(s, d) < low).length >= 3;
}
/** True when weight has dropped faster than 1.25% a week over at least two weeks, after the first two. */
export function tooFast(s: State): boolean {
  const list = [...s.weights].sort((a, b) => a.date.localeCompare(b.date)).filter((w) => daysBetween(s.body!.startDate, w.date) >= 14); const last = list[list.length - 1]; if (!last) return false;
  const first = list.find((w) => daysBetween(w.date, last.date) <= 35); const days = first ? daysBetween(first.date, last.date) : 0;
  return !!first && days >= 14 && ((first.kg - last.kg) / first.kg / days) * 7 > 0.0125;
}
/** What to eat today: the plan, or plain daily use while something looks off. */
export function targetFor(s: State, now = new Date()) { const plan = currentPlan(s, now); const care = plan.kind === 'lose' && (tooLow(s, now) || tooFast(s)); return { plan, care, target: care ? plan.use : plan.target }; }
