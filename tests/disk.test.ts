import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
// @ts-expect-error The app itself has no Node types.
import { readFileSync, readdirSync } from 'fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY, parseState, State } from '../src/coach/state';

/** How the browser version keeps her data: everything in IndexedDB, and a second copy in localStorage (about 5 MB) while it is small. */
vi.mock('../src/files', () => ({ initFiles: async () => {} }));
const KEY = 'form-coach.state'; const LIMIT = 5_000_000;
const ls = new Map<string, string>(); let lsFull = false;
const size = () => [...ls].reduce((n, [k, v]) => n + k.length + v.length, 0);
vi.stubGlobal('localStorage', { getItem: (k: string) => ls.get(k) ?? null, removeItem: (k: string) => { ls.delete(k); }, setItem: (k: string, v: string) => { if (lsFull || size() - (ls.get(k)?.length ?? 0) + v.length > LIMIT) throw new Error('QuotaExceededError'); ls.set(k, v); } });
const works = () => vi.stubGlobal('indexedDB', idb); let idb: IDBFactory;
const broken = () => vi.stubGlobal('indexedDB', { open: () => { throw new Error('no storage'); } });
const fresh = async () => { vi.resetModules(); vi.doMock('../src/disk', () => vi.importActual('../src/disk.web')); return import('../src/store'); };
const open = async () => { const st = await fresh(); const m = await st.load(); await st.saved(); return Object.assign(st, { m }); };
const inBig = (k: string) => new Promise<any>((ok, no) => { const r = idb.open('good-habits-data', 1); r.onupgradeneeded = () => r.result.createObjectStore('data'); r.onerror = no; r.onsuccess = () => { const q = r.result.transaction('data').objectStore('data').get(k); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; });
const files = readdirSync('tests/saved').filter((f: string) => f.endsWith('.json')) as string[];
const text = readFileSync(`tests/saved/${[...files].sort().at(-1)}`, 'utf8') as string; const s = parseState(text);
/** The same person after years of logging: `mb` million characters. */
const years = (mb: number): State => { const meals = [...s.meals]; const one = JSON.stringify(s.meals).length; for (let i = 0; i * one < mb * 1_000_000; i++) meals.push(...s.meals.map((m) => ({ ...m, id: `${m.id}-${i}` }))); return { ...s, meals }; };
const rename = (name: string) => (x: State): State => ({ ...x, profile: { ...x.profile!, name } });
beforeEach(() => { ls.clear(); lsFull = false; idb = new IDBFactory(); works(); });

it.each(files)('data from %s moves over with nothing changed', async (f) => {
  const old = readFileSync(`tests/saved/${f}`, 'utf8') as string; ls.set(KEY, old); ls.set(`${KEY}.copy`, JSON.stringify({ day: '2026-12-01', text: old }));
  const a = await open(); expect(a.m).toBeNull(); expect(a.getState()).toEqual(parseState(old)); expect((await inBig('state')).text).toBe(old); expect((await inBig('copy')).text).toBe(old); expect(ls.get(KEY)).toBe(old); expect(ls.has(`${KEY}.copy`)).toBe(false);
  expect((await open()).getState()).toEqual(parseState(old));
});
it('a new user starts empty', async () => { expect((await open()).getState()).toEqual(EMPTY); });
it('a nearly full localStorage moves over and then has room', async () => {
  const big = years(2.4); const t = JSON.stringify(big); ls.set(KEY, t); ls.set(`${KEY}.copy`, JSON.stringify({ day: '2026-12-01', text: JSON.stringify(years(2)) }));
  const a = await open(); expect(a.getState()).toEqual(big); expect(ls.has(`${KEY}.copy`)).toBe(false); expect(ls.get(KEY)).toBe(t);
  a.update(rename('Later')); await a.saved(); const b = await open(); expect(b.getState().profile!.name).toBe('Later'); expect(b.getState().meals).toEqual(big.meals);
});
it('data far over the old limit still saves', async () => {
  ls.set(KEY, text); const a = await open(); const err = vi.fn(); a.setErrorHandler(err); const big = years(12); a.update(() => big); await a.saved(); expect(err).not.toHaveBeenCalled(); expect((await open()).getState()).toEqual(big);
  // And back again, after she deletes most of it.
  const c = await open(); c.update(() => s); await c.saved(); expect(ls.has(`${KEY}.big`)).toBe(false); expect(JSON.parse(ls.get(KEY)!)).toEqual(s); expect((await open()).getState()).toEqual(s);
});
it('a change is in the instant copy before the large storage has finished', async () => { ls.set(KEY, text); const a = await open(); a.update(rename('Quick')); await Promise.resolve(); await Promise.resolve(); expect(JSON.parse(ls.get(KEY)!).profile.name).toBe('Quick'); await a.saved(); });
describe('when one place fails', () => {
  it('without IndexedDB it still opens and saves, and catches up later', async () => {
    ls.set(KEY, text); broken(); const a = await open(); expect(a.getState()).toEqual(s); const err = vi.fn(); a.setErrorHandler(err); a.update(rename('Kept')); await a.saved(); expect(err).not.toHaveBeenCalled();
    works(); expect((await open()).getState().profile!.name).toBe('Kept'); expect(JSON.parse((await inBig('state')).text).profile.name).toBe('Kept');
  });
  it('without localStorage it still opens and saves', async () => {
    ls.set(KEY, text); await open(); lsFull = true; const a = await open(); a.update(rename('Kept')); await a.saved(); expect((await open()).getState().profile!.name).toBe('Kept');
  });
  it('when nothing can be saved she is told, and the last save stays', async () => {
    ls.set(KEY, text); const a = await open(); const err = vi.fn(); a.setErrorHandler(err); broken(); lsFull = true; const b = await fresh(); await b.load(); b.setErrorHandler(err); b.update(rename('Lost')); await b.saved(); expect(err).toHaveBeenCalledOnce();
    works(); lsFull = false; expect((await open()).getState()).toEqual(s);
  });
  it('large data that can’t be reached never looks like a new user', async () => {
    const a = await open(); const big = years(4.2); a.update(() => big); await a.saved(); broken(); await expect((await fresh()).load()).rejects.toThrow(); works(); expect((await open()).getState()).toEqual(big);
  });
  it('a storage that never answers does not hang', async () => {
    vi.useFakeTimers(); try { vi.stubGlobal('indexedDB', { open: () => ({}) }); ls.set(KEY, text); const st = await fresh(); const p = st.load(); await vi.advanceTimersByTimeAsync(10_100); expect(await p).toBeNull(); expect(st.getState()).toEqual(s); } finally { vi.useRealTimers(); }
  });
});
it('the newest wins when an older version of the app wrote after the move', async () => {
  ls.set(KEY, text); await open(); ls.set(KEY, JSON.stringify(rename('Older app')(s))); expect((await open()).getState().profile!.name).toBe('Older app'); expect(JSON.parse((await inBig('state')).text).profile.name).toBe('Older app');
});
it('a move that stopped halfway still opens the newest', async () => {
  ls.set(KEY, text); const a = await open(); const before = [ls.get(KEY)!, ls.get(`${KEY}.at`)!]; const big = { ...years(4.2), profile: { ...s.profile!, name: 'Newest' } }; a.update(() => big); await a.saved();
  ls.set(KEY, before[0]); ls.set(`${KEY}.at`, before[1]); ls.delete(`${KEY}.big`); expect((await open()).getState().profile!.name).toBe('Newest'); expect(ls.has(KEY)).toBe(false); expect(ls.has(`${KEY}.big`)).toBe(true);
});
it('a damaged copy in one place is replaced from the other, and kept aside', async () => {
  ls.set(KEY, text); await open(); ls.set(KEY, text.slice(0, 500)); const a = await open(); expect(a.m).toMatch(/recovered|copy/); expect(a.getState()).toEqual(s); expect(await inBig('damaged')).toBe(text.slice(0, 500)); expect((await open()).m).toBeNull();
});
it('damaged everywhere with no copy overwrites nothing', async () => { ls.set(KEY, '{"v":1,"broken'); await expect((await fresh()).load()).rejects.toThrow(); expect(ls.get(KEY)).toBe('{"v":1,"broken'); });
it('deleting everything leaves nothing behind in either place', async () => {
  ls.set(KEY, text); const a = await open(); a.update(() => ({ ...EMPTY }) as State); a.forgetCopies(); await a.saved(); expect(await inBig('copy')).toBeUndefined(); expect(await inBig('damaged')).toBeUndefined(); expect(JSON.parse((await inBig('state')).text).profile).toBeNull(); expect(JSON.parse(ls.get(KEY)!).profile).toBeNull(); expect((await open()).getState().profile).toBeNull();
});
