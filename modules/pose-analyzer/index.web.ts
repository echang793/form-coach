import { JOINTS, RawClip } from '../../src/engine/types';
import { saveStill } from '../../src/files.web';

/**
 * The browser version of PoseAnalyzer. It does the same job as the Swift code with Google's MediaPipe:
 * same frame rows, same joints, so everything after it is shared. The video is read on the phone and
 * never sent anywhere. The page's security policy also blocks MediaPipe's own usage reports.
 */
type Mark = { x: number; y: number; visibility?: number };
type Landmarker = { detectForVideo(image: HTMLCanvasElement, ms: number): { landmarks: Mark[][] }; close(): void };
type Vision = { FilesetResolver: { forVisionTasks(path: string): Promise<unknown> }; PoseLandmarker: { createFromOptions(files: unknown, options: object): Promise<Landmarker> } };

// Where each of our joints sits in MediaPipe's list. Two numbers mean the point halfway between them.
const FROM: Record<(typeof JOINTS)[number], [number] | [number, number]> = {
  nose: [0], neck: [11, 12], lSho: [11], rSho: [12], lElb: [13], rElb: [14], lWri: [15], rWri: [16], root: [23, 24], lHip: [23], rHip: [24], lKne: [25], rKne: [26], lAnk: [27], rAnk: [28],
};
/** One frame in the app's format: time, then x, y, confidence for each joint, with y running up. */
export function toRow(t: number, marks: Mark[] | undefined): number[] {
  const row = [t];
  for (const j of JOINTS) {
    const p = marks && FROM[j].map((i) => marks[i]);
    if (!p || p.some((m) => !m)) { row.push(0, 0, 0); continue; }
    const x = p.reduce((n, m) => n + m.x, 0) / p.length; const y = p.reduce((n, m) => n + m.y, 0) / p.length;
    // MediaPipe guesses at joints outside the picture. Those must not count as seen.
    const inside = x >= -0.01 && x <= 1.01 && y >= -0.01 && y <= 1.01;
    row.push(x, 1 - y, inside ? Math.min(...p.map((m) => m.visibility ?? 0)) : 0);
  }
  return row;
}

/** Full address of one of the app's own files, wherever the app is hosted. */
export const here = (path: string) => new URL(path, document.baseURI).href;
/** The library is large, so it loads only when she checks a video. */
let vision: Promise<Vision> | null = null;
export function loadVision(): Promise<Vision> {
  vision ??= new Promise<Vision>((ok, no) => {
    const s = document.createElement('script'); s.type = 'module'; s.src = here('pose/load.js');
    s.onerror = () => no(new Error("The form checker didn't load. Check your connection and try again."));
    window.addEventListener('form-coach-vision', () => ok((window as unknown as { formCoachVision: Vision }).formCoachVision), { once: true });
    document.head.append(s);
  });
  vision.catch(() => { vision = null; });
  return vision;
}
async function landmarker(delegate: 'GPU' | 'CPU'): Promise<Landmarker> {
  const v = await loadVision(); const files = await v.FilesetResolver.forVisionTasks(here('pose/wasm'));
  return v.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: here('pose/pose_landmarker_full.task'), delegate }, runningMode: 'VIDEO', numPoses: 1 });
}

/** Graphics chips are usually faster, but not on every phone, and some can't run this at all. Times both only when the first is slow. */
async function fastest(canvas: HTMLCanvasElement): Promise<{ lm: Landmarker; clock: number }> {
  const time = (lm: Landmarker) => { lm.detectForVideo(canvas, 1); const from = performance.now(); lm.detectForVideo(canvas, 34); lm.detectForVideo(canvas, 67); return (performance.now() - from) / 2; };
  let gpu: Landmarker | null = null; let ms = Infinity;
  try { gpu = await landmarker('GPU'); ms = time(gpu); if (ms < 80) return { lm: gpu, clock: 67 }; } catch (e) { console.warn('The graphics chip could not be used', e); gpu?.close(); gpu = null; }
  const cpu = await landmarker('CPU'); if (gpu && time(cpu) > ms) { cpu.close(); return { lm: gpu, clock: 67 }; }
  gpu?.close(); return { lm: cpu, clock: 67 };
}

const late = (ms: number, message: string) => new Promise<never>((_, no) => setTimeout(() => no(new Error(message)), ms));
const once = (el: HTMLElement, name: string) => new Promise<void>((ok) => el.addEventListener(name, () => ok(), { once: true }));
async function openVideo(uri: string): Promise<HTMLVideoElement> {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto';
  // Safari only decodes frames for a video that is on the page, so it sits in a corner, out of sight.
  v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
  document.body.append(v);
  try {
    const bad = once(v, 'error').then(() => { throw new Error("This video format can't be read here. Try recording it again with the iPhone camera."); });
    const ready = v.readyState >= 2 ? Promise.resolve() : once(v, 'loadeddata');
    v.src = uri; v.load();
    await v.play().then(() => v.pause(), () => {}); // wakes the decoder on iPhone
    await Promise.race([ready, bad, late(30000, "The video didn't open. Please try again.")]);
    if (!Number.isFinite(v.duration)) { const known = once(v, 'durationchange'); v.currentTime = 1e7; await Promise.race([known, late(8000, "The video's length couldn't be read.")]); }
    if (!v.videoWidth) throw new Error('That file has no video in it.');
    return v;
  } catch (e) { closeVideo(v); throw e; }
}
function closeVideo(v: HTMLVideoElement) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
/** Moves to a moment and waits until that frame is really on screen. */
async function seek(v: HTMLVideoElement, t: number) {
  if (Math.abs(v.currentTime - t) < 0.001 && v.readyState >= 2) return;
  const shown = 'requestVideoFrameCallback' in v ? new Promise<void>((ok) => { v.requestVideoFrameCallback(() => ok()); }) : null;
  const done = once(v, 'seeked'); v.currentTime = t; await Promise.race([done, late(10000, 'The video stopped responding. Please try again.')]);
  if (shown) await Promise.race([shown, new Promise((ok) => setTimeout(ok, 60))]);
}
function draw(v: HTMLVideoElement, canvas: HTMLCanvasElement, longest: number) {
  const k = Math.min(1, longest / Math.max(v.videoWidth, v.videoHeight)); const [w, h] = [Math.round(v.videoWidth * k), Math.round(v.videoHeight * k)];
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  canvas.getContext('2d')!.drawImage(v, 0, 0, w, h);
}

type Listener = (e: { progress: number }) => void;
const listeners = new Set<Listener>();
let stopped = false;

const PoseAnalyzer = {
  addListener(_: 'onProgress', f: Listener) { listeners.add(f); return { remove: () => { listeners.delete(f); } }; },
  cancel() { stopped = true; },
  async analyze(uri: string, fps: number, maxSeconds: number): Promise<RawClip> {
    stopped = false; const report = (progress: number) => listeners.forEach((f) => f({ progress }));
    const v = await openVideo(uri); let lm: Landmarker | null = null;
    try {
      const canvas = document.createElement('canvas'); await seek(v, 0); draw(v, canvas, 640);
      const best = await fastest(canvas); lm = best.lm; let clock = best.clock;
      const length = Math.min(v.duration, maxSeconds); const n = Math.max(1, Math.floor(length * fps)); const frames: number[][] = [];
      for (let i = 0; i < n; i++) {
        if (stopped) throw new Error('Analysis was cancelled.');
        const t = i / fps; await seek(v, t); draw(v, canvas, 640);
        clock += Math.round(1000 / fps); frames.push(toRow(t, lm.detectForVideo(canvas, clock).landmarks[0]));
        if (i % 3 === 0) report(i / n);
        if (i % 10 === 0) await new Promise((ok) => setTimeout(ok)); // lets the screen update
      }
      return { aspect: v.videoWidth / v.videoHeight, duration: v.duration, frames };
    } finally { lm?.close(); closeVideo(v); }
  },
  async saveStills(uri: string, times: number[], prefix: string): Promise<string[]> {
    const v = await openVideo(uri);
    try {
      const names: string[] = []; const canvas = document.createElement('canvas');
      for (const [i, t] of times.entries()) {
        await seek(v, t); draw(v, canvas, 900);
        const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.8)); if (!blob) throw new Error("A picture from the video couldn't be saved.");
        const name = `${prefix}-${i}.jpg`; await saveStill(name, blob); names.push(name);
      }
      return names;
    } finally { closeVideo(v); }
  },
};
/** The preview page doesn't carry the pose files, so it only offers the sample. */
const hasPose = typeof document !== 'undefined' && !!document.querySelector('meta[name="form-coach-pose"]');
export default hasPose ? PoseAnalyzer : null;
