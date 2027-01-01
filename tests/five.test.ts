import { describe, expect, it } from 'vitest';
import { analyzeClip, combine } from '../src/engine/analyze';
import { FORM_LIST } from '../src/engine/forms';
import { synth, SynthOptions } from '../src/engine/synth';
import { ClipOutcome, FormId } from '../src/engine/types';

const run = (f: FormId, o: SynthOptions = {}, avoid: string[] = []) => analyzeClip(synth(f, o), f, avoid);
function good(r: ClipOutcome) { if (!r.ok) throw new Error(`${r.title}: ${r.fix}`); return r; }
const status = (r: ClipOutcome, id: string) => good(r).checks.find((c) => c.id === id)?.status;
const notGood = (r: ClipOutcome) => good(r).checks.filter((c) => c.status !== 'good').map((c) => `${c.id} ${c.value.toFixed(2)}`);
const YAW: Partial<Record<FormId, number>> = { 'db-press': 40, 'lateral-raise': 40 };
const lifts: FormId[] = ['db-press', 'lateral-raise', 'hip-thrust', 'db-row'];

describe('press, lateral raise, hip thrust and row', () => {
  for (const f of lifts) {
    const at = { yaw: YAW[f] ?? 0 };
    it(`${f}: counts reps and passes good form`, () => { for (const reps of [3, 5, 10]) for (const seed of [1, 2, 3]) { const r = good(run(f, { reps, seed, ...at })); expect(r.reps, `${reps} seed ${seed}`).toBe(reps); expect(notGood(r)).toEqual([]); } });
    it(`${f}: more shake, slower camera, walking in, far side hidden`, () => {
      for (const seed of [1, 2, 3]) expect(good(run(f, { ...at, seed, noise: 0.006 })).checks.filter((c) => c.status === 'fix')).toEqual([]);
      expect(good(run(f, { ...at, fps: 10 })).reps).toBe(5); expect(good(run(f, { ...at, walkIn: true })).reps).toBe(5); expect(good(run(f, { yaw: 0, hideFar: true })).reps).toBe(5);
    });
    it(`${f}: small phone placement mistakes do not invent faults`, () => { for (const d of [-12, 12]) expect(good(run(f, { yaw: at.yaw + d })).checks.filter((c) => c.status === 'fix'), `${d}`).toEqual([]); });
    it(`${f}: dropping the weight`, () => expect(status(run(f, { ...at, up: 0.35 }), 'release')).toBe('fix'));
  }
  it('press faults', () => {
    for (const yaw of [0, 40, 90]) { expect(status(run('db-press', { yaw, range: 0 }), 'pressTop'), `${yaw}`).toBe('fix'); expect(status(run('db-press', { yaw, short: 1 }), 'pressLow'), `${yaw}`).toBe('fix'); }
    expect(status(run('db-press', { yaw: 40, swing: 24 }), 'sway')).toBe('fix'); expect(status(run('db-press', { yaw: 0, swing: 20 }), 'sway')).toBe('fix');
  });
  it('press: one arm at a time', () => { const r = good(run('db-press', { yaw: 40, alternate: true, reps: 8 })); expect(r.reps).toBe(8); expect(r.checks.filter((c) => c.status === 'fix')).toEqual([]); });
  it('lateral raise faults', () => {
    for (const yaw of [0, 40, 90]) { expect(status(run('lateral-raise', { yaw, range: 0 }), 'armTop'), `${yaw}`).toBe('fix'); expect(status(run('lateral-raise', { yaw, drift: 48 }), 'armHigh'), `${yaw}`).toBe('fix'); }
    expect(status(run('lateral-raise', { yaw: 40, swing: 28 }), 'sway')).toBe('fix');
    expect(status(run('lateral-raise', { yaw: 90 }), 'even')).toBe('good'); expect(status(run('lateral-raise', { yaw: 90, far: 0.35 }), 'even')).toBe('fix');
  });
  it('lateral raise: one arm at a time is not called uneven', () => { const r = good(run('lateral-raise', { yaw: 90, alternate: true, reps: 6 })); expect(r.reps).toBe(6); expect(r.checks.filter((c) => c.status === 'fix')).toEqual([]); });
  it('hip thrust faults', () => {
    expect(status(run('hip-thrust', { range: 0 }), 'height')).toBe('fix'); expect(status(run('hip-thrust', { hold: 0, down: 0.6, up: 0.7 }), 'hold')).toBe('fix');
    const near = good(run('hip-thrust', { far: 0.25 })).checks.find((c) => c.id === 'shins')!; expect(near).toMatchObject({ status: 'fix', display: 'Feet too close to you' });
  });
  it('row faults', () => {
    expect(status(run('db-row', { range: 0 }), 'rowTop')).toBe('fix'); expect(status(run('db-row', { short: 1 }), 'rowLow')).toBe('fix');
    expect(status(run('db-row', { swing: 36 }), 'sway')).toBe('fix'); expect(status(run('db-row', { stoop: 48 }), 'hinge')).toBe('fix');
    expect(good(run('db-row', { stoop: 48 }, ['hinge'])).checks.some((c) => c.id === 'hinge')).toBe(false);
  });
});

describe('side plank', () => {
  it('measures the hold and passes a good one', () => { for (const seed of [1, 2, 3]) { const r = good(run('side-plank', { seconds: 30, seed, fps: 5 })); expect(Math.abs(r.hold! - 32)).toBeLessThanOrEqual(1); expect(notGood(r)).toEqual([]); expect(r.view).not.toBe('side'); } });
  it('says when the hips dropped', () => { const c = good(run('side-plank', { seconds: 40, fps: 5, sag: 0.09, sagFrom: 25 })).checks.find((x) => x.id === 'sag')!; expect(c.status).toBe('fix'); expect(Math.abs(c.from! - 26)).toBeLessThanOrEqual(1); });
  it('hips too high, and a shoulder that is not over the elbow', () => { expect(status(run('side-plank', { sag: -0.2 }), 'pike')).toBe('fix'); expect(status(run('side-plank', { drift: 0.22 }), 'stack')).toBe('fix'); });
  it('is not confused with a normal plank, either way', () => { expect(analyzeClip(synth('plank'), 'side-plank').ok).toBe(false); expect(analyzeClip(synth('side-plank'), 'plank').ok).toBe(false); });
  it('works as one of two angles', () => { const r = good(run('side-plank')); expect(combine('side-plank', [r], 'x', '2027-01-01').hold).toBe(r.hold); });
});

it('no exercise is ever scored as another one', () => {
  const yaw = (f: FormId) => (FORM_LIST.find((d) => d.id === f)!.bestView === 'angled' ? 40 : 0); const wrong: string[] = [];
  const five = [...lifts, 'side-plank', 'wall-sit'] as FormId[];
  for (const a of FORM_LIST) for (const b of FORM_LIST) if (a.id !== b.id && (five.includes(a.id) || five.includes(b.id)) && analyzeClip(synth(a.id, { yaw: yaw(a.id) }), b.id).ok) wrong.push(`${a.id} scored as ${b.id}`);
  expect(wrong).toEqual([]);
});
