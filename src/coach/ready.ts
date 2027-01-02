import { byId, Exercise, LIBRARY } from './library';
import { allowed, estimate, Planned, progress, repeatedFault, Session } from './planner';
import { State } from './state';

/** Short workouts anyone can start without planning. `ease` marks stretching, which doesn't need a warm-up or count toward heavier weights. */
export type Ready = { id: string; title: string; what: string; sets: number; ease?: boolean; moves: string[] };
export const READY: Ready[] = [
  { id: 'body', title: 'Full body, no equipment', what: 'Legs, chest, back and abs.', sets: 3, moves: ['bw-squat', 'pushup', 'reverse-lunge', 'superman', 'plank'] },
  { id: 'abs', title: 'Abs and core', what: 'The front, the sides and deep in your stomach.', sets: 2, moves: ['dead-bug', 'crunch', 'side-plank', 'leg-raise'] },
  { id: 'glutes', title: 'Glutes and hips', what: 'Good before a run or after a day of sitting.', sets: 3, moves: ['glute-bridge', 'donkey-kick', 'side-steps', 'single-leg-bridge'] },
  { id: 'arms', title: 'Arms and shoulders', what: 'Biceps, triceps and shoulders with dumbbells.', sets: 3, moves: ['curl', 'tri-extension', 'hammer-curl', 'kickback', 'lateral-raise'] },
  { id: 'upper', title: 'Upper body with dumbbells', what: 'One push, one pull and one press.', sets: 3, moves: ['db-floor-press', 'db-row', 'db-press', 'curl'] },
  { id: 'posture', title: 'Back and posture', what: 'For shoulders and backs that feel stiff from a desk.', sets: 2, moves: ['bird-dog', 'superman', 'prone-y', 'towel-row', 'cat-cow'] },
  { id: 'quiet', title: 'Quiet cardio', what: 'No jumping, so it suits an apartment.', sets: 3, moves: ['fast-march', 'step-jack', 'bw-squat', 'standing-march'] },
  { id: 'sweat', title: 'Fast cardio', what: 'Running and jumping on the spot.', sets: 3, moves: ['high-knees', 'mountain-climber', 'butt-kicks', 'squat-jump', 'jumping-jack'] },
  { id: 'stretch', title: 'Full-body stretch', what: 'Hips, back, legs and shoulders.', sets: 2, ease: true, moves: ['cat-cow', 'child-pose', 'down-dog', 'hip-flexor', 'forward-fold', 'cobra'] },
  { id: 'desk', title: 'Desk break', what: 'Done standing up, in your normal clothes.', sets: 1, ease: true, moves: ['chest-opener', 'arm-circles', 'quad-stretch', 'calf-stretch', 'bodyweight-hinge'] },
  { id: 'bed', title: 'Before bed', what: 'Slow stretches, mostly lying down.', sets: 2, ease: true, moves: ['knee-hug', 'open-book', 'forward-fold', 'child-pose'] },
];
/** Too hard, paused or missing equipment: the closest move of the same kind she can do takes its place. */
function fitting(s: State, id: string, used: string[]): Exercise | null {
  const ex = byId(id)!; const level = s.profile!.level; const ok = (e: Exercise) => allowed(e, s) && e.level <= level + (e.id === id && e.level === 2 ? 1 : 0) && !used.includes(e.id);
  const own = s.swaps[id] ? byId(s.swaps[id]) : undefined; if (own && ok(own)) return own; if (ok(ex)) return ex;
  return LIBRARY.filter((e) => e.pattern === ex.pattern && !!e.timed === !!ex.timed && ok(e)).sort((a, b) => Math.abs(a.level - ex.level) - Math.abs(b.level - ex.level))[0] ?? null;
}
/** The workout as she would do it today, or null when too little of it suits her. */
export function readySession(s: State, r: Ready): Session | null {
  const items: Planned[] = [];
  for (const id of r.moves) { const ex = fitting(s, id, items.map((i) => i.ex.id)); if (!ex) continue; const n = progress(s, ex, repeatedFault(s, ex), Date.now()); items.push({ ex, sets: r.sets, reps: n.reps, weight: n.weight }); }
  if (items.length < 3 || items.length < r.moves.length - 2) return null;
  const last = [...s.workouts].sort((a, b) => b.date.localeCompare(a.date))[0];
  return { slot: last?.slot ?? -1, title: r.title, kind: 'strength', minutes: Math.max(5, Math.round((estimate(items, s.profile!.goal) - (r.ease ? 5 : 0)) / 5) * 5), items, note: '', ...(r.ease ? { light: true } : {}) };
}
export const isEasy = (title: string) => READY.some((r) => r.ease && r.title === title);
