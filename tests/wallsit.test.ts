import { describe, expect, it } from 'vitest';
import { findExercise } from '../src/coach/chat';
import { feedback } from '../src/coach/feedback';
import { amountText, byId, hurtBy } from '../src/coach/library';
import { nextSession, progress, todaySession } from '../src/coach/planner';
import { EMPTY, parseState, Profile, State, Workout } from '../src/coach/state';
import { warmUp } from '../src/coach/warmup';
import { analyzeClip, combine } from '../src/engine/analyze';
import { synth, SynthOptions } from '../src/engine/synth';
import { ClipOutcome } from '../src/engine/types';

const run = (o: SynthOptions = {}, avoid: string[] = []) => analyzeClip(synth('wall-sit', { fps: 5, ...o }), 'wall-sit', avoid);
const good = (r: ClipOutcome) => { if (!r.ok) throw new Error(`${r.title}: ${r.fix}`); return r; };
const of = (r: ClipOutcome, id: string) => good(r).checks.find((c) => c.id === id)!;
const day = 86400000; const t0 = Date.parse('2027-01-04T18:00:00Z');
const me = (p: Partial<Profile> = {}, s: Partial<State> = {}): State => ({ ...EMPTY, profile: { name: '', goal: 'fitness', level: 1, days: 3, minutes: 45, equip: [], avoid: [], enjoys: [], mains: ['wall-sit'], tone: 'gentle', units: 'lb', ...p }, ...s });

describe('wall sit check', () => {
  it('times a good one and finds nothing wrong, from either side', () => {
    for (const yaw of [0, 180, 12, -12]) for (const seed of [1, 2, 3]) { const r = good(run({ yaw, seed })); expect(Math.abs(r.hold! - 32)).toBeLessThanOrEqual(1); expect(r.view).toBe('side'); expect(r.checks.map((c) => c.id)).toEqual(['shins', 'depth', 'low', 'lean']); expect(r.checks.filter((c) => c.status !== 'good'), `${yaw}`).toEqual([]); expect(r.trace).toBeUndefined(); }
    expect(good(run({ hideFar: true })).checks.every((c) => c.status === 'good')).toBe(true); expect(good(run({ noise: 0.006 })).checks.filter((c) => c.status === 'fix')).toEqual([]);
  });
  it('a slightly high one is fine', () => expect(of(run({ sag: 0.17 }), 'depth').status).toBe('good'));
  it('says when she slid up', () => { const c = of(run({ seconds: 40, sag: 0.6, sagFrom: 25 }), 'depth'); expect(c.status).toBe('fix'); expect(Math.abs(c.from! - 26)).toBeLessThanOrEqual(1); });
  it('too low, feet wrong both ways, and leaning off the wall', () => {
    expect(of(run({ sag: -0.5 }), 'low').status).toBe('fix'); expect(of(run({ drift: 28 }), 'shins')).toMatchObject({ status: 'fix', display: 'Feet too close to the wall' }); expect(of(run({ drift: -28 }), 'shins')).toMatchObject({ status: 'fix', display: 'Feet too far from the wall' });
    expect(of(run({ drift: 28, yaw: 180 }), 'shins').display).toBe('Feet too close to the wall'); expect(of(run({ swing: 28 }), 'lean').status).toBe('fix');
  });
  it('never asks her to go lower when she avoids deep knee bending', () => expect(good(run({ sag: 0.6 }, ['deepKnee'])).checks.some((c) => c.id === 'depth')).toBe(false));
  it('refuses what it cannot judge', () => { expect(run({ yaw: 90 }).ok).toBe(false); expect(run({ seconds: 2 }).ok).toBe(false); expect(analyzeClip(synth('curl'), 'wall-sit').ok).toBe(false); expect(analyzeClip(synth('squat', { hold: 3 }), 'wall-sit').ok).toBe(false); });
  it('saves and explains itself in seconds', () => { const a = combine('wall-sit', [good(run({ sag: 0.6, sagFrom: 10 }))], 'x', '2027-01-04'); expect('trace' in a).toBe(false); expect(feedback(a, 'gentle').fixes[0].title).toMatch(/^Sitting too high from about \d+ seconds in$/); });
});

describe('wall sit in workouts', () => {
  it('shows up within two workouts when it is a main exercise, as a timed hold', () => {
    const a = nextSession(me(), t0); const i = a.items.find((x) => x.ex.id === 'wall-sit')!; expect(i).toBeTruthy(); expect(amountText(i.ex, i.reps)).toBe('20 seconds'); expect(i.weight).toBe(0);
  });
  it('people who did not choose it keep their usual squat', () => { const ids = nextSession(me({ mains: ['plank'] }), t0).items.map((i) => i.ex.id); expect(ids).not.toContain('wall-sit'); });
  it('gets five seconds longer after an easy one, up to 45', () => {
    const w = (n: number): Workout => ({ id: 'a', date: new Date(t0).toISOString(), title: 'x', kind: 'strength', slot: 0, exercises: [{ id: 'wall-sit', effort: 'easy', sets: [{ reps: n, weight: 0, done: true }] }] });
    expect(progress(me({}, { workouts: [w(20)] }), byId('wall-sit')!, null, t0 + 2 * day).reps).toBe(25); expect(progress(me({}, { workouts: [w(45)] }), byId('wall-sit')!, null, t0 + 2 * day).reps).toBe(45);
  });
  it('is left out for sore legs and for people who avoid deep knee bending', () => {
    const d = new Date(t0); const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    expect(todaySession(me({}, { today: { date: key, mood: ['legs'] } }), t0).items.map((i) => i.ex.id)).not.toContain('wall-sit'); expect(nextSession(me({ avoid: ['deepKnee'] }), t0).items.map((i) => i.ex.id)).not.toContain('wall-sit');
  });
  it('stopping it for pain also stops deep squats, and the other way round', () => { expect(hurtBy('wall-sit')).toEqual(expect.arrayContaining(['wall-sit', 'bw-squat', 'goblet-squat', 'leg-press'])); expect(hurtBy('wall-sit')).not.toContain('box-squat'); expect(hurtBy('bw-squat')).toContain('wall-sit'); });
  it('gets a leg warm-up, and the coach knows it by name', () => { const s = me(); expect(warmUp(s, [byId('wall-sit')!])).toContain('bw-squat'); for (const q of ['how do i do a wall sit', 'swap wall sits', 'wall-sit form', '靠墙静蹲怎么做', '靠墙蹲']) expect(findExercise(q, s)?.id, q).toBe('wall-sit'); });
  it('is kept when her data is saved and opened again', () => expect(parseState(JSON.stringify(me())).profile!.mains).toEqual(['wall-sit']));
});
