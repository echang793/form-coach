import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { EMPTY, parseState, State } from './coach/state';
import { initFiles } from './files';

const KEY = 'form-coach.state';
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
  queue = queue.then(() => AsyncStorage.setItem(KEY, text)).catch(() => onError("Your last change couldn't be saved. Check that your phone has free storage."));
}
/** A second copy on the phone, refreshed once a day from data that opened properly. */
const COPY = `${KEY}.copy`; const BROKEN = `${KEY}.damaged`;
type Copy = { day: string; text: string };
const readCopy = async (): Promise<Copy | null> => { try { const c = JSON.parse((await AsyncStorage.getItem(COPY)) ?? 'null'); return c && typeof c.text === 'string' && typeof c.day === 'string' ? c : null; } catch { return null; } };
/**
 * Opens her saved data. If it can't be read, the daily copy is used instead. If that fails too, this throws and nothing is overwritten,
 * so a later version of the app can still open it.
 */
export async function load(): Promise<string | null> {
  await initFiles();
  const text = await AsyncStorage.getItem(KEY);
  if (!text) return null;
  const today = new Date().toISOString().slice(0, 10);
  try {
    state = parseState(text);
  } catch (e) {
    await AsyncStorage.setItem(BROKEN, text);
    const copy = await readCopy(); if (!copy) throw e;
    state = parseState(copy.text); await AsyncStorage.setItem(KEY, copy.text);
    emit();
    return "Your latest data couldn't be read, so I opened the copy from the last day you used the app. The newest entries may be missing.";
  }
  emit();
  // A full phone must never stop the app from opening, so a copy that fails is only logged.
  try { if (state.profile && (await readCopy())?.day !== today) await AsyncStorage.setItem(COPY, JSON.stringify({ day: today, text })); } catch (e) { console.warn('The daily copy was not saved', e); }
  return null;
}
/** When she deletes something on purpose, the spare copies go too. */
export const forgetCopies = () => { queue = queue.then(() => AsyncStorage.multiRemove([COPY, BROKEN])).catch((e) => console.warn('The spare copies were not removed', e)); };
export const useStore = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, getState, getState);
