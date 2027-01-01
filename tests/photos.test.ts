import { describe, expect, it } from 'vitest';
import { analyzeClip } from '../src/engine/analyze';
import { ClipOutcome, FormId, RawClip } from '../src/engine/types';
import data from './real/photos.json';

/**
 * Real people at the start and end of each exercise, measured with the app's own pose model.
 * Moving smoothly between the two checks the limits against real bodies. It does not replace a real video.
 */
const photos = data as Record<string, { aspect: number; row: number[] }>;
function clip(rest: string, work: string, still = false): RawClip {
  const [a, b] = [photos[rest], photos[work]]; const frames: number[][] = [];
  for (let t = 0; t < (still ? 12 : 20); t += 1 / 15) {
    const x = (t - 1) % 3.6; const wave = (v: number) => (1 - Math.cos(Math.PI * v)) / 2;
    const k = still ? 1 : t < 1 || t > 19 ? 0 : x < 1.2 ? wave(x / 1.2) : x < 1.8 ? 1 : x < 3.2 ? 1 - wave((x - 1.8) / 1.4) : 0;
    frames.push([t, ...a.row.map((v, i) => (i % 3 === 2 ? Math.min(v, b.row[i]) : v + (b.row[i] - v) * k + Math.sin(t * 50 + i) * 0.001))]);
  }
  return { aspect: a.aspect, duration: 20, frames };
}
const good = (r: ClipOutcome) => { if (!r.ok) throw new Error(r.title); return r; };
const fixes = (r: ClipOutcome) => good(r).checks.filter((c) => c.status !== 'good').map((c) => c.id);

describe('real people, from photos', () => {
  it('good form passes every check', () => {
    for (const [rest, work, f] of [
      ['Standing_Dumbbell_Press_0', 'Standing_Dumbbell_Press_1', 'db-press'], ['Standing_Palms-In_Dumbbell_Press_1', 'Standing_Palms-In_Dumbbell_Press_0', 'db-press'], ['Standing_Alternating_Dumbbell_Press_0', 'Standing_Alternating_Dumbbell_Press_1', 'db-press'],
      ['Side_Lateral_Raise_0', 'Side_Lateral_Raise_1', 'lateral-raise'], ['One-Arm_Side_Laterals_0', 'One-Arm_Side_Laterals_1', 'lateral-raise'], ['One-Arm_Dumbbell_Row_0', 'One-Arm_Dumbbell_Row_1', 'db-row'],
    ] as [string, string, FormId][]) { const r = analyzeClip(clip(rest, work), f); expect(good(r).reps, work).toBe(5); expect(fixes(r), work).toEqual([]); }
  });
  it('side plank: hips up passes, hip on the floor does not', () => {
    expect(fixes(analyzeClip(clip('Side_Bridge_1', 'Side_Bridge_1', true), 'side-plank'))).toEqual([]);
    expect(fixes(analyzeClip(clip('Side_Bridge_0', 'Side_Bridge_0', true), 'side-plank'))).toEqual(['sag']);
  });
  it('a push-up is not a row', () => expect(analyzeClip(clip('Push_Up_to_Side_Plank_0', 'Push_Up_to_Side_Plank_1'), 'db-row').ok).toBe(false));
  it('known gap: big barbell plates hide the hips, so a good hip thrust looks low', () => expect(fixes(analyzeClip(clip('Barbell_Hip_Thrust_0', 'Barbell_Hip_Thrust_1'), 'hip-thrust'))).toEqual(['height']));
});
