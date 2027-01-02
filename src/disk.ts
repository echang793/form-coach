import AsyncStorage from '@react-native-async-storage/async-storage';

/** Where her data is kept. This is the installed iPhone app. `disk.web.ts` is the browser. */
const KEY = 'form-coach.state'; const COPY = `${KEY}.copy`; const BROKEN = `${KEY}.damaged`;
export type Spare = { day: string; text: string };
export const isSpare = (c: unknown): c is Spare => !!c && typeof (c as Spare).text === 'string' && typeof (c as Spare).day === 'string';
/** Every copy of the newest data, newest first. `synced` is false when they should all be written again. Throws when there is data that can't be reached. */
export async function readAll(): Promise<{ texts: string[]; synced: boolean }> { const t = await AsyncStorage.getItem(KEY); return { texts: t ? [t] : [], synced: true }; }
export const write = (text: string): Promise<void> => AsyncStorage.setItem(KEY, text);
export async function readSpare(): Promise<Spare | null> { try { const c: unknown = JSON.parse((await AsyncStorage.getItem(COPY)) ?? 'null'); return isSpare(c) ? c : null; } catch { return null; } }
export const writeSpare = (c: Spare): Promise<void> => AsyncStorage.setItem(COPY, JSON.stringify(c));
export const keepDamaged = (text: string): Promise<void> => AsyncStorage.setItem(BROKEN, text);
export const forget = (): Promise<void> => AsyncStorage.multiRemove([COPY, BROKEN]);
