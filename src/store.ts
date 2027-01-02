import { useSyncExternalStore } from 'react';
import { EMPTY, parseState, State } from './coach/state';
import * as disk from './disk';
import { initFiles } from './files';

let state: State = EMPTY;
let queue: Promise<void> = Promise.resolve();
let onError: (m: string) => void = () => {};
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const getState = () => state;
export const setErrorHandler = (f: (m: string) => void) => { onError = f; };
export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function update(f: (s: State) => State) {
  state = f(state);
  emit();
  const text = JSON.stringify(state);
  queue = queue.then(() => disk.write(text)).catch(() => onError("Your last change couldn't be saved. Check that your phone has free storage."));
}
/**
 * Opens her saved data. If the newest can't be read, the next copy is used, and last the daily one. If nothing opens, this throws and
 * nothing is overwritten, so a later version of the app can still open it.
 */
export async function load(): Promise<string | null> {
  const [{ texts, synced }] = await Promise.all([disk.readAll(), initFiles()]);
  if (!texts.length) return null;
  const today = new Date().toISOString().slice(0, 10); const spare = await disk.readSpare(); let problem: unknown = null;
  for (const text of spare ? [...texts, spare.text] : texts) {
    let good: State; try { good = parseState(text); } catch (e) { problem ??= e; continue; }
    state = good; emit();
    // Storage trouble must never stop the app from opening or make her wait, so these run behind it and are only logged.
    const later = (f: () => Promise<void>) => { queue = queue.then(f).catch((e) => console.warn('Saving while opening failed', e)); };
    if (problem) later(() => disk.keepDamaged(texts[0]));
    if (problem || !synced) later(() => disk.write(text));
    if (problem) return "Your latest data couldn't be read, so I opened the copy from the last day you used the app. The newest entries may be missing.";
    if (state.profile && spare?.day !== today) later(() => disk.writeSpare({ day: today, text }));
    return null;
  }
  throw problem;
}
/** Finishes when everything so far is on disk. */
export const saved = () => queue;
/** When she deletes something on purpose, the spare copies go too. */
export const forgetCopies = () => { queue = queue.then(() => disk.forget()).catch((e) => console.warn('The spare copies were not removed', e)); };
export const useStore = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, getState, getState);
