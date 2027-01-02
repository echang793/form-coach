import { byId, Exercise, Pattern } from './library';
import { allowed } from './planner';
import { State } from './state';

/** Seconds for each move, after a few to get ready. */
export const WARM = 40; export const WARM_LEAD = 4;
/** Easy moves that wake up what today's workout uses. Everything is done without equipment. */
export function warmUp(s: State, items: Exercise[], short = false): string[] {
  if (!items.length) return [];
  const has = (...p: Pattern[]) => items.some((i) => p.includes(i.pattern)); const used = items.map((i) => i.id);
  const can = (id: string) => { const e = byId(id)!; return !used.includes(id) && allowed(e, s); };
  const one = (...ids: string[]) => ids.filter(can).slice(0, 1);
  const legs = has('squat', 'lunge', 'glute', 'calf', 'complex'); const arms = has('push', 'pull', 'overhead', 'arms', 'triceps', 'complex'); const hinge = has('hinge', 'glute', 'complex');
  const order = [
    ...one('fast-march', 'step-jack', 'side-steps'),
    ...(legs ? one('bw-squat', 'box-squat', 'ankle-rock') : []), ...(arms ? one('arm-circles', 'towel-row') : []),
    ...(hinge ? one('bodyweight-hinge') : []), ...(has('push', 'complex') ? one('wall-pushup') : []), ...(legs ? one('ankle-rock') : []),
    // Days with little else on them get gentle moves for the spine and hips.
    ...one('cat-cow'), ...one('open-book'), ...one('side-steps'), ...one('standing-march'),
  ];
  return [...new Set(order)].slice(0, short ? 2 : s.profile!.minutes <= 20 ? 3 : 4);
}
