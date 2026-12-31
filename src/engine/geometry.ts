import { Frame, JOINTS, Joint, Pose, Pt, RawClip } from './types';

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const deg = (r: number) => (r * 180) / Math.PI;

export function quantile(values: number[], q: number): number {
  if (!values.length) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo);
}
export const median = (v: number[]) => quantile(v, 0.5);

/** Angle at b, in degrees. */
export function angle(a: Pt, b: Pt, c: Pt): number {
  const d = Math.atan2(a.y - b.y, a.x - b.x) - Math.atan2(c.y - b.y, c.x - b.x);
  const v = Math.abs(deg(d)) % 360;
  return v > 180 ? 360 - v : v;
}

/** How far p sits above (+) or below (-) the line a-b, as a share of its length. */
export function aboveLine(p: Pt, a: Pt, b: Pt): number {
  const [l, r] = a.x <= b.x ? [a, b] : [b, a];
  const len = dist(l, r) || 1e-6;
  return ((r.x - l.x) * (p.y - l.y) - (r.y - l.y) * (p.x - l.x)) / (len * len);
}

/** Average of the left and right joint, or whichever one is visible. */
export function mid(p: Pose, name: 'Sho' | 'Elb' | 'Wri' | 'Hip' | 'Kne' | 'Ank'): Pt | null {
  const l = p[`l${name}` as Joint];
  const r = p[`r${name}` as Joint];
  if (l && r) return { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, c: Math.min(l.c, r.c) };
  return l ?? r;
}

const MIN_CONF = 0.25;
const MAX_GAP = 0.5;

/** Turns native rows into poses, fills very short gaps and removes jitter. */
export function toFrames(raw: RawClip): Frame[] {
  const frames: Frame[] = raw.frames.map((row) => {
    const p = {} as Pose;
    JOINTS.forEach((j, i) => {
      const c = row[3 + i * 3];
      p[j] = c >= MIN_CONF ? { x: row[1 + i * 3] * raw.aspect, y: row[2 + i * 3], c } : null;
    });
    return { t: row[0], p };
  });
  for (const j of JOINTS) {
    let last = -1;
    for (let i = 0; i < frames.length; i++) {
      const b = frames[i].p[j];
      if (!b) continue;
      const a = last >= 0 ? frames[last].p[j] : null;
      if (a && i - last > 1 && frames[i].t - frames[last].t <= MAX_GAP) {
        for (let k = last + 1; k < i; k++) {
          const f = (frames[k].t - frames[last].t) / (frames[i].t - frames[last].t);
          frames[k].p[j] = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, c: Math.min(a.c, b.c) };
        }
      }
      last = i;
    }
  }
  // Median of five removes single-frame jumps; a short average removes the remaining shake.
  const pass = (src: Frame[], r: number, f: (v: number[]) => number): Frame[] =>
    src.map((fr, i) => {
      const p = {} as Pose;
      for (const j of JOINTS) {
        const here = fr.p[j];
        if (!here) { p[j] = null; continue; }
        const near: Pt[] = [];
        for (let k = Math.max(0, i - r); k <= Math.min(src.length - 1, i + r); k++) {
          const q = src[k].p[j];
          if (q) near.push(q);
        }
        p[j] = { x: f(near.map((q) => q.x)), y: f(near.map((q) => q.y)), c: here.c };
      }
      return { t: fr.t, p };
    });
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  return pass(pass(frames, 2, median), 1, mean);
}
