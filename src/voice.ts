import * as Speech from 'expo-speech';
import { getLang, tr } from './i18n';
import { getState } from './store';

/** Speaks over her music instead of stopping it. A failure must never interrupt a set. */
export function say(text: string) {
  if (!getState().voice) return;
  try { void Speech.stop(); Speech.speak(tr(text), { language: getLang() === 'zh' ? 'zh-CN' : 'en-US', useApplicationAudioSession: false }); } catch (e) { console.warn('Could not speak', e); }
}
export const hush = () => { try { void Speech.stop(); } catch { /* nothing was playing */ } };
