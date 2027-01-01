import { ENGINE_VERSION } from './analyze';
import { Analysis, FormId, JOINTS, RawClip } from './types';

/**
 * A wrong form check, as text she can send on. It holds joint positions only: no video, picture, name, weight or food.
 * `analyzeClip(report.clips[0], report.form)` gives the same result again, so each report can become a test.
 */
export type Report = {
  kind: 'rep-and-bowl-report'; v: 1; engine: number; form: FormId; date: string;
  /** Check ids, or 'count', 'refused' or 'other'. */
  wrong: string[]; note: string;
  said: { title?: string; reps?: number; hold?: number; views?: string[]; checks?: { id: string; status: string; value: number; bad: number[] }[] };
  joints: readonly string[]; clips: RawClip[]; stills: { t: number; pose: unknown }[];
};
const r = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;
export const slim = (c: RawClip): RawClip => ({ aspect: r(c.aspect, 4), duration: r(c.duration, 2), frames: c.frames.map((f) => f.map((v, i) => r(v, i === 0 ? 3 : i % 3 === 0 ? 2 : 4))) });
export function makeReport(form: FormId, clips: RawClip[], wrong: string[], note: string, a?: Analysis, title?: string, now = new Date()): Report {
  return {
    kind: 'rep-and-bowl-report', v: 1, engine: ENGINE_VERSION, form, date: now.toISOString().slice(0, 10), wrong, note: note.trim().slice(0, 500),
    said: a ? { reps: a.reps, hold: a.hold, views: a.views, checks: a.checks.map((c) => ({ id: c.id, status: c.status, value: r(c.value, 3), bad: c.badReps })) } : { title },
    joints: JOINTS, clips: clips.map(slim), stills: clips.length || !a ? [] : a.stills.map((s) => ({ t: r(s.t, 2), pose: s.pose })),
  };
}
