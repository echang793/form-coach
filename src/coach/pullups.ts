import { byId, Exercise } from './library';
import { bests } from './records';
import { LoggedExercise, PullStep, State } from './state';

export const STEPS: PullStep[] = ['hang', 'lower', 'help', 'full'];
export const STEP_INFO: Record<PullStep, { name: string; goal: string; what: string }> = {
  hang: { name: 'Hang', goal: '3 hangs of 30 seconds', what: 'Builds the grip and shoulders you need to hold your weight.' },
  lower: { name: 'Lower slowly', goal: '3 sets of 5, taking five seconds each', what: 'You are stronger going down than up, so this is where pull-up strength starts.' },
  help: { name: 'Pull with help', goal: '3 sets of 8 with a band or a foot on a chair', what: 'The full movement with some of your weight taken off.' },
  full: { name: 'Full pull-ups', goal: 'Your own target', what: 'Several smaller sets, so every rep stays clean.' },
};
/** What the setup question maps to. */
export const START: { label: string; step: PullStep }[] = [
  { label: 'None, and hanging is hard', step: 'hang' }, { label: 'None, but I can hang for 30 seconds', step: 'lower' },
  { label: 'One or two', step: 'help' }, { label: 'Three or more', step: 'full' },
];
const RULES: Record<Exclude<PullStep, 'full'>, { from: number; to: number; by: number }> = { hang: { from: 15, to: 30, by: 5 }, lower: { from: 3, to: 5, by: 1 }, help: { from: 5, to: 8, by: 1 } };

export function stepExercise(s: State, step: PullStep): Exercise {
  if (step === 'help') return byId(s.profile!.equip.includes('bands') ? 'assisted-pullup' : 'foot-pullup')!;
  return byId({ hang: 'dead-hang', lower: 'slow-negative', full: 'pullup' }[step])!;
}
const IDS: Record<PullStep, string[]> = { hang: ['dead-hang'], lower: ['slow-negative'], help: ['assisted-pullup', 'foot-pullup'], full: ['pullup'] };

/** This step's sets since she reached it, newest first. */
function log(s: State): LoggedExercise[] {
  const p = s.pullup!;
  const since = s.workouts.filter((w) => w.date >= p.since); const full = since.filter((w) => !w.light && w.exercises.some((e) => IDS[p.step].includes(e.id) && e.sets.some((x) => x.done)));
  return (full.length ? full : since).sort((a, b) => b.date.localeCompare(a.date))
    .flatMap((w) => w.exercises.filter((e) => IDS[p.step].includes(e.id) && e.sets.some((x) => x.done)));
}
const least = (e: LoggedExercise) => Math.min(...e.sets.filter((x) => x.done).map((x) => x.reps));

/** Null when the plan is off, or when pull-ups hurt, are being avoided or there is no bar. */
export function pullupSet(s: State): { ex: Exercise; sets: number; reps: number; why: string } | null {
  const p = s.pullup;
  if (!p || ['pullup', 'assisted-pullup', 'foot-pullup', 'dead-hang', 'slow-negative'].some((id) => s.paused[id])) return null;
  const ex = stepExercise(s, p.step);
  if (!(ex.equip ?? []).every((e) => s.profile!.equip.includes(e)) || (ex.loads ?? []).some((l) => s.profile!.avoid.includes(l))) return null;
  const last = log(s)[0];
  if (p.step === 'full') {
    const best = bests(s.workouts).pullup?.value ?? (p.movedBy ? 1 : 3);
    const reps = Math.max(1, Math.round(best * 0.6) - (last?.effort === 'hard' ? 1 : 0));
    return { ex, sets: 4, reps, why: 'Pull-up plan: easy, clean sets. On the last one, do as many as you can with good form.' };
  }
  const { from, to, by } = RULES[p.step];
  const all = last?.sets.every((x) => x.done);
  const reps = !last ? from : Math.max(by, Math.min(to, least(last) + (last.effort === 'hard' ? -by : all ? by : 0)));
  return { ex, sets: 3, reps, why: `Pull-up plan, step ${STEPS.indexOf(p.step) + 1} of 4. Move up after two workouts at ${STEP_INFO[p.step].goal}.` };
}

/** Two workouts in a row at the goal, neither marked too hard. */
export function readyToMove(s: State): boolean {
  if (!s.pullup || s.pullup.step === 'full') return false;
  const { to } = RULES[s.pullup.step];
  const two = log(s).slice(0, 2);
  return two.length === 2 && two.every((e) => e.effort !== 'hard' && e.sets.filter((x) => x.done && x.reps >= to).length >= 3);
}
export function advance(s: State, workoutId: string, now: string): State {
  if (!readyToMove(s)) return s;
  return { ...s, pullup: { step: STEPS[STEPS.indexOf(s.pullup!.step) + 1], since: now, movedBy: workoutId } };
}
