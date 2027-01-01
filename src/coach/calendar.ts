import { Profile, State } from './state';

/** Days count from Monday as 0, as everywhere else in the app. */
const CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
export type Times = NonNullable<State['reminders']>;
/** Training days spread across the week, as a starting point. */
export const spreadDays = (n: number) => ({ 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] }[Math.min(7, Math.max(1, Math.round(n)))]!);
const two = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T${two(d.getHours())}${two(d.getMinutes())}00`;
/** The next chosen day and time that hasn't passed. A repeating event has to start on one of its own days. */
export function firstTime(t: Times, now = new Date()): Date {
  for (let i = 0; i < 8; i++) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, t.hour, t.minute); if (t.days.includes((d.getDay() + 6) % 7) && d > now) return d; }
  return now;
}
/** Opens Google Calendar with a repeating event filled in. Nothing is sent until she opens it, and she saves it there herself. */
export function googleLink(t: Times, p: Pick<Profile, 'minutes'>, title: string, details: string, zone: string, now = new Date()): string {
  const from = firstTime(t, now); const to = new Date(from.getTime() + p.minutes * 60000);
  const q = { action: 'TEMPLATE', text: title, details, dates: `${stamp(from)}/${stamp(to)}`, ctz: zone, recur: `RRULE:FREQ=WEEKLY;BYDAY=${t.days.map((d) => CODES[d]).join(',')}` };
  return `https://calendar.google.com/calendar/render?${Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}
/** `public/calendar.html` makes the Apple event, because iPhones only accept calendar files from Safari itself. */
export const applePage = (t: Times, p: Pick<Profile, 'minutes'>, lang: 'en' | 'zh') => `calendar.html?days=${t.days.join('')}&at=${t.hour * 60 + t.minute}&for=${p.minutes}&lang=${lang}`;
