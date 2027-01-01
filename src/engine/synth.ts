import { FormId, JOINTS, Joint, RawClip } from './types';

/**
 * A simple 3D stick figure filmed from any direction. Used by the tests and by the
 * "Try a sample" button. It is not real footage and says nothing about real accuracy.
 */
export type SynthOptions = {
  reps?: number; yaw?: number; noise?: number; fps?: number; seed?: number;
  /** 0 is a poor range of motion and 1 is a full range. */
  range?: number; lean?: number; kneesIn?: number; sag?: number; kneeBend?: number;
  down?: number; hold?: number; up?: number; rest?: number; walkIn?: boolean; hideFeet?: boolean; hideFar?: boolean;
  /** Bottom of the rep not reached: 0 is complete. */
  short?: number; swing?: number; drift?: number; alternate?: boolean; seconds?: number; sagFrom?: number; far?: number; stoop?: number;
};
type V = [number, number, number]; // forward, up, left
const rad = (d: number) => (d * Math.PI) / 180;
const [SHIN, THIGH, TORSO, UPPER, FORE] = [0.4, 0.42, 0.48, 0.28, 0.25];

function solveKnee(hip: [number, number], ank: [number, number], dir: number): [number, number] {
  const dx = hip[0] - ank[0]; const dy = hip[1] - ank[1];
  const d = Math.min(Math.hypot(dx, dy), SHIN + THIGH - 1e-4);
  const a = (SHIN ** 2 - THIGH ** 2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, SHIN ** 2 - a * a));
  return [ank[0] + (a * dx) / d + (dir * h * dy) / d, ank[1] + (a * dy) / d - (dir * h * dx) / d];
}

function body(form: FormId, e: number, o: Required<SynthOptions>, rep: number): Partial<Record<Joint, V>> {
  const out: Partial<Record<Joint, V>> = {};
  const both = (n: string, f: number, u: number, w: number) => { out[`l${n}` as Joint] = [f, u, w]; out[`r${n}` as Joint] = [f, u, -w]; };
  const standing = (hipF: number, hipU: number, lean: number) => {
    const sf = hipF + TORSO * Math.sin(rad(lean)); const su = hipU + TORSO * Math.cos(rad(lean));
    both('Hip', hipF, hipU, 0.09); out.root = [hipF, hipU, 0];
    both('Sho', sf, su, 0.17); out.neck = [sf, su + 0.03, 0];
    out.nose = [sf + 0.1, su + 0.17, 0];
    both('Elb', sf + 0.12, su - 0.24, 0.19); both('Wri', sf + 0.26, su - 0.1, 0.12);
  };
  if (form === 'squat') {
    const top = SHIN + THIGH - 0.005;
    const bottom = 0.36 + (1 - o.range) * 0.24;
    const u = top + (bottom - top) * e; const f = -0.24 * e;
    standing(f, u, 4 + (o.lean - 4) * e);
    const k = solveKnee([f, u], [0, 0], 1);
    both('Ank', 0, 0, 0.17);
    both('Kne', k[0], k[1], 0.15 * (1 - o.kneesIn * e));
  } else if (form === 'lunge') {
    const top = SHIN + THIGH - 0.005;
    const u = top + (0.42 + (1 - o.range) * 0.27 - top) * e; const f = -0.3 * e;
    standing(f, u, 3 + (o.lean - 3) * e);
    const [front, back, w] = rep % 2 ? ['r', 'l', -1] : ['l', 'r', 1];
    const kf = solveKnee([f, u], [0, 0], 1); const ba: [number, number] = [-0.72 * e, 0.06 * e]; const kb = solveKnee([f, u], ba, 1);
    out[`${front}Ank` as Joint] = [0, 0, 0.1 * w]; out[`${front}Kne` as Joint] = [kf[0], kf[1], (0.1 - o.kneesIn * e) * w];
    out[`${back}Ank` as Joint] = [ba[0], ba[1], -0.1 * w]; out[`${back}Kne` as Joint] = [kb[0], kb[1], -0.1 * w];
  } else if (form === 'rdl') {
    const l = 3 + ((o.range < 1 ? 20 + 40 * o.range : 68) - 3) * e;
    const bend = 8 + (o.kneeBend - 8) * e;
    const f = -0.2 * e; const d = Math.sqrt(SHIN ** 2 + THIGH ** 2 + 2 * SHIN * THIGH * Math.cos(rad(bend)));
    const u = Math.sqrt(Math.max(0.01, d * d - f * f));
    standing(f, u, l);
    const k = solveKnee([f, u], [0, 0], 1); both('Ank', 0, 0, 0.1); both('Kne', k[0], k[1], 0.1);
    const s = out.lSho!; both('Elb', s[0], s[1] - UPPER, 0.2); both('Wri', s[0] + 0.02, s[1] - UPPER - FORE, 0.2);
  } else if (form === 'pullup') {
    const bar = 2.1; const arm = UPPER + FORE;
    const low = arm * (0.985 - 0.22 * o.short); const d = low + (0.19 + (1 - o.range) * 0.17 - low) * e;
    const su = bar - d; const sw = o.swing * Math.sin(Math.PI * 2 * e);
    both('Wri', 0, bar, 0.22); both('Sho', 0, su, 0.17); out.neck = [0, su + 0.03, 0]; out.nose = [0.09, su + 0.2, 0];
    const dw = 0.05; const len = Math.hypot(d, dw); const a = (FORE ** 2 - UPPER ** 2 + len * len) / (2 * len); const h = Math.sqrt(Math.max(0, FORE ** 2 - a * a));
    both('Elb', 0.02, bar - (a * d) / len - (h * dw) / len, 0.22 - (a * dw) / len + (h * d) / len);
    both('Hip', sw, su - TORSO, 0.09); out.root = [sw, su - TORSO, 0]; both('Kne', sw * 1.3 + 0.05, su - TORSO - THIGH, 0.08); both('Ank', sw * 1.5 - 0.2, su - TORSO - THIGH - 0.34, 0.06);
  } else if (form === 'kneeRaise') {
    const su = 1.5; const hu = su - TORSO;
    both('Sho', 0, su, 0.17); out.neck = [0, su + 0.03, 0]; out.nose = [0.1, su + 0.18, 0]; both('Elb', -0.02, su - UPPER, 0.24); both('Wri', 0.23, su - UPPER + 0.02, 0.24);
    both('Hip', 0, hu, 0.09); out.root = [0, hu, 0];
    const lo = 6 + 45 * o.short; const th = lo + (55 + 42 * o.range - lo) * e;
    const kf = THIGH * Math.sin(rad(th)); const ku = hu - THIGH * Math.cos(rad(th)); both('Kne', kf, ku, 0.09); both('Ank', kf - 0.05, ku - SHIN + 0.01, 0.09);
  } else if (form === 'curl') {
    standing(0, SHIN + THIGH - 0.005, 2 - o.swing * e);
    both('Ank', 0, 0, 0.1); both('Kne', 0.03, SHIN, 0.1);
    for (const side of ['l', 'r'] as const) {
      const on = !o.alternate || (rep % 2 === 0) === (side === 'l'); const x = on ? e : 0; const w = side === 'l' ? 0.2 : -0.2;
      const s = out[`${side}Sho`]!; const ua = 4 + o.drift * x; const lo = 8 + 48 * o.short; const fa = lo + (88 + 45 * o.range - lo) * x + ua;
      const ef = s[0] + UPPER * Math.sin(rad(ua)); const eu = s[1] - UPPER * Math.cos(rad(ua));
      out[`${side}Elb`] = [ef, eu, w]; out[`${side}Wri`] = [ef + FORE * Math.sin(rad(fa)), eu - FORE * Math.cos(rad(fa)), w];
    }
  } else if (form === 'plank') {
    const su = 0.31; const drop = su - 0.06; const run = Math.sqrt(1.25 ** 2 - drop * drop);
    const at = (d: number): [number, number] => [-run * d, su - drop * d];
    both('Sho', 0, su, 0.17); out.neck = [0.03, su, 0]; out.nose = [0.18, su, 0]; both('Elb', o.drift, 0.03, 0.18); both('Wri', o.drift + FORE, 0.03, 0.14);
    const h = at(0.38); h[1] -= o.sag * e; both('Hip', h[0], h[1], 0.09); out.root = [h[0], h[1], 0];
    const k = at(0.72); k[1] -= o.sag * 0.35 * e; both('Kne', k[0], k[1], 0.09); const a = at(1); both('Ank', a[0], a[1], 0.09);
  } else if (form === 'pushup') {
    const top = UPPER + FORE - 0.01;
    const su = top + (0.22 + (1 - o.range) * 0.2 - top) * e;
    const legs = 1.25; const drop = su - 0.06;
    const at = (d: number): [number, number] => [-Math.sqrt(Math.max(0, legs * legs - drop * drop)) * d, su - drop * d];
    both('Sho', 0, su, 0.17); out.neck = [0.03, su, 0]; out.nose = [0.18, su - 0.02, 0];
    const h = at(0.38); const k = at(0.72); const a = at(1);
    h[1] -= o.sag * 0.85;
    both('Hip', h[0], h[1], 0.09); out.root = [h[0], h[1], 0]; both('Kne', k[0], k[1], 0.09); both('Ank', a[0], a[1], 0.09);
    const mids = su / 2 + 0.02; both('Elb', -Math.sqrt(Math.max(0, UPPER ** 2 - (su - mids) ** 2)), mids, 0.22); both('Wri', 0, 0, 0.2);
  } else if (form === 'db-press' || form === 'lateral-raise') {
    standing(0, SHIN + THIGH - 0.005, 2 - o.swing * e); both('Ank', 0, 0, 0.1); both('Kne', 0.03, SHIN, 0.1);
    for (const side of ['l', 'r'] as const) {
      const x = !o.alternate || (rep % 2 === 0) === (side === 'l') ? e : 0; const m = side === 'l' ? 1 : -1; const s = out[`${side}Sho`]!;
      // Angles away from hanging straight down, out to the side.
      const [ua, fa] = form === 'db-press' ? [60 + 55 * o.short + (38 + 74 * o.range - 55 * o.short) * x, 178 + (o.range - 1) * 8 * x] : [6 + (44 + 38 * o.range + o.drift - (side === 'r' ? o.far * 100 : 0)) * x, 12 + (42 + 40 * o.range + o.drift - (side === 'r' ? o.far * 100 : 0)) * x];
      const el: V = [s[0] + 0.03, s[1] - UPPER * Math.cos(rad(ua)), s[2] + m * UPPER * Math.sin(rad(ua))];
      out[`${side}Elb`] = el; out[`${side}Wri`] = [el[0] + 0.02, el[1] - FORE * Math.cos(rad(fa)), el[2] + m * FORE * Math.sin(rad(fa))];
    }
  } else if (form === 'wall-sit') {
    // `sag` is how far her thighs are from level, in radians. Plus is too high. `drift` tips the shins and `swing` leans her off the wall.
    const k: [number, number] = [SHIN * Math.sin(rad(o.drift)), SHIN * Math.cos(rad(o.drift))]; const a = o.sag * e;
    standing(k[0] - THIGH * Math.cos(a), k[1] + THIGH * Math.sin(a), o.swing); both('Ank', 0, 0, 0.1); both('Kne', k[0], k[1], 0.1);
  } else if (form === 'side-plank') {
    // Lying on her left side with her chest toward the phone, so the shoulders are one above the other.
    const su = 0.46; const run = 1.24; const at = (d: number): [number, number] => [-run * d, su + (0.1 - su) * d]; const h = at(0.38); h[1] -= o.sag * e; const k = at(0.72); k[1] -= o.sag * 0.4 * e; const a = at(1);
    const pair = (n: string, q: [number, number], w: number) => { out[`l${n}` as Joint] = [q[0] + w * 0.28, q[1] - w, 0]; out[`r${n}` as Joint] = [q[0] - w * 0.28, q[1] + w, 0]; };
    pair('Sho', [0, su], 0.16); pair('Hip', h, 0.08); pair('Kne', k, 0.05); pair('Ank', a, 0.04); out.root = [h[0], h[1], 0]; out.neck = [0.03, su, 0]; out.nose = [0.2, su + 0.08, 0];
    out.lElb = [0.05 + o.drift, 0.03, 0]; out.lWri = [0.07 + o.drift, 0.03, 0.24]; out.rElb = [-0.16, su + 0.3, 0.05]; out.rWri = [-0.22, su + 0.1, 0.1];
  } else if (form === 'hip-thrust') {
    const top = 0.44; const ank = TORSO + THIGH - o.far; const a = rad(48 + ((1 - o.range) * 24 - 48) * e);
    const hip: [number, number] = [TORSO * Math.cos(a), top - TORSO * Math.sin(a)]; const k = solveKnee(hip, [ank, 0.03], 1);
    both('Sho', 0, top, 0.17); out.neck = [-0.03, top + 0.03, 0]; out.nose = [-0.12, top + 0.16, 0]; both('Hip', hip[0], hip[1], 0.09); out.root = [hip[0], hip[1], 0];
    both('Kne', k[0], k[1], 0.1); both('Ank', ank, 0.03, 0.1); both('Elb', 0.2, top - 0.16, 0.24); both('Wri', hip[0] - 0.02, hip[1] + 0.13, 0.12);
  } else if (form === 'db-row') {
    const l = 76 - o.stoop - o.swing * e; standing(-0.18, 0.72, l); const s = out.lSho!;
    both('Ank', 0, 0, 0.1); const k = solveKnee([-0.18, 0.72], [0, 0], 1); both('Kne', k[0], k[1], 0.1);
    const ua = 2 + (52 + 46 * o.range - 2) * e; const bent = 46 * o.short * (1 - e); const fa = 2 + bent + 8 * e;
    out.lElb = [s[0] - UPPER * Math.sin(rad(ua)), s[1] - UPPER * Math.cos(rad(ua)), 0.2]; out.lWri = [out.lElb[0] + FORE * Math.sin(rad(fa)), out.lElb[1] - FORE * Math.cos(rad(fa)), 0.2];
    out.rElb = [s[0] + 0.05, s[1] - 0.25, -0.2]; out.rWri = [s[0] + 0.1, s[1] - 0.47, -0.2];
  } else {
    const kneeU = 0.4; const sho: [number, number] = [0, 0.05];
    const full = 0.05 + 0.35 * (TORSO / (TORSO + THIGH)) + 0.03;
    const hu = 0.08 + (full - (1 - o.range) * 0.13 - 0.08) * e;
    const hf = Math.sqrt(TORSO ** 2 - (hu - sho[1]) ** 2);
    both('Sho', 0, sho[1], 0.17); out.neck = [-0.03, 0.05, 0]; out.nose = [-0.16, 0.12, 0];
    both('Hip', hf, hu, 0.09); out.root = [hf, hu, 0];
    const kf = hf + Math.sqrt(Math.max(0, THIGH ** 2 - (kneeU - hu) ** 2));
    both('Kne', kf, kneeU, 0.1); both('Ank', kf + 0.03, 0.02, 0.1); both('Elb', 0.24, 0.03, 0.26); both('Wri', 0.46, 0.02, 0.28);
  }
  return out;
}

/** One round of the combo, blended between key positions. */
function complexPose(x: number, o: Required<SynthOptions>): Partial<Record<Joint, V>> {
  type Key = Partial<Record<Joint, V>>;
  const make = (sho: [number, number], hip: [number, number], knee: [number, number], ank: [number, number], elb: [number, number], wri: [number, number]): Key => {
    const p: Key = { neck: [sho[0], sho[1] + 0.02, 0], nose: [sho[0] + 0.12, sho[1] + 0.12, 0], root: [hip[0], hip[1], 0] };
    const put = (n: string, q: [number, number], w: number) => { p[`l${n}` as Joint] = [q[0], q[1], w]; p[`r${n}` as Joint] = [q[0], q[1], -w]; };
    put('Sho', sho, 0.17); put('Hip', hip, 0.09); put('Kne', knee, 0.09); put('Ank', ank, 0.09); put('Elb', elb, 0.19); put('Wri', wri, 0.19);
    return p;
  };
  const l = rad(o.stoop); const sx = TORSO * Math.sin(l); const sy = 0.815 + TORSO * Math.cos(l);
  const stand = make([sx, sy], [0, 0.815], [0.01, 0.4], [0, 0], [sx + 0.02, sy - UPPER], [sx + 0.04, sy - UPPER - FORE]);
  const up = rad(172 * o.range + 95 * (1 - o.range)); const back = rad(o.swing);
  const rs: [number, number] = [sx - TORSO * Math.sin(back), sy]; const dir = (len: number): [number, number] => [rs[0] + len * Math.sin(up), rs[1] - len * Math.cos(up)];
  const raise = make(rs, [0, 0.815], [0.01, 0.4], [0, 0], dir(UPPER), dir(UPPER + FORE));
  const bent = make([0.2, 0.62], [-0.22, 0.6], [0.08, 0.36], [0, 0], [0.21, 0.34], [0.22, 0.1]);
  const mid = make([0.24 + o.far, 0.95], [-0.16, 0.72], [0.06, 0.39], [0, 0], [0.18 + o.far, 0.67], [0.14 + o.far, 0.42]);
  const plank = (su: number): Key => {
    const run = 1.2; const at = (d: number): [number, number] => [0.22 - run * d, su + (0.06 - su) * d]; const h = at(0.38); h[1] -= o.sag;
    const eu = 0.1 + (su - 0.1) * 0.48; const out = Math.sqrt(Math.max(0, FORE ** 2 - (eu - 0.1) ** 2));
    return make([0.22, su], h, at(0.72), at(1), [0.22 - out, eu], [0.22, 0.1]);
  };
  const [top, low] = [plank(0.61), plank(0.33)];
  const keys: [number, Key][] = [[0, stand], [1, bent], [1.8, top], [2.2, top], [3.2, low], [3.5, low], [4.3, top], [4.7, top], [5.5, bent], [6.1, mid], [6.7, stand], [7.3, stand], [8.2, raise], [8.6, raise], [9.5, stand], [10, stand]];
  const i = Math.max(1, keys.findIndex(([k]) => k >= x)); const [t0, a] = keys[i - 1]; const [t1, b] = keys[i];
  const f = (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, (x - t0) / (t1 - t0))))) / 2;
  const p: Key = {};
  for (const j of Object.keys(a) as Joint[]) p[j] = a[j]!.map((v, k) => v + (b[j]![k] - v) * f) as V;
  return p;
}

export function synth(form: FormId, options: SynthOptions = {}): RawClip {
  const o: Required<SynthOptions> = {
    reps: 5, yaw: 0, noise: 0.003, fps: 15, seed: 1, range: 1, lean: form === 'lunge' ? 12 : 35, kneesIn: 0, sag: 0, kneeBend: 25,
    down: 1.4, hold: 0.6, up: 1.1, rest: 0.8, walkIn: false, hideFeet: false, hideFar: false,
    short: 0, swing: 0, drift: 0, alternate: false, seconds: 30, sagFrom: 0, far: 0, stoop: 0, ...options,
  };
  let seed = o.seed;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());
  const ease = (x: number) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, x)))) / 2;
  const lie = form === 'plank' || form === 'side-plank'; const still = lie || form === 'wall-sit'; const cycle = still ? o.seconds : form === 'complex' ? 10 : o.down + o.hold + o.up + o.rest;
  if (still) o.reps = 1; const lead = o.walkIn ? 4 : 1;
  const total = lead * 2 + cycle * o.reps; const aspect = 9 / 16;
  const frames: number[][] = [];
  for (let t = 0; t < total; t += 1 / o.fps) {
    const c = t - lead; const rep = Math.floor(c / cycle); const x = c - rep * cycle;
    let e = 0;
    if (c >= 0 && rep < o.reps) e = x < o.down ? ease(x / o.down) : x < o.down + o.hold ? 1 : ease(1 - (x - o.down - o.hold) / o.up);
    if (still) e = o.sag && c >= o.sagFrom ? 1 : 0;
    const b = form === 'complex' ? complexPose(c >= 0 && rep < o.reps ? x : 0, o) : body(form, e, o, Math.max(0, rep));
    let away = 0;
    if (o.walkIn && t < 3) away = 1 - t / 3;
    if (o.walkIn && t > total - 3) away = (t - total + 3) / 3;
    const lying = form === 'pushup' || form === 'bridge' || lie || form === 'hip-thrust' || form === 'complex';
    const scale = (lying ? 0.3 : form === 'pullup' ? 0.36 : form === 'kneeRaise' ? 0.42 : 0.45) * (1 + away * 0.8);
    const row = [t];
    for (const j of JOINTS) {
      const v = b[j];
      const far = o.hideFar && j[0] === 'r' && j !== 'root';
      if (!v || far || (o.hideFeet && (j === 'lAnk' || j === 'rAnk'))) { row.push(0, 0, 0); continue; }
      const across = v[0] * Math.cos(rad(o.yaw)) + v[2] * Math.sin(rad(o.yaw));
      const cx = form === 'pushup' || lie ? 0.45 : form === 'complex' ? 0.4 : form === 'bridge' || form === 'hip-thrust' ? 0.12 : 0.28;
      row.push((cx + across * scale + away * 0.4 + gauss() * o.noise) / aspect, 0.12 + v[1] * scale + gauss() * o.noise, 0.8);
    }
    frames.push(row);
  }
  return { aspect, duration: total, frames };
}
