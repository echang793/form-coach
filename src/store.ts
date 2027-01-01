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
export async function load(): Promise<string | null> {
  await initFiles();
  const text = await AsyncStorage.getItem(KEY);
  if (!text) return null;
  try {
    state = parseState(text);
    emit();
    return null;
  } catch {
    // Keep the unreadable copy instead of overwriting it.
    await AsyncStorage.setItem(`${KEY}.damaged`, text);
    return "Your saved data couldn't be read, so the app is starting fresh. A copy of the old data was kept.";
  }
}
export const useStore = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, getState, getState);
