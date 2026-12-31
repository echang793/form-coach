import { describe, expect, it } from 'vitest';
import { analyzeClip, combine } from '../src/engine/analyze';
import { synth, SynthOptions } from '../src/engine/synth';
import { ClipOutcome, FormId } from '../src/engine/types';

const run = (f: FormId, o: SynthOptions = {}, avoid: string[] = []) => analyzeClip(synth(f, o), f, avoid);
function good(r: ClipOutcome) { if (!r.ok) throw new Error(`${r.title}: ${r.fix}`); return r; }
const status = (r: ClipOutcome, id: string) => good(r).checks.find((c) => c.id === id)?.status;
const forms: FormId[] = ['squat', 'lunge', 'pushup', 'bridge', 'rdl', 'pullup', 'kneeRaise', 'curl'];

describe('rep counting', () => {
  for (const f of forms) for (const reps of [3, 5, 10]) for (const seed of [1, 2, 3])
    it(`${f} x${reps} seed ${seed}`, () => expect(good(run(f, { reps, seed })).reps).toBe(reps));
  for (const f of forms) it(`${f}: ignores walking to and from the phone`, () => expect(good(run(f, { walkIn: true })).reps).toBe(5));
  for (const f of forms) it(`${f}: far side of the body hidden`, () => expect(good(run(f, { hideFar: true, reps: 6 })).reps).toBe(f === 'lunge' ? 6 : 6));
  it('squat reps from any direction', () => { for (const yaw of [0, 20, 45, 70, 90, -45]) expect(good(run('squat', { yaw })).reps).toBe(5); });
  it('fast and slow reps', () => {
    expect(good(run('squat', { down: 0.5, hold: 0.1, up: 0.5, rest: 0.3, reps: 8 })).reps).toBe(8);
    expect(good(run('squat', { down: 3, hold: 2, up: 2, reps: 4 })).reps).toBe(4);
  });
});

describe('good form gets no corrections', () => {
  for (const f of forms) for (const seed of [1, 2, 3, 4])
    it(`${f} seed ${seed}`, () => expect(good(run(f, { seed, noise: 0.004 })).checks.filter((c) => c.status === 'fix')).toEqual([]));
  it('squat from every angle', () => { for (const yaw of [0, 30, 45, 60, 90, -45]) expect(good(run('squat', { yaw })).checks.filter((c) => c.status === 'fix')).toEqual([]); });
});

describe('camera angle', () => {
  it('is recognised', () => {
    expect(good(run('squat', { yaw: 0 })).view).toBe('side');
    expect(good(run('squat', { yaw: 40 })).view).toBe('angled');
    expect(good(run('squat', { yaw: 90 })).view).toBe('front');
  });
  it('one diagonal clip covers every squat check', () => expect(good(run('squat', { yaw: 40 })).unseen).toEqual([]));
  it('says what a side view cannot show', () => expect(good(run('squat', { yaw: 0 })).unseen.map((u) => u.id)).toEqual(['knees']));
  it('refuses a push-up filmed from the head end', () => expect(run('pushup', { yaw: 88 }).ok).toBe(false));
});

describe('faults are found', () => {
  it('shallow squat, any angle', () => { for (const yaw of [0, 40, 90]) expect(status(run('squat', { range: 0, yaw }), 'depth')).toBe('fix'); });
  it('knees in', () => { for (const yaw of [40, 90]) expect(status(run('squat', { kneesIn: 0.55, yaw }), 'knees')).toBe('fix'); });
  it('squat folding forward', () => expect(status(run('squat', { lean: 66 }), 'lean')).toBe('fix'));
  it('dropping fast', () => expect(status(run('squat', { down: 0.45 }), 'tempo')).toBe('fix'));
  it('shallow lunge', () => expect(status(run('lunge', { range: 0 }), 'depth')).toBe('fix'));
  it('lunge tipping forward', () => expect(status(run('lunge', { lean: 50 }), 'lean')).toBe('fix'));
  it('lunge knee drifting in', () => expect(status(run('lunge', { yaw: 90, kneesIn: 0.2 }), 'knees')).toBe('fix'));
  it('push-up sagging', () => expect(status(run('pushup', { sag: 0.16 }), 'sag')).toBe('fix'));
  it('push-up piking', () => expect(status(run('pushup', { sag: -0.25 }), 'pike')).toBe('fix'));
  it('shallow push-up', () => expect(status(run('pushup', { range: 0 }), 'depth')).toBe('fix'));
  it('low bridge', () => expect(status(run('bridge', { range: 0 }), 'height')).toBe('fix'));
  it('rushed bridge', () => expect(status(run('bridge', { hold: 0, down: 0.6, up: 0.6 }), 'hold')).toBe('fix'));
  it('shallow hinge', () => expect(status(run('rdl', { range: 0.3 }), 'hinge')).toBe('fix'));
  it('squatting the deadlift', () => expect(status(run('rdl', { kneeBend: 75 }), 'kneeBend')).toBe('fix'));
});

describe('refuses instead of guessing', () => {
  it('feet out of frame', () => { const r = run('squat', { hideFeet: true }); expect(r.ok).toBe(false); if (!r.ok) expect(r.title).toContain('feet'); });
  it('nobody in shot', () => { const c = synth('squat'); c.frames = c.frames.map((r) => r.map((v, i) => (i ? 0 : v))); expect(analyzeClip(c, 'squat').ok).toBe(false); });
  it('standing still', () => expect(analyzeClip({ ...synth('squat'), frames: synth('squat', { reps: 0, walkIn: true }).frames }, 'squat').ok).toBe(false));
  it('empty clip', () => expect(analyzeClip({ aspect: 1, duration: 0, frames: [] }, 'squat').ok).toBe(false));
  it('wrong exercise', () => { expect(run('squat').ok && analyzeClip(synth('squat'), 'pushup').ok).toBe(false); expect(analyzeClip(synth('bridge'), 'squat').ok).toBe(false); });
});

it('respects movements to avoid', () => expect(good(run('squat', { range: 0 }, ['deepKnee'])).checks.some((c) => c.id === 'depth')).toBe(false));
it('two angles fill each other in', () => {
  const a = good(run('squat', { yaw: 0 })); const b = good(run('squat', { yaw: 90, kneesIn: 0.55 }));
  const r = combine('squat', [a, b], 'x', '2026-12-30');
  expect(r.unseen).toEqual([]); expect(r.checks.find((c) => c.id === 'knees')?.status).toBe('fix'); expect(r.reps).toBe(5);
});

it('lowering time is measured to within a quarter of the truth', () => {
  for (const f of ['squat', 'pushup', 'rdl', 'lunge'] as FormId[]) for (const down of [0.5, 1, 2, 3]) {
    const v = good(run(f, { down })).checks.find((c) => c.id === 'tempo')!.value;
    expect(Math.abs(v / down - 1), `${f} ${down}s measured ${v.toFixed(2)}`).toBeLessThan(0.25);
  }
});
it('a frame rate of 10 is enough', () => { for (const f of forms) expect(good(run(f, { fps: 10 })).reps).toBe(5); });
it('every position correction has a matching picture', () => {
  for (const [f, o, id] of [['squat', { range: 0, yaw: 40 }, 'depth'], ['pushup', { sag: 0.16 }, 'sag'], ['bridge', { range: 0 }, 'height'], ['rdl', { kneeBend: 75 }, 'kneeBend'], ['lunge', { lean: 50 }, 'lean']] as [FormId, SynthOptions, string][]) {
    const r = good(run(f, o)); const c = r.checks.find((x) => x.id === id)!;
    expect(r.stills.some((s) => s.t === c.t && s.clip === c.clip), f).toBe(true);
  }
});

describe('her main exercises', () => {
  const none = (r: ClipOutcome) => expect(good(r).checks.filter((c) => c.status !== 'good')).toEqual([]);
  it('plank: measures the hold and finds nothing wrong with a good one', () => {
    for (const seed of [1, 2, 3]) { const r = good(run('plank', { seconds: 40, seed })); expect(Math.abs(r.hold! - 42)).toBeLessThanOrEqual(1); none(r); }
  });
  it('plank: the hip chart has one point per second and shows the drop', () => {
    const r = good(run('plank', { seconds: 60, sag: 0.13, sagFrom: 35 })); const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    expect(Math.abs(r.trace!.length - r.hold!)).toBeLessThanOrEqual(1); expect(Math.abs(avg(r.trace!.slice(5, 25)))).toBeLessThan(0.05); expect(avg(r.trace!.slice(-15))).toBeLessThan(avg(r.trace!.slice(5, 25)) - 0.05);
  });
  it('plank: says when the hips started to drop', () => {
    const c = good(run('plank', { seconds: 60, sag: 0.13, sagFrom: 35 })).checks.find((x) => x.id === 'sag')!;
    expect(c.status).toBe('fix'); expect(Math.abs(c.from! - 36)).toBeLessThanOrEqual(1);
  });
  it('plank: a brief wobble is not a correction', () => {
    const a = synth('plank', { seconds: 40 }); const b = synth('plank', { seconds: 40, sag: 0.13 });
    a.frames = a.frames.map((f, i) => (f[0] > 20 && f[0] < 21.5 ? b.frames[i] : f)); expect(status(analyzeClip(a, 'plank'), 'sag')).not.toBe('fix');
  });
  it('plank: hips high, and shoulders behind the elbows', () => { expect(status(run('plank', { sag: -0.2 }), 'pike')).toBe('fix'); expect(status(run('plank', { drift: 0.24 }), 'stack')).toBe('fix'); });
  it('plank: refuses standing, a head-on view and lying down', () => {
    expect(analyzeClip(synth('squat'), 'plank').ok).toBe(false); expect(run('plank', { yaw: 85 }).ok).toBe(false); expect(analyzeClip(synth('bridge'), 'plank').ok).toBe(false);
  });
  it('pull-up: good reps from the front, back, diagonal and side', () => { for (const yaw of [0, 40, 90, 140, 180]) { const r = good(run('pullup', { yaw })); expect(r.reps).toBe(5); expect(r.checks.filter((c) => c.status === 'fix')).toEqual([]); } });
  it('pull-up faults', () => {
    for (const yaw of [40, 90]) { expect(status(run('pullup', { range: 0, yaw }), 'top')).toBe('fix'); expect(status(run('pullup', { short: 1, yaw }), 'hang')).toBe('fix'); }
    expect(status(run('pullup', { swing: 0.25 }), 'swing')).toBe('fix'); expect(status(run('pullup', { up: 0.4 }), 'release')).toBe('fix');
  });
  it('leg raise: good reps and faults from a diagonal', () => {
    none(run('kneeRaise', { yaw: 40, up: 1.6 })); expect(status(run('kneeRaise', { yaw: 40, range: 0 }), 'raiseHeight')).toBe('fix');
    expect(status(run('kneeRaise', { yaw: 40, short: 1 }), 'reset')).toBe('fix'); expect(status(run('kneeRaise', { yaw: 40, up: 0.35 }), 'release')).toBe('fix');
  });
  it('curl: good reps, alternating arms and faults', () => {
    none(run('curl', { up: 1.6 })); expect(good(run('curl', { alternate: true, yaw: 35, reps: 8 })).reps).toBe(8);
    expect(status(run('curl', { swing: 22 }), 'sway')).toBe('fix'); expect(status(run('curl', { drift: 50 }), 'elbow')).toBe('fix');
    expect(status(run('curl', { range: 0 }), 'curlTop')).toBe('fix'); expect(status(run('curl', { short: 1 }), 'curlLow')).toBe('fix'); expect(status(run('curl', { up: 0.4 }), 'release')).toBe('fix');
  });
  it('combo: counts rounds and passes good form', () => { for (const reps of [2, 3, 6]) for (const seed of [1, 2]) { const r = good(run('complex', { reps, seed })); expect(r.reps).toBe(reps); expect(r.unseen).toEqual([]); expect(r.checks.filter((c) => c.status === 'fix')).toEqual([]); } });
  it('combo faults land on the right part', () => {
    expect(status(run('complex', { sag: 0.14 }), 'sag')).toBe('fix'); expect(status(run('complex', { far: 0.32 }), 'close')).toBe('fix'); expect(status(run('complex', { stoop: 28 }), 'tall')).toBe('fix');
    expect(status(run('complex', { range: 0 }), 'raiseTop')).toBe('fix'); expect(status(run('complex', { swing: 22 }), 'sway')).toBe('fix');
  });
  it('combo: refuses plain push-ups and a front view', () => { expect(analyzeClip(synth('pushup'), 'complex').ok).toBe(false); expect(run('complex', { yaw: 85 }).ok).toBe(false); });
  it('mix-ups are refused, not scored', () => { for (const [a, b] of [['squat', 'pullup'], ['curl', 'pullup'], ['squat', 'curl'], ['pushup', 'curl'], ['plank', 'pushup'], ['curl', 'kneeRaise']] as [FormId, FormId][]) expect(analyzeClip(synth(a), b).ok, `${a} as ${b}`).toBe(false); });
});

it('planks work at the slower frame rate the app uses', () => {
  const r = good(run('plank', { fps: 5, seconds: 90, sag: 0.13, sagFrom: 60 })); expect(Math.abs(r.hold! - 92)).toBeLessThanOrEqual(1);
  expect(Math.abs(r.checks.find((c) => c.id === 'sag')!.from! - 61)).toBeLessThanOrEqual(1);
});
it('her exercises: walking to and from the phone, and a hidden far side', () => {
  for (const f of ['pullup', 'kneeRaise', 'curl', 'complex'] as FormId[]) { expect(good(run(f, { walkIn: true })).reps, f).toBe(5); expect(good(run(f, { hideFar: true })).reps, f).toBe(5); }
  expect(Math.abs(good(run('plank', { walkIn: true, seconds: 40 })).hold! - 42)).toBeLessThanOrEqual(6);
});

it('combo: stopping at shoulder height is flagged, full overhead is not', () => {
  const low = good(run('complex', { range: 0 })).checks.find((c) => c.id === 'raiseTop')!; expect(low.status).toBe('fix'); expect(low.display).toBe('About shoulder height');
  expect(good(run('complex')).checks.find((c) => c.id === 'raiseTop')).toMatchObject({ status: 'good', display: 'Fully overhead' });
});
