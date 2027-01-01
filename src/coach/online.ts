import { FORMS } from '../engine/forms';
import { getLang } from '../i18n';
import { amount } from './feedback';
import { todaySession } from './planner';
import { STEP_INFO } from './pullups';
import { bests, showBest } from './records';
import { AVOIDS, EQUIPS, GOALS, Msg, State } from './state';

export type Ask = { code: string; message: string; basic: string; facts: string; lang: 'en' | 'zh'; history: { from: 'you' | 'coach'; text: string }[] };

/** Everything the online coach is told. Her name, pictures, videos and workout notes are left out on purpose. */
export function facts(s: State): string {
  const p = s.profile!; const n = todaySession(s); const best = bests(s.workouts);
  const seen = new Set<string>();
  const checks = s.analyses.filter((a) => !a.sample && !a.wrong).sort((a, b) => b.date.localeCompare(a.date)).filter((a) => !seen.has(a.form) && seen.add(a.form)).slice(0, 5);
  return [
    `Goal: ${GOALS[p.goal]}. Experience: ${['new', 'some', 'regular'][p.level - 1]}. ${p.days} days a week, ${p.minutes} minutes.`,
    `Equipment: ${p.equip.map((e) => EQUIPS[e]).join(', ') || 'none'}. Avoids: ${p.avoid.map((a) => AVOIDS[a]).join(', ') || 'nothing'}.`,
    `Main exercises: ${p.mains.map((m) => FORMS[m].name).join(', ') || 'not chosen'}. Coaching style: ${p.tone}.`,
    `Next workout: ${n.title}. ${n.items.map((i) => `${i.ex.name} ${i.sets}x${i.reps}${i.ex.timed ? 's' : ''}${i.weight ? ` ${i.weight}${p.units}` : ''}`).join('; ')}`,
    ...checks.map((a) => `Form check, ${FORMS[a.form].name}, ${a.date.slice(0, 10)}, ${amount(a)}: ${a.checks.map((c) => `${c.label} ${c.status === 'fix' ? 'NEEDS WORK' : c.status === 'near' ? 'close' : 'good'} (${c.display})`).join('; ')}`),
    ...(s.pullup ? [`Pull-up plan step: ${STEP_INFO[s.pullup.step].name}, goal ${STEP_INFO[s.pullup.step].goal}.`] : []),
    `Bests: ${Object.values(best).slice(0, 10).map((b) => `${b.id} ${showBest(b, p.units)}`).join('; ') || 'none yet'}`,
    ...(Object.keys(s.paused).length ? [`Paused because they hurt: ${Object.keys(s.paused).join(', ')}. Do not suggest these.`] : []),
  ].join('\n').slice(0, 5000);
}
/** Only messages already shared with the online coach are sent again as history. */
export const buildAsk = (message: string, basic: string, s: State): Ask => ({
  code: s.online.code.trim(), message, basic, facts: facts(s), lang: getLang(),
  history: s.chat.filter((m: Msg) => m.online).slice(-6).map(({ from, text }) => ({ from, text: text.slice(0, 1500) })),
});
/** Accepts a normal answer and rejects anything empty, oversized or giving calorie numbers. */
export function checkAnswer(data: unknown): string | null {
  const text = data && typeof data === 'object' && 'text' in data && typeof data.text === 'string' ? data.text.trim() : '';
  if (!text || text.length > 3000 || /\d[\d,]*\s*(k?cal\b|calories)|\d\s*(大卡|千卡|卡路里|卡(?!片))/i.test(text)) return null;
  return text;
}
export async function askOnline(url: string, ask: Ask, get: typeof fetch = fetch): Promise<{ ok: true; text: string } | { ok: false; why: string }> {
  const stop = new AbortController(); const timer = setTimeout(() => stop.abort(), 40000);
  try {
    const r = await get(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ask), signal: stop.signal });
    if (r.status === 401) return { ok: false, why: 'Your online coach code was not accepted. Check it in Profile.' };
    if (r.status === 429) return { ok: false, why: "You've reached today's limit for the online coach." };
    if (!r.ok) return { ok: false, why: "The online coach isn't available right now." };
    const text = checkAnswer(await r.json());
    return text ? { ok: true, text } : { ok: false, why: "The online coach's answer couldn't be used." };
  } catch {
    return { ok: false, why: "I couldn't reach the online coach." };
  } finally { clearTimeout(timer); }
}
