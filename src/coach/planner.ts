import { FORMS } from '../engine/forms';
import { FormId } from '../engine/types';
import { dayKey } from './body';
import { easierWeek } from './easier';
import { byId, Exercise, LIBRARY, Pattern } from './library';
import { pullupSet, stepExercise } from './pullups';
import { restSeconds } from './records';
import { ACTIVITIES, Activity, Goal, LoggedExercise, Mood, Profile, Routine, State } from './state';

export type Planned = { ex: Exercise; sets: number; reps: number; weight: number; why?: string };
export type Session = { slot: number; title: string; kind: 'strength' | 'activity'; activity?: Activity; minutes: number; items: Planned[]; note: string;
  /** What was changed for today, and whether that made it easier. */
  changes?: string[]; light?: boolean };

const DAY = 86400000;
const daysSince = (date: string, now: number) => (now - new Date(date).getTime()) / DAY;

type Kind = 'A' | 'B' | 'move' | 'cardio';
/** The order of workouts. It loops, so the last and first must be able to follow each other. */
function week(goal: Goal, days: number): Kind[] {
  // Five or more days leaves no rest day between full body workouts, so every third one is light.
  if (goal === 'strength' || goal === 'muscle') return days >= 5 ? ['A', 'B', 'move'] : goal === 'strength' ? ['A', 'B', 'A', 'B', 'move'] : ['A', 'B'];
  return { fitness: ['A', 'cardio', 'B', 'move'], mobility: ['move', 'A', 'move', 'B', 'move', 'cardio'], endurance: ['cardio', 'A', 'cardio', 'B', 'cardio', 'move'] }[goal] as Kind[];
}
const PATTERNS: Record<Kind, Pattern[]> = {
  A: ['squat', 'push', 'pull', 'hinge', 'core', 'overhead'],
  B: ['glute', 'lunge', 'pull', 'push', 'core', 'overhead'],
  move: ['mobility', 'glute', 'mobility', 'core', 'mobility', 'mobility'],
  cardio: ['cardio', 'squat', 'cardio', 'core', 'cardio', 'glute'],
};
/** The library version of each main exercise, and the order they belong in: hardest while fresh, abs last. */
const MAIN: [FormId, string][] = [['complex', 'complex'], ['pullup', 'pullup'], ['db-row', 'db-row'], ['squat', 'bw-squat'], ['wall-sit', 'wall-sit'], ['lunge', 'reverse-lunge'], ['rdl', 'rdl'], ['pushup', 'pushup'], ['hip-thrust', 'hip-thrust'], ['bridge', 'glute-bridge'], ['db-press', 'db-press'], ['lateral-raise', 'lateral-raise'], ['curl', 'curl'], ['kneeRaise', 'knee-raise'], ['plank', 'plank'], ['side-plank', 'side-plank']];
const ORDER: Pattern[] = ['complex', 'pull', 'squat', 'lunge', 'hinge', 'push', 'glute', 'overhead', 'arms', 'triceps', 'calf', 'core', 'mobility', 'cardio'];
/** Beginners start these two with an easier version. */
const mainFor = (s: State, form: FormId, id: string): Exercise => (s.profile!.level === 1 && form === 'pullup' ? stepExercise(s, 'help') : byId(s.profile!.level === 1 && form === 'complex' ? 'complex-knees' : id)!);
/** The combo already trains these, so they are not added again on the same day. */
const IN_COMBO: Pattern[] = ['push', 'hinge', 'overhead'];
const LEGS: Pattern[] = ['squat', 'lunge', 'glute'];
const TITLES: Record<Kind, string> = { A: 'Full body A', B: 'Full body B', move: 'Mobility and control', cardio: 'Conditioning' };

export function allowed(ex: Exercise, s: State): boolean {
  const p = s.profile!;
  return !s.paused[ex.id] && (ex.equip ?? []).every((e) => p.equip.includes(e)) && !(ex.loads ?? []).some((l) => p.avoid.includes(l));
}

/** True when the same correction showed up in the last two form checks of this movement. */
export function repeatedFault(s: State, ex: Exercise): string | null {
  if (!ex.form) return null;
  const [a, b] = s.analyses.filter((r) => r.form === ex.form && !r.sample && !r.wrong).sort((m, n) => n.date.localeCompare(m.date));
  if (!a || !b) return null;
  const same = a.checks.find((c) => c.status === 'fix' && b.checks.some((d) => d.id === c.id && d.status === 'fix'));
  return same ? same.label.toLowerCase() : null;
}

/** For holds: the last solid second before form broke, rounded down to five. Null if it was solid or broke early. */
export function solidHold(s: State, ex: Exercise): number | null {
  if (!ex.form || FORMS[ex.form].mode !== 'hold') return null;
  const last = s.analyses.filter((r) => r.form === ex.form && !r.sample && !r.wrong).sort((m, n) => n.date.localeCompare(m.date))[0];
  const breaks = last?.checks.flatMap((c) => (c.status === 'fix' && c.from !== undefined ? [c.from] : [])) ?? [];
  const at = breaks.length ? Math.floor(Math.min(...breaks) / 5) * 5 : 0;
  return at >= 15 ? at : null;
}

function repRange(goal: Goal, level: number, ex: Exercise): [number, number] {
  if (ex.form === 'plank') return [20, 60];
  if (ex.timed) return ex.pattern === 'cardio' ? [30, 60] : [20, 45];
  if (ex.pattern === 'mobility') return [6, 10];
  if (ex.pattern === 'complex') return [4, 8]; // each rep is three exercises
  if (ex.form === 'pullup' || ex.id === 'slow-negative') return [3, 8];
  if (goal === 'strength' && level > 1 && ex.weighted && !['arms', 'triceps', 'calf'].includes(ex.pattern) && ex.id !== 'lateral-raise') return [5, 8]; // heavy work suits big movements and people who know them
  if (goal === 'endurance') return [12, 18];
  return [8, 12];
}

/** Newest first. Workouts made easier on purpose don't count, unless there is nothing else. */
function history(s: State, id: string): LoggedExercise[] {
  const of = (list: State['workouts']) => [...list].sort((a, b) => b.date.localeCompare(a.date)).flatMap((w) => w.exercises.filter((e) => e.id === id && e.sets.some((x) => x.done)));
  const full = of(s.workouts.filter((w) => !w.light)); return full.length ? full : of(s.workouts);
}

/** One notch of weight: the smallest step most dumbbells and machines come in. */
const notch = (weight: number, units: Profile['units']) => (units === 'lb' ? (weight < 50 ? 2.5 : 5) : weight < 25 ? 1 : 2.5);
/** About 10% lighter, and always at least one notch. */
function lighter(weight: number, units: Profile['units']): number {
  const n = notch(weight, units); return Math.max(n, weight - Math.max(n, Math.round((weight * 0.1) / n) * n));
}

/**
 * Small, slow progress. An easy session, or two in a row at the same level, earns a little more.
 * With `now`, a break of three weeks or more starts a little lighter.
 */
export function progress(s: State, ex: Exercise, fault: string | null, now?: number): { reps: number; weight: number; why?: string } {
  const p = s.profile!;
  const [lo, hi] = repRange(p.goal, p.level, ex);
  const days = [...s.workouts].sort((a, b) => b.date.localeCompare(a.date)).find((w) => w.exercises.some((e) => e.id === ex.id && e.sets.some((x) => x.done)));
  const [last, before] = history(s, ex.id);
  const solid = solidHold(s, ex);
  if (solid !== null) return { reps: solid, weight: 0, why: `Stop at ${solid} seconds. Your form slipped just after that last time. Film it again when this feels solid.` };
  if (!last) return { reps: lo, weight: 0, why: ex.weighted ? 'First time: pick a weight you could lift for 3 or 4 more reps.' : undefined };
  // The lowest set counts, so a set where she went lighter never turns into a harder plan.
  const level = (e: LoggedExercise) => { const d = e.sets.filter((x) => x.done); return { reps: Math.min(...d.map((x) => x.reps)), weight: Math.min(...d.map((x) => x.weight)), all: d.length === e.sets.length }; };
  const { reps, weight, all } = level(last);
  const step = ex.timed ? 5 : 1;
  const base = Math.max(1, Math.min(hi, reps));
  const loaded = !!ex.weighted && weight > 0;
  if (now !== undefined && days && daysSince(days.date, now) >= 21) return { reps: loaded ? base : Math.max(step, Math.round((base * 0.8) / step) * step), weight: loaded ? lighter(weight, p.units) : weight, why: "It's been a few weeks, so start a little easier." };
  if (last.effort === 'hard') {
    if (loaded && base <= lo && lighter(weight, p.units) < weight) return { reps: lo, weight: lighter(weight, p.units), why: 'Last time was hard, so use a lighter weight.' };
    return { reps: Math.max(step, base - step), weight, why: 'Last time was hard, so this is slightly easier.' };
  }
  if (fault) return { reps: base, weight, why: `Staying here while you work on ${fault}.` };
  const prior = before ? level(before) : null;
  const twice = !!prior && last.effort === 'ok' && !!before.effort && before.effort !== 'hard' && prior.all && prior.weight >= weight && prior.reps >= reps;
  if (!all || !(last.effort === 'easy' || twice)) return { reps: base, weight };
  const earned = last.effort === 'easy' ? 'That felt easy last time' : 'Two good sessions';
  if (reps < hi) return { reps: Math.min(hi, reps + step), weight, why: ex.timed ? `${earned}, so ${ex.pattern === 'cardio' ? 'go' : 'hold'} a little longer.` : `${earned}, so one more rep.` };
  if (loaded) {
    const add = notch(weight, p.units);
    return { reps: lo, weight: weight + add, why: `You reached ${hi} reps, so add ${add} ${p.units}, or use the next weight up.` };
  }
  if (ex.weighted) return { reps: hi, weight, why: "Log the weight you use, and I'll tell you when to go heavier." };
  return { reps: hi, weight, why: ex.pattern === 'mobility' ? undefined : ex.timed ? "You're at the top of the range. Make it harder instead of longer, or swap it for a harder version." : 'You are at the top of the range. Slow the lowering, or swap it for a harder version.' };
}

/** Honest workout length in minutes: warm-up, work on both sides, rest and moving between exercises. */
export function estimate(items: Planned[], goal: Goal): number {
  const each = (ex: Exercise) => (ex.pattern === 'complex' ? 14 : ex.id === 'slow-negative' || ex.id === 'towel-row' ? 8 : ex.pattern === 'mobility' ? 6 : 3.5);
  const seconds = items.reduce((n, i) => n + 60 + i.sets * ((i.ex.timed ? i.reps + 8 : i.reps * each(i.ex)) * (i.ex.sides ? 2 : 1)) + (i.sets - 1) * restSeconds(i.ex, goal), 0);
  return 5 + seconds / 60;
}
/** Takes sets off the end, or adds some to the start, until the workout fits the time she has. */
function fit(items: Planned[], p: Profile, fixed: string | undefined, back: boolean): Planned[] {
  const out = items.map((i) => ({ ...i })); const free = (i: Planned) => i.ex.id !== fixed;
  for (let k = 0; k < 40 && estimate(out, p.goal) > p.minutes * 1.1; k++) {
    const most = Math.max(...out.filter(free).map((i) => i.sets), 0); if (most <= 1) break;
    const i = [...out].reverse().find((x) => free(x) && x.sets === most)!; i.sets--;
  }
  if (back) return out;
  const cap = (i: Planned) => (['mobility', 'cardio'].includes(i.ex.pattern) ? 4 : p.level > 1 ? 4 : 3);
  for (let k = 0; k < 40; k++) {
    const i = out.filter((x) => free(x) && x.sets < cap(x)).sort((a, b) => a.sets - b.sets)[0]; if (!i) break;
    i.sets++; if (estimate(out, p.goal) > p.minutes) { i.sets--; break; }
  }
  return out;
}

/** Abs, stretches and cardio take turns from one workout to the next. Lifts stay the same, because that is how they get heavier. */
const TURNS: Pattern[] = ['core', 'mobility', 'cardio'];
export function pick(s: State, pattern: Pattern, used: string[], turn = 0): { ex: Exercise; why?: string } | null {
  const p = s.profile!;
  const options = LIBRARY.filter((e) => e.pattern === pattern && !used.includes(e.id) && allowed(e, s));
  if (!options.length) return null;
  const heavy = p.goal === 'strength' || p.goal === 'muscle';
  const score = (e: Exercise) => (e.level > p.level ? -10 * (e.level - p.level) : e.level) + (e.weighted ? (heavy ? 1.5 : 0.5) : 0) + (e.form ? 0.4 : 0);
  let best = options.reduce((a, b) => (score(b) > score(a) ? b : a));
  if (best.level > p.level + 1) return null;
  if (TURNS.includes(pattern) && turn > 0) {
    const fair = options.filter((e) => e.level <= p.level && e.level >= p.level - 1).sort((a, b) => score(b) - score(a));
    if (fair.length > 1) best = fair[turn % fair.length];
  }
  return settle(s, best, used);
}

/** Applies her swaps, and an easier version when the same problem keeps coming back. */
function settle(s: State, chosen: Exercise, used: string[]): { ex: Exercise; why?: string } {
  let best = chosen;
  const swap = s.swaps[best.id] ? byId(s.swaps[best.id]) : undefined;
  if (swap && allowed(swap, s) && !used.includes(swap.id)) best = swap;
  const fault = repeatedFault(s, best);
  // Someone who holds well for a while needs a shorter plank, not an easier one.
  if (fault && best.form && solidHold(s, best) === null) {
    const easier = byId(FORMS[best.form].easier);
    if (easier && easier.id !== best.id && allowed(easier, s) && !used.includes(easier.id)) {
      const own = s.swaps[easier.id] ? byId(s.swaps[easier.id]) : undefined;
      if (own && allowed(own, s) && !used.includes(own.id)) return { ex: own };
      return { ex: easier, why: `An easier version while you work on ${fault}.` };
    }
  }
  return { ex: best };
}

/** Patterns left out when something is sore. Core and gentle moves always stay. */
const SORE: Record<'legs' | 'arms', Pattern[]> = { legs: ['squat', 'lunge', 'glute', 'hinge', 'complex', 'cardio', 'calf'], arms: ['push', 'pull', 'overhead', 'arms', 'triceps', 'complex'] };
/** The next session, changed to suit how she feels today and lighter in an easier week. */
export function todaySession(s: State, now = Date.now()): Session {
  return nextSession(s, now, s.today?.date === dayKey(now) ? s.today.mood : [], easierWeek(s, now) === 'on');
}
/** The next session follows what was actually done. Missed days are never stacked up. */
export function nextSession(state: State, now = Date.now(), mood: Mood[] = [], easy = false): Session {
  const is = (m: Mood) => mood.includes(m); const light = is('tired') || easy; const skip = [...(is('legs') ? SORE.legs : []), ...(is('arms') ? SORE.arms : [])];
  const p: Profile = { ...state.profile!, minutes: is('short') ? Math.min(15, state.profile!.minutes) : state.profile!.minutes, equip: is('noKit') ? [] : state.profile!.equip };
  const s: State = { ...state, profile: p, pullup: is('arms') || is('noKit') ? null : state.pullup };
  const changes = [
    ...(is('short') ? ['The most useful parts, in about 15 minutes.'] : []), ...(is('tired') ? ['Fewer sets and lighter weights. It still counts.'] : []),
    ...(is('legs') && is('arms') ? ['Gentle movement only.'] : is('legs') ? ['Nothing hard on your legs.'] : is('arms') ? ['Nothing hard on your arms, chest or back.'] : []), ...(is('noKit') ? ['Nothing to set up or carry.'] : []),
  ];
  const past = [...s.workouts].sort((a, b) => b.date.localeCompare(a.date));
  const slot = past.length ? past[0].slot + 1 : 0;
  const order = week(p.goal, p.days); const usualKind = order[slot % order.length];
  // Sore legs rule out running and jumping, and sore everywhere leaves only gentle movement.
  const kind: Kind = (is('legs') && is('arms')) || (is('legs') && usualKind === 'cardio') ? 'move' : usualKind;
  const gap = past.length ? daysSince(past[0].date, now) : 0;
  const back = gap >= 10;

  // Yoga and Pilates take turns: whichever she did longest ago comes next.
  const lastDone = (a: Activity) => past.find((w) => w.kind === 'activity' && w.title === ACTIVITIES[a])?.date ?? '';
  const liked = kind === 'cardio' ? p.enjoys.find((a) => a === 'run' && !p.avoid.includes('impact'))
    : kind === 'move' ? p.enjoys.filter((a) => a !== 'run' && !p.avoid.includes('floor')).sort((a, b) => lastDone(a).localeCompare(lastDone(b)))[0] : undefined;
  if (liked) {
    const easyRun = liked === 'run' && (p.level === 1 || back || light);
    const minutes = Math.min(easyRun ? 25 : 90, Math.round((back || light ? 0.7 : 1) * p.minutes / 5) * 5);
    return {
      slot, title: ACTIVITIES[liked], kind: 'activity', activity: liked, minutes, items: [], changes, light,
      note: easyRun ? 'Run for one minute, then walk for two, and repeat. Run slowly enough to talk.' : back ? 'Welcome back. Keep this one short and easy.' : liked === 'run' ? 'Run at a pace where you can still speak in full sentences.' : 'Move slowly and stop short of anything that pinches.',
    };
  }
  const count = p.minutes <= 20 ? 3 : p.minutes <= 30 ? 4 : p.minutes <= 45 ? 5 : 6;
  const sets = Math.max(1, (p.minutes <= 20 ? 2 : 3) - (back ? 1 : 0));
  const items: Planned[] = [];
  const add = (found: { ex: Exercise; why?: string }, lead?: string) => {
    const next = progress(s, found.ex, repeatedFault(s, found.ex), now);
    if (light) {
      const last = history(s, found.ex.id)[0]?.sets.filter((x) => x.done) ?? []; const reps = last.length ? Math.min(next.reps, ...last.map((x) => x.reps)) : next.reps; const weight = last.length ? Math.min(next.weight, ...last.map((x) => x.weight)) : next.weight;
      items.push({ ex: found.ex, sets, reps, weight: weight > 0 ? lighter(weight, p.units) : 0, why: found.why }); return;
    }
    items.push({ ex: found.ex, sets, reps: next.reps, weight: next.weight, why: found.why ?? next.why ?? lead });
  };
  let fixed: string | undefined;
  if (kind === 'A' || kind === 'B') {
    // Her main exercises alternate between days. One slot is always kept for legs.
    const pull = pullupSet(s);
    if (pull) items.push({ ...pull, sets: Math.max(1, pull.sets - (back ? 1 : 0)), weight: 0 });
    fixed = is('short') ? undefined : pull?.ex.id;
    const room = count - 1 - items.length;
    const mains = MAIN.filter(([f]) => p.mains.includes(f) && !(pull && f === 'pullup')).map(([f, id]) => mainFor(s, f, id)).filter((e) => allowed(e, s) || (s.swaps[e.id] && allowed(byId(s.swaps[e.id])!, s))).filter((e) => !skip.includes(e.pattern));
    const today = mains.filter((_, i) => mains.length <= room || i % 2 === (kind === 'A' ? 0 : 1)).slice(0, room);
    for (const ex of today) {
      const found = settle(s, ex, items.map((i) => i.ex.id));
      if (allowed(found.ex, s) && !skip.includes(found.ex.pattern) && !items.some((i) => i.ex.id === found.ex.id)) add(found);
    }
    if (items.length && !is('legs') && !items.some((i) => LEGS.includes(i.ex.pattern))) {
      const legs = (kind === 'A' ? (['squat', 'glute', 'lunge'] as const) : (['glute', 'lunge', 'squat'] as const)).map((q) => pick(s, q, items.map((i) => i.ex.id))).find((f) => f);
      if (legs) add({ ...legs, why: legs.why ?? 'Added for your legs, to balance your main exercises.' });
    }
  }
  const covered = items.flatMap((i) => [i.ex.pattern, ...(i.ex.pattern === 'complex' ? IN_COMBO : [])]);
  const patterns: Pattern[] = [...PATTERNS[kind].filter((q) => !covered.includes(q)), 'glute', 'squat', 'lunge', 'core', 'mobility', ...(items.some((i) => i.ex.pattern === 'complex') ? [] : ['pull', 'push'] as Pattern[]), 'pull', 'push'];
  for (const pattern of patterns) {
    if (items.length >= count) break; if (skip.includes(pattern)) continue;
    const found = pick(s, pattern, items.map((i) => i.ex.id), slot);
    if (!found) continue;
    add(found);
  }
  if (covered.length) items.sort((a, b) => ORDER.indexOf(a.ex.pattern) - ORDER.indexOf(b.ex.pattern));
  const strong = kind === 'A' || kind === 'B'; const sore = strong && past[0]?.kind === 'strength' && past[0].exercises.length > 0 && gap < 1.4 && p.days <= 4;
  const plan = fit(items, p, fixed, back);
  if (light && !is('short')) for (const i of plan) i.sets = Math.max(1, Math.round(i.sets * 0.6));
  return {
    slot, title: TITLES[kind], kind: 'strength', minutes: Math.max(5, Math.round(estimate(plan, p.goal) / 5) * 5), items: plan, changes, light,
    note: back ? 'Welcome back. One less set today to ease in.' : past.length && !past[0].light && (gap < 0.75 || sore) ? 'You trained recently. Muscles grow on rest days, so waiting until tomorrow is a good choice too.' : 'A short warm-up comes first.',
  };
}

export function alternatives(s: State, id: string): Exercise[] {
  const ex = byId(id);
  if (!ex) return [];
  return LIBRARY.filter((e) => e.pattern === ex.pattern && e.id !== id && allowed(e, s) && e.level <= s.profile!.level + 1).sort((a, b) => Math.abs(a.level - ex.level) - Math.abs(b.level - ex.level));
}

/** Swapping a swap points the original exercise at the new choice; swapping back clears it. */
export function addSwap(swaps: Record<string, string>, from: string, to: string): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [a, b] of Object.entries(swaps)) next[a] = b === from ? to : b;
  if (!Object.values(swaps).includes(from)) next[from] = to;
  for (const k of Object.keys(next)) if (next[k] === k) delete next[k];
  return next;
}

/** Turns one of her own workouts into a session. It keeps the plan's place, so the plan carries on afterwards. */
export function routineSession(s: State, r: Routine): Session {
  const past = [...s.workouts].sort((a, b) => b.date.localeCompare(a.date));
  const items = r.items.flatMap((i) => {
    const ex = byId(i.id);
    if (!ex || !allowed(ex, s)) return [];
    const last = history(s, i.id)[0];
    return [{ ex, sets: i.sets, reps: i.reps, weight: last ? Math.min(...last.sets.filter((x) => x.done).map((x) => x.weight)) : 0 }];
  });
  return { slot: past[0]?.slot ?? -1, title: r.name, kind: 'strength', minutes: 0, items, note: '' };
}
