import PoseAnalyzer from '../modules/pose-analyzer';
import { analyzeClip } from './engine/analyze';
import { FORMS } from './engine/forms';
import { ClipOutcome, ClipResult, FormId } from './engine/types';
import { removeFile } from './files';
import { newId } from './store';
import { pickVideo } from './video';

export const maxSeconds = (f: FormId) => FORMS[f].seconds ?? 60;
export const canAnalyze = PoseAnalyzer !== null;

export const getVideo = (from: 'camera' | 'library', form: FormId) => pickVideo(from, maxSeconds(form));

/** Measures one video, keeps up to two pictures, and deletes the app's copy of the video. */
export async function analyzeVideo(uri: string, form: FormId, avoid: string[], clip: number, onProgress: (p: number) => void): Promise<ClipOutcome> {
  if (!PoseAnalyzer) throw new Error('Video analysis needs the installed iPhone app. It does not work in Expo Go or this preview.');
  const sub = PoseAnalyzer.addListener('onProgress', (e) => onProgress(e.progress));
  try {
    const raw = await PoseAnalyzer.analyze(uri, FORMS[form].mode === 'hold' ? 5 : 15, maxSeconds(form)); // holds barely move, so fewer frames are enough
    const result = analyzeClip(raw, form, avoid, clip);
    if (result.ok && result.stills.length) await addStills(uri, result);
    return result;
  } finally {
    sub.remove();
    removeFile(uri);
  }
}
async function addStills(uri: string, result: ClipResult) {
  try {
    const names = await PoseAnalyzer!.saveStills(uri, result.stills.map((s) => s.t), newId());
    result.stills.forEach((s, i) => { s.file = names[i]; });
  } catch (e) {
    console.warn('Pictures were not saved; showing the drawing instead', e); // The measurements are still valid.
  }
}
export const cancelAnalysis = () => PoseAnalyzer?.cancel();
