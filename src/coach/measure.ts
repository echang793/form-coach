import { dayKey, daysBetween } from './body';
import { Profile, State } from './state';

/** Centimeters inside, whatever she sees. Either one may be left out. */
export type Measure = { date: string; waist: number | null; hips: number | null };
export const EVERY = 14;
export const toLength = (cm: number, units: Profile['units']) => Math.round((units === 'lb' ? cm / 2.54 : cm) * 10) / 10;
export const fromLength = (v: number, units: Profile['units']) => (units === 'lb' ? v * 2.54 : v);
export const lengthText = (cm: number, units: Profile['units']) => `${toLength(cm, units)} ${units === 'lb' ? 'in' : 'cm'}`;
export const fits = (cm: number | null) => cm === null || (cm >= 40 && cm <= 220);
const sorted = (s: Pick<State, 'measures'>) => [...s.measures].sort((a, b) => a.date.localeCompare(b.date));
/** Two weeks since the last one. Sooner than that, a tape mostly shows noise. */
export function due(s: Pick<State, 'measures'>, now = new Date()): boolean { const l = sorted(s); const last = l[l.length - 1]; return !last || daysBetween(last.date, dayKey(now)) >= EVERY; }
export type Change = { part: 'waist' | 'hips'; from: string; cm: number };
/** First reading against the newest. Null until two are at least two weeks apart. */
export function change(s: Pick<State, 'measures'>, part: 'waist' | 'hips'): Change | null {
  const l = sorted(s).filter((m) => m[part] !== null); const a = l[0]; const b = l[l.length - 1];
  return a && b && daysBetween(a.date, b.date) >= EVERY ? { part, from: a.date, cm: b[part]! - a[part]! } : null;
}
/** A tape is easily off by this much. */
export const SAME = 1.3;
/** True when her weight held still while her waist got clearly smaller: the case a scale hides. */
export function hiddenProgress(s: Pick<State, 'measures' | 'weights'>): boolean {
  const l = sorted(s).filter((m) => m.waist !== null); const b = l[l.length - 1]; const a = [...l].reverse().find((m) => daysBetween(m.date, b.date) >= EVERY); if (!a || a.waist! - b.waist! < SAME) return false;
  const near = (k: string) => { const w = s.weights.filter((x) => Math.abs(daysBetween(x.date, k)) <= 4); return w.length ? w.reduce((n, x) => n + x.kg, 0) / w.length : null; };
  const [x, y] = [near(a.date), near(b.date)]; return x !== null && y !== null && Math.abs(x - y) < 0.5;
}
