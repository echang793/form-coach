import { FORMS } from '../engine/forms';
import { byId, Exercise } from './library';
import { Profile, State, Workout } from './state';

/** Weighted moves are ranked by weight, holds by seconds and everything else by reps in one set. */
export type Best = { id: string; value: number; reps: number; date: string };
const measure = (ex: Exercise) => (ex.weighted ? 'weight' : 'reps');

export function bests(workouts: Workout[]): Record<string, Best> {
  const out: Record<string, Best> = {};
  for (const w of [...workouts].sort((a, b) => a.date.localeCompare(b.date))) for (const e of w.exercises) {
    const ex = byId(e.id);
    if (!ex || ex.pattern === 'mobility') continue;
    for (const x of e.sets) {
      const value = x[measure(ex)];
      if (!x.done || value <= 0) continue;
      const old = out[e.id];
      if (!old || value > old.value || (value === old.value && x.reps > old.reps)) out[e.id] = { id: e.id, value, reps: x.reps, date: w.date };
    }
  }
  return out;
}
/** Records set in this workout. A first attempt is a starting point, not a record. */
export function newBests(all: Workout[], w: Workout): Best[] {
  const before = bests(all.filter((o) => o.id !== w.id && o.date <= w.date));
  return Object.values(bests([w])).filter((b) => before[b.id] && (b.value > before[b.id].value || (b.value === before[b.id].value && b.reps > before[b.id].reps)));
}
export function showBest(b: Best, units: Profile['units']): string {
  const ex = byId(b.id)!;
  return ex.timed ? `${b.value} seconds` : ex.weighted ? `${b.value} ${units} for ${b.reps}` : `${b.value} ${b.value === 1 ? 'rep' : 'reps'}`;
}

/** The one thing to remember, taken from her latest form check of this movement. */
export function focusFor(s: State, ex: Exercise): { cue: string; date: string } | null {
  if (!ex.form) return null;
  const last = s.analyses.filter((a) => a.form === ex.form && !a.sample && !a.wrong).sort((a, b) => b.date.localeCompare(a.date))[0];
  const bad = last?.checks.find((c) => c.status === 'fix');
  return bad ? { cue: FORMS[ex.form].checks.find((c) => c.id === bad.id)!.cue, date: last.date } : null;
}

export function restSeconds(ex: Exercise, goal: Profile['goal']): number {
  if (ex.pattern === 'mobility') return 0;
  if (ex.pattern === 'cardio') return 30;
  if (ex.pattern === 'core' || ['arms', 'triceps', 'calf'].includes(ex.pattern)) return 60;
  return goal === 'strength' || ex.pattern === 'complex' || ex.form === 'pullup' ? 120 : 90;
}

/** Monday to Sunday of the current week, in the phone's own time zone. */
export function thisWeek(workouts: Workout[], now = new Date()): { day: string; trained: boolean; today: boolean }[] {
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const trained = new Set(workouts.map((w) => key(new Date(w.date))));
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + i);
    return { day, trained: trained.has(key(d)), today: key(d) === key(now) };
  });
}
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
