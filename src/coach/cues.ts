/** What to say as a hold passes certain moments. If several passed while the phone was busy, only the latest is spoken. */
export function holdCue(before: number, now: number, target: number, moving = false): string | null {
  const marks: [number, string][] = [[0, moving ? 'Go' : 'Hold'], ...(target >= 30 ? [[Math.round(target / 2), 'Halfway'] as [number, string]] : []), ...(target >= 25 ? [[target - 10, 'Ten seconds left'] as [number, string]] : []), [target, 'Target reached']];
  const passed = marks.filter(([t]) => before < t && now >= t);
  return passed.length ? passed[passed.length - 1][1] : null;
}
/** `left` counts down to zero. */
export function restCue(before: number, left: number, next: string): string | null {
  if (before > 0 && left <= 0) return `Rest is over. ${next}`;
  if (before > 10 && left <= 10) return 'Ten seconds';
  return null;
}
