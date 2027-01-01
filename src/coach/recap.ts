import { FORMS } from '../engine/forms';
import { Best, newBests } from './records';
import { State } from './state';

export type Recap = { week: string; sessions: number; sets: number; minutes: number; bests: Best[]; fixed: string[]; focus: { name: string; cue: string } | null };
const monday = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Looks back over last week, Monday to Sunday. Null when there is nothing to say. */
export function recap(s: State, now = new Date()): Recap | null {
  const end = monday(now); const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 7);
  const inside = (iso: string) => { const t = new Date(iso).getTime(); return t >= start.getTime() && t < end.getTime(); };
  const workouts = s.workouts.filter((w) => inside(w.date)).sort((a, b) => a.date.localeCompare(b.date));
  if (!workouts.length) return null;
  const best: Record<string, Best> = {};
  for (const w of workouts) for (const b of newBests(s.workouts, w)) best[b.id] = b;

  const checks = s.analyses.filter((a) => !a.sample && !a.wrong && new Date(a.date).getTime() < end.getTime()).sort((a, b) => a.date.localeCompare(b.date));
  const fixed: string[] = [];
  for (const form of new Set(checks.filter((a) => inside(a.date)).map((a) => a.form))) {
    const mine = checks.filter((a) => a.form === form); const last = mine[mine.length - 1]; const before = mine[mine.length - 2];
    for (const c of before?.checks ?? []) if (c.status === 'fix' && last.checks.some((d) => d.id === c.id && d.status === 'good')) fixed.push(`${FORMS[form].name}: ${c.label.toLowerCase()}`);
  }
  // The newest correction that a later check of the same movement has not cleared.
  let focus: Recap['focus'] = null;
  for (const a of [...checks].reverse()) {
    if (checks.some((o) => o.form === a.form && o.date > a.date)) continue;
    const bad = a.checks.find((c) => c.status === 'fix');
    if (bad) { focus = { name: FORMS[a.form].name, cue: FORMS[a.form].checks.find((c) => c.id === bad.id)!.cue }; break; }
  }
  return {
    week: key(start), sessions: workouts.length, minutes: workouts.reduce((n, w) => n + (w.minutes ?? 0), 0),
    sets: workouts.reduce((n, w) => n + w.exercises.reduce((m, e) => m + e.sets.filter((x) => x.done).length, 0), 0),
    bests: Object.values(best), fixed, focus,
  };
}
