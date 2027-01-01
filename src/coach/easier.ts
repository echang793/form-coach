import { addDays, dayKey, fromKey } from './body';
import { State } from './state';

/** How many full weeks of training in a row earn an easier one. */
const HARD_WEEKS = 5;
export const mondayOf = (t: number | Date) => { const k = dayKey(new Date(t)); return addDays(k, -((fromKey(k).getDay() + 6) % 7)); };
/**
 * 'on' during an easier week, 'skipped' when she chose to train as usual. It only looks at finished weeks, so it can't change halfway through one.
 * People who train once or twice a week already rest enough.
 */
export function easierWeek(s: State, now = Date.now()): 'on' | 'skipped' | 'off' {
  const days = s.profile?.days ?? 0; if (days < 3) return 'off'; const start = mondayOf(now);
  for (let n = 1; n <= HARD_WEEKS; n++) {
    const from = addDays(start, -7 * n); const to = addDays(from, 7); const done = s.workouts.filter((w) => { const k = dayKey(w.date); return k >= from && k < to; });
    if (done.length < 3 || done.filter((w) => w.kind === 'strength' && !w.light).length < 2) return 'off';
  }
  return s.easySkip === start ? 'skipped' : 'on';
}
