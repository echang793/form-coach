import { describe, expect, it } from 'vitest';
import { reply, safety } from '../src/coach/chat';
import { feedback } from '../src/coach/feedback';
import { amountText, byId, hurtBy, LIBRARY } from '../src/coach/library';
import { allowed, estimate, nextSession, progress } from '../src/coach/planner';
import { pullupSet } from '../src/coach/pullups';
import { EMPTY, Goal, GOALS, Profile, State, Workout } from '../src/coach/state';
import { FORMS } from '../src/engine/forms';
import { Analysis } from '../src/engine/types';

const base: Profile = { name: 'Sam', goal: 'muscle', level: 2, days: 3, minutes: 45, equip: ['dumbbells', 'bar', 'station'], avoid: [], enjoys: [], mains: ['plank', 'pullup', 'kneeRaise', 'curl', 'complex'], tone: 'gentle', units: 'lb' };
const st = (p: Partial<Profile> = {}, s: Partial<State> = {}): State => ({ ...EMPTY, profile: { ...base, ...p }, ...s });
const DAY = 86400000; const T0 = Date.UTC(2026, 0, 5, 17);
const log = (id: string, n: number, reps: number, weight: number, effort: 'easy' | 'ok' | 'hard', done = 3): Workout => ({ id: `w${n}`, date: new Date(T0 + n * DAY).toISOString(), title: 't', kind: 'strength', slot: n, exercises: [{ id, effort, sets: [0, 1, 2].map((i) => ({ reps, weight, done: i < done })) }] });

describe('exercise facts', () => {
  const load = (id: string) => byId(id)!.loads ?? [];
  it('everything done with the arms overhead is marked, so "avoid reaching overhead" really works', () => {
    for (const id of ['pullup', 'assisted-pullup', 'foot-pullup', 'dead-hang', 'slow-negative', 'lat-pulldown', 'db-press', 'complex', 'complex-knees', 'arm-circles', 'jumping-jack', 'step-jack', 'prone-y']) expect(load(id), id).toContain('overhead');
  });
  it('floor, bending, knee and wrist work is marked too', () => {
    for (const id of ['pushup', 'plank', 'side-plank', 'dead-bug', 'glute-bridge', 'hip-thrust', 'hip-flexor', 'cat-cow', 'complex']) expect(load(id), id).toContain('floor');
    for (const id of ['rdl', 'db-row', 'complex']) expect(load(id), id).toContain('hinge');
    for (const id of ['split-squat-hold', 'reverse-lunge', 'goblet-squat', 'leg-press', 'complex']) expect(load(id), id).toContain('deepKnee');
    for (const id of ['pushup', 'incline-pushup', 'wall-pushup', 'cat-cow']) expect(load(id), id).toContain('wrists');
  });
  it('one-sided exercises say so', () => {
    for (const id of ['reverse-lunge', 'db-row', 'side-plank', 'dead-bug', 'step-up', 'single-leg-bridge', 'calf-stretch', 'open-book']) expect(amountText(byId(id), 10), id).toMatch(/each side$/);
    expect(amountText(byId('curl'), 1)).toBe('1 rep'); expect(amountText(byId('plank'), 30)).toBe('30 seconds');
  });
  it('lifting from the floor always mentions the back, because the camera cannot check it', () => { for (const id of ['rdl', 'complex', 'complex-knees', 'db-row']) expect(byId(id)!.how, id).toMatch(/flat back|back flat/); });
  it('every weighted exercise needs something to hold', () => { for (const e of LIBRARY) if (e.weighted) expect(e.equip?.length, e.id).toBeGreaterThan(0); });
  it('pain stops the whole movement, not just one version of it', () => {
    for (const id of ['pullup', 'dead-hang', 'foot-pullup']) expect(hurtBy(id)).toEqual(expect.arrayContaining(['pullup', 'assisted-pullup', 'foot-pullup', 'slow-negative', 'dead-hang']));
    expect(hurtBy('complex')).toEqual(expect.arrayContaining(['complex-knees', 'rdl', 'pushup', 'db-press'])); expect(hurtBy('cat-cow')).toEqual(['cat-cow']);
  });
});

describe('progress rules', () => {
  const curl = byId('curl')!; const go = (l: Workout[], now?: number) => progress(st({}, { workouts: l }), curl, null, now);
  it('one easy session is enough, one "about right" is not', () => { expect(go([log('curl', 1, 8, 15, 'easy')]).reps).toBe(9); expect(go([log('curl', 1, 8, 15, 'ok')]).reps).toBe(8); });
  it('after an increase, the new level has to be solid before the next', () => { expect(go([log('curl', 1, 8, 15, 'ok'), log('curl', 3, 9, 15, 'ok')]).reps).toBe(9); expect(go([log('curl', 1, 8, 15, 'ok'), log('curl', 3, 9, 15, 'ok'), log('curl', 5, 9, 15, 'ok')]).reps).toBe(10); });
  it('unfinished sets never earn an increase', () => expect(go([log('curl', 1, 8, 15, 'easy', 2)]).reps).toBe(8));
  it('too hard at the bottom of the range means less weight, not endless rep cuts', () => { expect(go([log('curl', 1, 8, 50, 'hard')])).toMatchObject({ reps: 8, weight: 45 }); expect(go([log('curl', 1, 8, 2.5, 'hard')])).toMatchObject({ reps: 7, weight: 2.5 }); });
  it('a set done lighter sets the level', () => { const l = log('curl', 1, 8, 20, 'ok'); l.exercises[0].sets[2].weight = 15; expect(go([l]).weight).toBe(15); });
  it('a three-week break starts lighter', () => { const l = [log('curl', 1, 10, 30, 'ok'), log('curl', 3, 10, 30, 'ok')]; expect(go(l, T0 + 30 * DAY)).toMatchObject({ reps: 10, weight: 27.5 }); expect(go(l, T0 + 5 * DAY).reps).toBe(11); });
  it('beginners and small muscles never get heavy low-rep sets', () => { expect(progress(st({ goal: 'strength', level: 1 }), byId('goblet-squat')!, null).reps).toBe(8); expect(progress(st({ goal: 'strength' }), curl, null).reps).toBe(8); expect(progress(st({ goal: 'strength' }), byId('rdl')!, null).reps).toBe(5); });
});

describe('plans', () => {
  it('beginners who chose pull-ups or the combo start with an easier version', () => {
    const ids = [0, 1].flatMap((n) => nextSession(st({ level: 1 }, { workouts: n ? [log('x', 0, 1, 0, 'ok')] : [] }), T0 + 4 * DAY).items.map((i) => i.ex.id)); // both days
    expect(ids).toContain('foot-pullup'); expect(ids).toContain('complex-knees'); expect(ids).not.toContain('pullup'); expect(ids).not.toContain('complex');
  });
  it('the combo is not stacked with the same work again', () => { const i = nextSession(st({ minutes: 60, level: 3 })).items; expect(i.some((x) => x.ex.id === 'complex')).toBe(true); expect(i.some((x) => ['push', 'hinge', 'overhead'].includes(x.ex.pattern))).toBe(false); });
  it('moving up to full pull-ups starts with single reps, not a number she has never done', () => {
    expect(pullupSet(st({}, { pullup: { step: 'full', since: '2026-01-01', movedBy: 'w' } }))!.reps).toBe(1); expect(pullupSet(st({}, { pullup: { step: 'full', since: '2026-01-01' } }))!.reps).toBe(2);
  });
  it('new runners walk and run, for 25 minutes at most', () => { const n = nextSession(st({ goal: 'endurance', level: 1, minutes: 60, enjoys: ['run'] })); expect(n).toMatchObject({ title: 'Running', minutes: 25 }); expect(n.note).toMatch(/walk/); });
  it('yoga and Pilates take turns, and neither is offered to someone avoiding the floor', () => {
    const y = (title: string, n: number): Workout => ({ id: `a${n}`, date: new Date(T0 + n * DAY).toISOString(), title, kind: 'activity', slot: 5, exercises: [] });
    const p = { goal: 'mobility' as Goal, enjoys: ['yoga', 'pilates'] as Profile['enjoys'] };
    expect(nextSession(st(p, { workouts: [y('Yoga', 1)] }), T0 + 3 * DAY).title).toBe('Pilates'); expect(nextSession(st(p, { workouts: [y('Yoga', 1), y('Pilates', 2)] }), T0 + 3 * DAY).title).toBe('Yoga');
    expect(nextSession(st({ ...p, avoid: ['floor'] }, { workouts: [y('Yoga', 1)] }), T0 + 3 * DAY).kind).toBe('strength');
  });

  it('holds up over 12 weeks for many kinds of people', () => {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const all = ['dumbbells', 'bands', 'bench', 'gym', 'bar', 'station'] as Profile['equip']; const av = ['deepKnee', 'hinge', 'overhead', 'wrists', 'impact', 'floor'] as Profile['avoid'];
    for (let person = 0; person < 240; person++) {
      const p: Partial<Profile> = { goal: (Object.keys(GOALS) as Goal[])[person % 5], level: (1 + (person % 3)) as 1 | 2 | 3, days: 1 + Math.floor(rnd() * 7), minutes: [20, 30, 45, 60][Math.floor(rnd() * 4)], equip: all.filter(() => rnd() < 0.5), avoid: av.filter(() => rnd() < 0.2), mains: (Object.keys(FORMS) as Profile['mains']).filter(() => rnd() < 0.35), enjoys: (['run', 'yoga', 'pilates'] as const).filter(() => rnd() < 0.3), units: rnd() < 0.5 ? 'lb' : 'kg' };
      let s = st(p, person % 4 === 0 && p.equip!.includes('bar') ? { pullup: { step: 'hang', since: '2026-01-01' } } : {}); let lastTitle = ''; let now = T0;
      for (let n = 0; n < 12 * p.days!; n++) {
        const x = nextSession(s, now); const who = `person ${person} session ${n} ${JSON.stringify(p)}`;
        if (x.title.startsWith('Full body')) { expect(x.title, who).not.toBe(lastTitle); }
        lastTitle = x.title;
        if (x.kind === 'strength') {
          expect(x.items.length, who).toBeGreaterThanOrEqual(3); expect(estimate(x.items, s.profile!.goal), who).toBeLessThanOrEqual(p.minutes! * 1.1 + 6);
          for (const i of x.items) {
            expect(allowed(i.ex, s), `${who} ${i.ex.id}`).toBe(true); expect(i.sets).toBeGreaterThanOrEqual(1); expect(i.sets).toBeLessThanOrEqual(4);
            expect(i.reps, `${who} ${i.ex.id}`).toBeGreaterThanOrEqual(1); expect(i.reps, `${who} ${i.ex.id}`).toBeLessThanOrEqual(i.ex.timed ? 60 : 18); expect(Number.isFinite(i.weight)).toBe(true);
            // Nothing jumps: compare with the last time she did it.
            const was = [...s.workouts].reverse().flatMap((w) => w.exercises).find((e) => e.id === i.ex.id)?.sets[0];
            if (was && was.weight) expect(i.weight, `${who} ${i.ex.id}`).toBeLessThanOrEqual(was.weight + 5);
          }
        }
        const w: Workout = { id: `w${n}`, date: new Date(now).toISOString(), title: x.title, kind: x.kind, slot: x.slot, minutes: x.minutes, exercises: x.items.map((i) => ({ id: i.ex.id, effort: (['easy', 'ok', 'ok', 'hard'] as const)[Math.floor(rnd() * 4)], sets: Array.from({ length: i.sets }, () => ({ reps: i.reps, weight: i.ex.weighted ? i.weight || 10 : 0, done: rnd() < 0.95 })) })) };
        s = { ...s, workouts: [...s.workouts, w] }; now += Math.max(1, Math.round(7 / p.days!)) * DAY + (rnd() < 0.03 ? 25 * DAY : 0);
      }
    }
  }, 60000);
});

describe('chat and feedback', () => {
  it('ordinary words do not set off the emergency answer', () => { for (const m of ['what number of reps should I do', 'numbers for my curl', 'is there a harder one']) expect(safety(m), m).toBeNull(); for (const m of ['my arm went numb', 'numbness in my hand', 'I passed out']) expect(safety(m)!.text, m).toMatch(/emergency/); });
  it('answers self-criticism with care, not a swap', () => { const r = reply('I hate my body', st()); expect(r.action).toBeUndefined(); expect(r.text).toMatch(/therapist/); });
  it('never reports more bad rounds than there were', () => {
    const a: Analysis = { id: 'a', date: '2026-01-01', form: 'complex', views: ['side'], reps: 2, avgRepSeconds: 9, unseen: [], stills: [], version: 1, checks: [{ id: 'sag', label: 'Hips sagging in push-ups', status: 'fix', value: 0.1, display: 'x', badReps: [1, 2, 3, 4], clip: 0, t: 1 }] } as unknown as Analysis;
    expect(feedback(a, 'direct').fixes[0].title).toBe('Hips sagging in push-ups: 4 push-ups');
  });
});
