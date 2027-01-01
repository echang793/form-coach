import { here, loadVision } from '../../modules/pose-analyzer/index.web';
import MAP from './photo.json';
import type { Guess } from './photo';
export type { Guess } from './photo';

/** Google's AIY food model (Apache 2.0) runs in the page. The picture is never uploaded or kept. */
type Classifier = { classify: (c: HTMLCanvasElement) => { classifications: { categories: { index: number; score: number }[] }[] } };
type Lib = { FilesetResolver: { forVisionTasks: (p: string) => Promise<unknown> }; ImageClassifier: { createFromOptions: (f: unknown, o: unknown) => Promise<Classifier> } };
export const canPhoto = true;
let ready: Promise<Classifier> | null = null;
function classifier(): Promise<Classifier> {
  ready ??= (async () => { const v = (await loadVision()) as unknown as Lib; const files = await v.FilesetResolver.forVisionTasks(here('pose/wasm')); return v.ImageClassifier.createFromOptions(files, { baseOptions: { modelAssetPath: here('pose/food.tflite'), delegate: 'CPU' }, runningMode: 'IMAGE', maxResults: 40 }); })();
  ready.catch(() => { ready = null; }); return ready;
}
export function pickPhoto(): Promise<Blob | null> {
  return new Promise((ok) => {
    const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.style.display = 'none'; document.body.append(input); const done = (f: Blob | null) => { input.remove(); ok(f); };
    input.addEventListener('change', () => done(input.files?.[0] ?? null)); input.addEventListener('cancel', () => done(null)); input.click();
  });
}
/** Up to four likely foods. Different names for the same dish are added together. */
export async function guessFood(photo: Blob): Promise<Guess[]> {
  const url = URL.createObjectURL(photo); const canvas = document.createElement('canvas');
  try {
    const img = new Image(); img.src = url; try { await img.decode(); } catch { throw new Error("That picture couldn't be opened. Try another one."); }
    const side = Math.min(img.naturalWidth, img.naturalHeight); canvas.width = canvas.height = 384; canvas.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 384, 384);
    let c: Classifier; try { c = await classifier(); } catch { throw new Error("The food recognizer didn't load. Check your connection, or type what you ate."); }
    const sums = new Map<string, number>(); for (const x of c.classify(canvas).classifications[0]?.categories ?? []) { const id = (MAP as Record<string, string>)[x.index]; if (id) sums.set(id, (sums.get(id) ?? 0) + x.score); }
    return [...sums].map(([id, score]) => ({ id, score })).filter((x) => x.score >= 0.06).sort((a, b) => b.score - a.score).slice(0, 4);
  } finally { URL.revokeObjectURL(url); canvas.width = canvas.height = 1; }
}
