import { describe, expect, it } from 'vitest';
import { toRow } from '../modules/pose-analyzer/index.web';
import { analyzeClip } from '../src/engine/analyze';
import { ClipResult, FormId, RawClip } from '../src/engine/types';
import curl1 from './real/curl1.json';
import lunge from './real/lunge.json';
import plank from './real/plank.json';
import pullup from './real/pullup.json';
import squat2 from './real/squat2.json';
import squat3 from './real/squat3.json';

const CLIPS: Record<string, RawClip> = { curl1, lunge, plank, pullup, squat2, squat3 };

/** Real people, filmed by other projects. What should come out was read off the videos by eye. */
const run = (file: string, form: FormId): ClipResult => { const r = analyzeClip(CLIPS[file], form); if (!r.ok) throw new Error(r.title); return r; };
const check = (r: ClipResult, id: string) => r.checks.find((c) => c.id === id)!;

describe('real videos', () => {
  it('counts squats and lunges', () => { expect(run('squat2', 'squat').reps).toBe(5); expect(run('squat3', 'squat').reps).toBe(7); expect(run('lunge', 'lunge').reps).toBe(5); });
  it('judges a solid set of squats as good depth, from the side', () => { const r = run('squat2', 'squat'); expect(r.view).toBe('side'); expect(check(r, 'depth').status).toBe('good'); });
  it('plank: catches the sag at about 5 seconds and the high hips after it', () => {
    const r = run('plank', 'plank'); expect(r.hold).toBeGreaterThanOrEqual(14);
    expect(check(r, 'sag').status).toBe('fix'); expect(check(r, 'sag').from).toBeGreaterThanOrEqual(5); expect(check(r, 'sag').from).toBeLessThanOrEqual(6);
    expect(check(r, 'pike').status).toBe('fix'); expect(check(r, 'pike').from).toBeGreaterThanOrEqual(8);
  });
  it('plank: leaves the good first five seconds alone', () => { const raw: RawClip = plank; const r = analyzeClip({ ...raw, frames: raw.frames.filter((f) => f[0] < 5.1).concat(raw.frames.filter((f) => f[0] < 4.5).map((f) => [f[0] + 5.2, ...f.slice(1)])) }, 'plank'); expect(r.ok).toBe(true); if (r.ok) for (const c of r.checks) expect(c.status, c.id).toBe('good'); });
  it('curl: catches leaning back and drifting elbows, and says how far he leaned', () => { const r = run('curl1', 'curl'); expect(check(r, 'sway').status).toBe('fix'); expect(Number(check(r, 'sway').display.match(/\d+/)![0])).toBeGreaterThan(25); expect(check(r, 'elbow').status).toBe('fix'); });
  it('pull-ups: sees them from the front and notices he drops fast', () => { const r = run('pullup', 'pullup'); expect(r.reps).toBeGreaterThan(15); expect(check(r, 'release').status).toBe('fix'); });
});
describe('browser pose rows', () => {
  const marks = Array.from({ length: 33 }, (_, i) => ({ x: i / 100, y: 0.2, visibility: 0.9 }));
  it('puts joints in the app order, with y running up', () => { const r = toRow(1.5, marks); expect(r.length).toBe(46); expect(r[0]).toBe(1.5); expect(r[1]).toBeCloseTo(0); expect(r[2]).toBeCloseTo(0.8); expect(r[4]).toBeCloseTo(0.115); expect(r[7]).toBeCloseTo(0.11); });
  it('does not trust joints outside the picture, and copes with nobody in view', () => { expect(toRow(0, marks.map((m, i) => (i === 27 ? { ...m, y: 1.3 } : m)))[1 + 13 * 3 + 2]).toBe(0); expect(toRow(0, undefined).slice(1).every((v) => v === 0)).toBe(true); });
});
