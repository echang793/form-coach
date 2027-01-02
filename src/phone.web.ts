import { lastRun, speed } from '../modules/pose-analyzer/index.web';
import { installed } from './device';
import { roomFor } from './disk.web';
import { getLang } from './i18n';
import type { Finding } from './phone';
export type { Finding } from './phone';

/** Each check uses the real thing she depends on. `say` is for her, `detail` is for whoever looks after the app. Nothing personal goes in either. */
export const canTest = !!document.querySelector('meta[name="form-coach-pose"]');
const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 160);
const errors: string[] = []; const keep = (m: string) => { if (errors.length < 5 && !errors.includes(m)) errors.push(m); };
window.addEventListener('error', (e) => keep(message(e.error ?? e.message))); window.addEventListener('unhandledrejection', (e) => keep(message(e.reason)));

let heard: 'no answer' | 'started' | string = 'no answer';
/** The phone only allows the first speech straight after a tap, so this runs in the tap itself. */
export function startVoice(text: string) {
  heard = 'no answer';
  try { const u = new SpeechSynthesisUtterance(text); u.lang = getLang() === 'zh' ? 'zh-CN' : 'en-US'; u.onstart = () => { heard = 'started'; }; u.onerror = (e) => { heard = e.error; }; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { heard = message(e); }
}
async function saving(): Promise<Finding> {
  const r = await roomFor(); const both = r.large && r.small;
  return { id: 'saving', label: 'Saving your data', ok: r.large || r.small ? (both ? true : null) : false, say: both ? 'Works.' : r.large || r.small ? 'Works, but only one of two copies can be saved.' : "Your data can't be saved here. Private browsing can cause this.", detail: `large ${r.large ? 'ok' : 'FAILED'}, small ${r.small ? 'ok' : 'FAILED'}, kept when space is low: ${r.kept}, used ${r.used}` };
}
async function video(): Promise<Finding> {
  const base = { id: 'video', label: 'Video checker' };
  try {
    const r = await speed(); const slow = r.ms > 250;
    return { ...base, ok: slow ? null : true, say: slow ? 'Works, but it will be slow. Keep videos under 15 seconds.' : 'Works.', detail: `${r.chip}, ${Math.round(r.ms)} ms a frame, ${(r.load / 1000).toFixed(1)} s to load${r.gpu ? `, graphics chip: ${r.gpu}` : ''}` };
  } catch (e) { return { ...base, ok: false, say: "It didn't start. Check your connection and try again.", detail: message(e) }; }
}
async function voice(): Promise<Finding> {
  for (let i = 0; i < 15 && heard === 'no answer'; i++) await new Promise((r) => setTimeout(r, 200));
  const ok = heard === 'started'; let n = 0; try { n = speechSynthesis.getVoices().length; } catch { /* Counted as none. */ }
  return { id: 'voice', label: 'Spoken cues', ok: ok ? true : null, say: ok ? 'You should have heard a voice. If not, turn up the volume and check silent mode.' : "The voice didn't start. Workouts still work without it.", detail: `${heard}, ${n} voices` };
}
async function offline(): Promise<Finding> {
  const names = await build(); const ok = !!navigator.serviceWorker?.controller && names.length > 0;
  return { id: 'offline', label: 'Use without internet', ok: ok || null, say: ok ? 'Works.' : 'Not ready yet. Close the app, open it again and repeat this check.', detail: ok ? 'ready' : `controller ${!!navigator.serviceWorker?.controller}, saved ${names.length}` };
}
async function home(): Promise<Finding> {
  const ok = installed(); return { id: 'home', label: 'Opened from your Home Screen', ok: ok || null, say: ok ? 'Yes.' : 'No, this is a browser tab. Add the app to your Home Screen to keep your data safer.', detail: ok ? 'yes' : 'no' };
}
async function sharing(): Promise<Finding> {
  let ok = false; try { ok = !!navigator.canShare?.({ files: [new File(['{}'], 'good-habits-backup.json', { type: 'application/json' })] }); } catch { /* Counted as no. */ }
  return { id: 'sharing', label: 'Saving backups', ok: true, say: ok ? 'Your phone will ask where to save them.' : 'They go to your Downloads folder.', detail: ok ? 'share menu' : 'download' };
}
export async function runChecks(found: (f: Finding) => void) { for (const check of [saving, voice, video, offline, home, sharing]) found(await check()); }

const build = async () => { try { return (await caches.keys()).filter((k) => k.includes('-app-')).map((k) => k.split('-app-')[1]); } catch { return []; } };
/** Facts about the phone and the app, and nothing about her. */
export async function about(): Promise<string[]> {
  const r = lastRun();
  return [`Version: ${(await build()).join(', ') || 'not saved yet'}`, `Phone: ${navigator.userAgent.slice(0, 200)}`, `Screen: ${window.innerWidth} x ${window.innerHeight} of ${screen.width} x ${screen.height}`, `App language: ${getLang()}`, `Last video check: ${r ?? 'none since the app was opened'}`, `Errors: ${errors.join(' | ') || 'none'}`];
}
/** Opens the phone's share menu with the words in it, or copies them when there is none. */
export async function sendWords(text: string): Promise<'sent' | 'copied' | 'closed'> {
  if (navigator.share) { try { await navigator.share({ text }); return 'sent'; } catch (e) { if (e instanceof DOMException && e.name === 'AbortError') return 'closed'; if (!(e instanceof DOMException && e.name === 'NotAllowedError')) console.warn('Sharing failed', e); } }
  await navigator.clipboard.writeText(text); return 'copied';
}
