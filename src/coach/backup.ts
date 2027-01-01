import { EMPTY, parseState, State } from './state';

/** Her data lives on one phone, so a copy somewhere else matters. This decides when to ask, and what goes in the file. */
export type Pictures = Record<string, string>;
const DAY = 86400000;
const stamp = (d: string) => Date.parse(d.length === 10 ? `${d}T12:00:00` : d);
/** A week after the last backup, or after the first thing worth keeping. "Later" waits two days. */
export function backupDue(s: State, now = Date.now()): boolean {
  const days = [...s.workouts, ...s.analyses, ...s.meals, ...s.weights].map((x) => stamp(x.date)).filter((t) => !Number.isNaN(t)); if (!days.length) return false;
  const from = s.lastBackup ? Date.parse(s.lastBackup) : Math.min(...days); const later = s.backupLater ? Date.parse(s.backupLater) : 0;
  // Nothing new since the last backup means nothing to lose.
  return now - from >= 7 * DAY && now - later >= 2 * DAY && (!s.lastBackup || Math.max(...days) > from);
}
/** The online coach code is left out, because backup files get shared and stored in other places. */
export const backupText = (s: State, pictures: Pictures) => JSON.stringify({ ...s, online: EMPTY.online, pictures });
export function readBackup(text: string): { state: State; pictures: Pictures } {
  const state = parseState(text); const raw = (JSON.parse(text) as { pictures?: unknown }).pictures; const pictures: Pictures = {};
  if (raw && typeof raw === 'object') for (const [name, data] of Object.entries(raw)) if (/^[\w.-]+$/.test(name) && typeof data === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data)) pictures[name] = data;
  return { state, pictures };
}
