import * as Speech from 'expo-speech';
import { getState } from './store';

/** Speaks over her music instead of stopping it. A failure must never interrupt a set. */
export function say(text: string) {
  if (!getState().voice) return;
  try { void Speech.stop(); Speech.speak(text, { language: 'en-US', useApplicationAudioSession: false }); } catch (e) { console.warn('Could not speak', e); }
}
export const hush = () => { try { void Speech.stop(); } catch { /* nothing was playing */ } };
