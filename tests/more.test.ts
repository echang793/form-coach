import { describe, expect, it } from 'vitest';
import { workoutKcal } from '../src/coach/body';
import { byId, hurtBy, LIBRARY } from '../src/coach/library';
import { allowed, nextSession, todaySession } from '../src/coach/planner';
import { drawMove } from '../src/ui/moves';
import { look } from '../src/ui/theme';
import { READY, readySession } from '../src/coach/ready';
import { EMPTY, Profile, State, Workout } from '../src/coach/state';

const st = (p: Partial<Profile> = {}, more: Partial<State> = {}): State => ({ ...EMPTY, profile: { name: '', goal: 'fitness', level: 1, days: 3, minutes: 45, equip: [], avoid: [], enjoys: [], mains: [], tone: 'gentle', units: 'lb', ...p }, ...more });
describe('ready-made workouts', () => {
  it('name real exercises, and never include one that does not suit her', () => {
    for (const r of READY) for (const id of r.moves) expect(byId(id), id).toBeTruthy();
    for (const level of [1, 2, 3] as const) for (const equip of [[], ['dumbbells'], ['dumbbells', 'bands', 'bench', 'bar', 'gym', 'station']] as Profile['equip'][]) for (const avoid of [[], ['floor'], ['impact'], ['deepKnee', 'wrists'], ['overhead', 'hinge']] as Profile['avoid'][]) {
      const s = st({ level, equip, avoid }, { paused: { crunch: 'x' } }); const shown = READY.map((r) => readySession(s, r)).filter((n) => n); expect(shown.length, `${level} ${equip} ${avoid}`).toBeGreaterThanOrEqual(4);
      for (const n of shown) { const ids = n!.items.map((i) => i.ex.id); expect(new Set(ids).size).toBe(ids.length); for (const i of n!.items) { expect(allowed(i.ex, s), i.ex.id).toBe(true); expect(i.reps).toBeGreaterThan(0); } expect(n!.minutes).toBeGreaterThanOrEqual(5); expect(n!.minutes).toBeLessThanOrEqual(45); }
    }
  });
  it('do not move the plan along, and stretching does not change weights', () => {
    const s = st({ equip: ['dumbbells'], level: 2 }); const day = (n: number) => new Date(2027, 2, n, 9).toISOString(); const first = nextSession(s, Date.parse(day(1))); const w = (id: string, n: number, x: ReturnType<typeof nextSession>): Workout => ({ id, date: day(n), title: x.title, kind: x.kind, slot: x.slot, ...(x.light ? { light: true as const } : {}), exercises: x.items.map((i) => ({ id: i.ex.id, effort: 'ok' as const, sets: [{ reps: i.reps, weight: 0, done: true }] })) });
    const a = { ...s, workouts: [w('a', 1, first)] }; const b = { ...a, workouts: [...a.workouts, w('b', 2, readySession(a, READY.find((r) => r.id === 'stretch')!)!)] };
    expect(todaySession(b, Date.parse(day(4))).title).toBe(todaySession(a, Date.parse(day(4))).title); expect(todaySession(b, Date.parse(day(4))).slot).toBe(1);
  });
  it('stretching uses fewer calories than lifting, and cardio more', () => { const k = (title: string) => workoutKcal({ title, kind: 'strength', minutes: 30 }, 60); expect(k('Full-body stretch')).toBeLessThan(k('Full body A')); expect(k('Fast cardio')).toBeGreaterThan(k('Full body A')); });
});
it('abs, stretches and cardio vary over the weeks while the main lifts stay', () => {
  let s = st({ equip: ['dumbbells'], level: 2, minutes: 60, goal: 'fitness' }); const seen: Record<string, Set<string>> = {}; let now = new Date(2027, 2, 1, 9).getTime();
  for (let i = 0; i < 24; i++) { const n = nextSession(s, now); for (const x of n.items) (seen[x.ex.pattern] ??= new Set()).add(x.ex.id); s = { ...s, workouts: [...s.workouts, { id: `${i}`, date: new Date(now).toISOString(), title: n.title, kind: n.kind, slot: n.slot, exercises: n.items.map((x) => ({ id: x.ex.id, effort: 'ok', sets: [{ reps: x.reps, weight: 20, done: true }] })) }] }; now += 2 * 86400000; }
  expect(seen.core.size).toBeGreaterThanOrEqual(4); expect(seen.mobility.size).toBeGreaterThanOrEqual(5); expect(seen.cardio.size).toBeGreaterThanOrEqual(3); expect(seen.push.size).toBeLessThanOrEqual(2); expect(seen.hinge.size).toBe(1);
});
it('the finish jump is drawn safely for both figures', () => { for (const k of ['woman', 'man'] as const) for (let e = 0; e <= 1; e += 0.1) expect(JSON.stringify(drawMove('celebrate', e, look('tan', 'light', k)).nodes)).not.toMatch(/null|NaN/); expect(byId('celebrate')).toBeUndefined(); });
it('pain in one exercise rests its close relatives', () => { expect(hurtBy('kickback')).toContain('pushdown'); expect(hurtBy('bulgarian')).toContain('reverse-lunge'); expect(hurtBy('curl')).toContain('hammer-curl'); expect(hurtBy('db-floor-press')).toContain('db-bench-press'); });
it('every exercise can be swapped for, or is listed in a group', () => { for (const e of LIBRARY) expect(['squat', 'lunge', 'push', 'pull', 'hinge', 'glute', 'calf', 'core', 'overhead', 'arms', 'triceps', 'complex', 'mobility', 'cardio']).toContain(e.pattern); });
