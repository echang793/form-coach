import type { Spare } from './disk';
import { table } from './idb';

/**
 * Where her data is kept in the browser. IndexedDB has plenty of room, so it always has everything. localStorage holds only about 5 MB,
 * but it is written at once and fails in different ways, so it keeps a second copy for as long as the data is small.
 * Versions before January 2027 used localStorage alone, and their data is carried over the first time the app opens.
 */
const KEY = 'form-coach.state'; const COPY = `${KEY}.copy`; const BROKEN = `${KEY}.damaged`;
/** When the localStorage copy was written, and a mark of its text, to notice when an older version of the app wrote it. */
const AT = `${KEY}.at`;
/** Set while the data is only in IndexedDB. Without it, storage that fails to open would look like a new user. */
const BIG = `${KEY}.big`;
/** About four years of logging every meal. Up to here a change survives even if she closes the app the moment after making it, because localStorage writes at once. */
const SMALL = 4_000_000;
const run = table('good-habits-data', 'data');
type Entry = { text: string; at: number };
let last = 0; let down = false;
const isSpare = (c: unknown): c is Spare => !!c && typeof (c as Spare).text === 'string' && typeof (c as Spare).day === 'string';
const mark = (t: string) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return `${t.length}.${h}`; };
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const remove = (...k: string[]) => { for (const x of k) try { localStorage.removeItem(x); } catch { /* Nothing to remove when it can't be used. */ } };
function readLocal(): Entry | null {
  const text = get(KEY); if (!text) return null; let at = Infinity;
  try { const a = JSON.parse(get(AT) ?? 'null') as { at: number; mark: string } | null; if (a && typeof a.at === 'number' && a.mark === mark(text)) at = a.at; } catch { /* Treated as written by an older version, so as the newest. */ }
  return { text, at };
}
export async function readAll(): Promise<{ texts: string[]; synced: boolean }> {
  const local = readLocal(); let big: Entry | null = null; down = false;
  try { const e = await run<Entry | undefined>('readonly', (s) => s.get('state')); if (e && typeof e.text === 'string' && typeof e.at === 'number') big = e; } catch (e) { down = true; console.warn('The large storage did not open', e); }
  if (!local && !big && get(BIG)) throw new Error("The phone's storage didn't open.");
  const all = [local, big].filter((x): x is Entry => !!x).sort((a, b) => b.at - a.at); last = Math.max(0, ...all.map((x) => x.at).filter(Number.isFinite));
  return { texts: [...new Set(all.map((x) => x.text))], synced: !down && !!big && (local ? local.at === big.at && local.text === big.text : !!get(BIG)) };
}
/** Done when at least one place has it. Anything less is an error she is told about. */
export async function write(text: string): Promise<void> {
  const at = Math.max(Date.now(), last + 1); last = at; let small = false;
  if (text.length <= SMALL) try { localStorage.setItem(KEY, text); localStorage.setItem(AT, JSON.stringify({ at, mark: mark(text) })); localStorage.removeItem(BIG); small = true; } catch { /* It may be full. IndexedDB comes next. */ }
  try { await run('readwrite', (s) => s.put({ text, at } satisfies Entry, 'state')); } catch (e) { if (small) { console.warn('Saved in one place only', e); return; } throw e; }
  // Only once the large storage has it: an old copy left behind could be mistaken for the real thing.
  if (!small) { remove(KEY, AT); try { localStorage.setItem(BIG, '1'); } catch { /* Only a safety sign. */ } }
}
export async function readSpare(): Promise<Spare | null> {
  if (!down) try { const c = await run<unknown>('readonly', (s) => s.get('copy')); if (isSpare(c)) return c; } catch { /* The older place is next. */ }
  try { const c: unknown = JSON.parse(get(COPY) ?? 'null'); return isSpare(c) ? c : null; } catch { return null; }
}
export async function writeSpare(c: Spare): Promise<void> { await run('readwrite', (s) => s.put(c, 'copy')); remove(COPY); }
export async function keepDamaged(text: string): Promise<void> { await run('readwrite', (s) => s.put(text, 'damaged')); }
export async function forget(): Promise<void> { remove(COPY, BROKEN); await run('readwrite', (s) => { s.delete('copy'); s.delete('damaged'); }); }
/** For the phone check: tries both places with a scrap of text, never with her data. */
export async function roomFor(): Promise<{ large: boolean; small: boolean; kept: string; used: string }> {
  let large = false; let small = false; let kept = 'unknown'; let used = 'unknown';
  try { await run('readwrite', (s) => s.put('ok', 'test')); large = (await run<unknown>('readonly', (s) => s.get('test'))) === 'ok'; await run('readwrite', (s) => s.delete('test')); } catch (e) { console.warn('The large storage failed its check', e); }
  try { localStorage.setItem(`${KEY}.test`, 'ok'); small = localStorage.getItem(`${KEY}.test`) === 'ok'; } catch { /* Counted as no. */ } remove(`${KEY}.test`);
  try { kept = (await navigator.storage.persisted()) ? 'yes' : 'no'; } catch { /* Not offered here. */ } try { const u = (await navigator.storage.estimate()).usage; if (u !== undefined) used = `${(u / 1e6).toFixed(1)} MB`; } catch { /* Not offered here. */ }
  return { large, small, kept, used };
}
