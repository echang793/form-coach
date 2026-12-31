import { FORMS } from '../engine/forms';
import { Analysis, CheckResult, FormId } from '../engine/types';
import { Tone } from './state';

const def = (a: Analysis, c: CheckResult) => FORMS[a.form].checks.find((d) => d.id === c.id)!;

const unit = (f: FormId) => (f === 'complex' ? 'rounds' : 'reps');
/** "5 reps", "3 rounds" or "42 seconds". */
export const amount = (a: Pick<Analysis, 'form' | 'reps' | 'hold'>) => (a.hold !== undefined ? `${a.hold} seconds` : `${a.reps} ${unit(a.form)}`);

export type Feedback = { headline: string; good: string | null; fixes: { check: CheckResult; title: string; cue: string; why: string | null }[]; close: CheckResult[] };

/** At most two corrections. More than that is hard to act on in one set. */
export function feedback(a: Analysis, tone: Tone): Feedback {
  const bad = a.checks.filter((c) => c.status === 'fix');
  const fixes = bad.slice(0, 2).map((check) => {
    const d = def(a, check);
    const share = check.from !== undefined ? `from ${check.from < 2 ? 'the start' : `about ${check.from} seconds in`}` : a.form === 'complex' && d.part === 'pushup' ? `${check.badReps.length} push-up${check.badReps.length === 1 ? '' : 's'}` : `${check.badReps.length} of ${a.reps} ${unit(a.form)}`;
    return { check, title: check.from !== undefined ? `${check.label} ${share}` : `${check.label}: ${share}`, cue: tone === 'gentle' ? `Next set, try this: ${d.cue}` : d.cue, why: tone === 'direct' ? null : d.why };
  });
  const best = a.checks.find((c) => c.status === 'good');
  const headline = !fixes.length
    ? `No corrections in ${amount(a)}`
    : fixes.length === 1 ? 'One thing to work on' : 'Two things to work on';
  return { headline, good: best ? def(a, best).good : null, fixes, close: a.checks.filter((c) => c.status === 'near') };
}
export const cueFor = (a: Analysis, c: CheckResult) => def(a, c).cue;
