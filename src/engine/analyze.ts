import { Body, FORMS, FormDef, hipLine, Part, plankEnd, propped, Rep, workingArm } from './forms';
import { dist, median, mid, quantile, toFrames } from './geometry';
import { Analysis, CheckResult, ClipOutcome, ClipResult, FormId, Frame, JOINTS, Pose, RawClip, Status, Still, View } from './types';

/** Raise this whenever a threshold or formula changes, so old results are not compared silently. */
export const ENGINE_VERSION = 4;

const NAMES = { Sho: 'shoulders', Elb: 'elbows', Wri: 'hands', Hip: 'hips', Kne: 'knees', Ank: 'feet' } as const;
const no = (title: string, fix: string): ClipOutcome => ({ ok: false, title, fix });
const defined = (v: (number | null)[]) => v.filter((x): x is number => x !== null && Number.isFinite(x));

function measure(frames: Frame[], def?: FormDef): Body {
  const len = (a: 'Sho' | 'Hip' | 'Kne' | 'Elb', b: 'Hip' | 'Kne' | 'Ank' | 'Elb' | 'Wri') =>
    quantile(defined(frames.map(({ p }) => { const q = mid(p, a); const r = mid(p, b); return q && r ? dist(q, r) : null; })), 0.9);
  const thigh = len('Hip', 'Kne');
  // Arms that spread sideways have to be measured one at a time: the point between two elbows hides how long each arm is.
  const one = (a: 'Sho' | 'Elb', b: 'Elb' | 'Wri') => quantile((['l', 'r'] as const).flatMap((s) => defined(frames.map(({ p }) => { const q = p[`${s}${a}`]; const r = p[`${s}${b}`]; return q && r ? dist(q, r) : null; }))), 0.9);
  const upper = def?.arm ? one('Sho', 'Elb') : len('Sho', 'Elb'); const fore = def?.arm ? one('Elb', 'Wri') : len('Elb', 'Wri');
  const moved = (s: 'l' | 'r') => { const v = defined(frames.map(({ p }) => { const q = p[`${s}Sho`]; const r = p[`${s}Elb`]; return q && r ? r.y - q.y : null; })); return v.length < frames.length * 0.3 ? 0 : quantile(v, 0.95) - quantile(v, 0.05); };
  return { torso: len('Sho', 'Hip'), thigh, leg: thigh + len('Kne', 'Ank'), upper, fore, arm: upper + fore, busy: moved('l') >= moved('r') ? 'l' : 'r' };
}

/** Works out where the phone was from how wide the shoulders look. */
export function findView(frames: Frame[], torso: number, floor: boolean): View {
  const widths = defined(frames.map(({ p }) => (p.lSho && p.rSho ? dist(p.lSho, p.rSho) : null)));
  if (widths.length < frames.length * 0.4) return 'side'; // far shoulder is hidden
  const ratio = median(widths) / torso;
  const [side, front] = floor ? [0.4, 0.75] : [0.32, 0.55];
  return ratio <= side ? 'side' : ratio >= front ? 'front' : 'angled';
}

/** Keeps only frames where the planted joints are in their usual place. */
function duringSet(frames: (Frame | null)[], def: FormDef): (Frame | null)[] {
  const pts = frames.map((f) => (f ? def.anchor(f.p) : null));
  const xs = pts.flatMap((p) => (p ? [p.x] : []));
  if (!xs.length) return frames.map(() => null);
  const ys = pts.flatMap((p) => (p ? [p.y] : []));
  const [mx, my] = [median(xs), median(ys)];
  const size = quantile(defined(frames.map((f) => { if (!f) return null; const { p } = f; const s = mid(p, 'Sho'); const h = mid(p, 'Hip'); return s && h ? dist(s, h) : null; })), 0.5);
  const lunge = def.id === 'lunge';
  return frames.map((f, i) => {
    const p = pts[i];
    if (!p) return null;
    // A lunge moves the hips down and back, so it gets more room.
    const okX = Math.abs(p.x - mx) < size * (lunge ? 1.3 : 0.6);
    const okY = Math.abs(p.y - my) < size * (lunge ? 1.3 : 0.6);
    return okX && okY ? f : null;
  });
}

export function findReps(frames: (Frame | null)[], times: number[], def: FormDef, body: Body): Rep[] {
  const s = frames.map((f) => (f ? def.signal(f.p, body) : null));
  const vals = defined(s);
  if (vals.length < 10) return [];
  const lo = quantile(vals, 0.1);
  const range = quantile(vals, 0.98) - lo;
  if (range < def.minRange) return [];
  const [rest, exit, enter] = [lo + 0.15 * range, lo + 0.35 * range, lo + 0.6 * range];

  const spans: { start: number; peak: number; end: number }[] = [];
  let start = -1; let active = false; let peak = -1;
  for (let i = 0; i < s.length; i++) {
    const v = s[i];
    if (v === null) { start = -1; active = false; continue; } // lost sight: never guess a rep
    if (!active) {
      if (v <= rest) start = i;
      else if (start < 0 && v <= exit) start = i;
      if (v >= enter && start >= 0) { active = true; peak = i; }
    } else {
      if (v > s[peak]!) peak = i;
      if (v <= exit) {
        let end = i;
        while (end + 1 < s.length && s[end + 1] !== null && s[end]! > rest && s[end + 1]! < s[end]!) end++;
        spans.push({ start, peak, end });
        start = i; active = false;
      }
    }
  }
  const heights = spans.map((r) => s[r.peak]! - lo);
  const usual = median(heights);
  const reps: Rep[] = [];
  spans.forEach((r, i) => {
    const seconds = times[r.end] - times[r.start];
    if (heights[i] < usual * 0.5 || seconds < 0.5 || seconds > 15) return;
    let low = r.start;
    for (let k = i ? spans[i - 1].peak : Math.max(0, r.start - 20); k < r.peak; k++) if (s[k] !== null && s[k]! < (s[low] ?? Infinity)) low = k;
    const top = s[r.peak]! - 0.12 * range;
    let a = r.peak; let b = r.peak;
    while (a > r.start && s[a - 1]! >= top) a--;
    while (b < r.end && s[b + 1]! >= top) b++;
    const moved = (side: 'l' | 'r') => {
      const p = frames[r.start]?.p[`${side}Ank`]; const q = frames[r.peak]?.p[`${side}Ank`];
      return p && q ? dist(p, q) : Infinity;
    };
    // Time the middle of each phase, where the crossing is sharp, then scale to the full phase.
    // Timing from the exact start and stop is biased because both are slow and noisy there.
    const cross = (f: number, from: number, to: number) => {
      const level = lo + f * (s[r.peak]! - lo);
      const dir = Math.sign(to - from);
      for (let k = from; k !== to; k += dir) {
        const [p, q] = [s[k]!, s[k + dir]!];
        if (p < level && q >= level) return times[k] + (times[k + dir] - times[k]) * ((level - p) / (q - p));
      }
      return times[from];
    };
    const down = (cross(0.8, r.start, r.peak) - cross(0.2, r.start, r.peak)) / 0.41;
    const up = (cross(0.2, r.end, r.peak) - cross(0.8, r.end, r.peak)) / 0.41;
    reps.push({
      n: reps.length + 1, start: r.start, low, peak: Math.round((a + b) / 2), end: r.end, tPeak: times[Math.round((a + b) / 2)],
      down, up, hold: Math.max(0, times[b] - times[a] - 0.22 * (down + up)), seconds,
      planted: moved('l') <= moved('r') ? 'l' : 'r', working: (def.arm ?? workingArm)(frames[r.peak]!.p, body),
    });
  });
  return reps;
}

function still(raw: RawClip, frame: Frame, clip: number, caption: string): Still {
  const pose: Still['pose'] = {};
  for (const j of JOINTS) {
    const q = frame.p[j];
    if (q) pose[j] = [+(q.x / raw.aspect).toFixed(4), +(1 - q.y).toFixed(4)];
  }
  return { clip, t: frame.t, aspect: raw.aspect, pose, caption };
}

/** Speeds are measured less exactly than positions, so they need more evidence. */
const TIMING = ['tempo', 'hold', 'release'];

type Moments = Partial<Record<Part, Rep[]>>;

/** Judges every check at the right moment of every rep, then keeps only patterns that repeat. */
function judge(raw: RawClip, def: FormDef, view: View, moments: Moments, inSet: (Frame | null)[], body: Body, avoid: string[], clip: number) {
  const checks: CheckResult[] = [];
  const unseen: ClipResult['unseen'] = [];
  for (const c of def.checks) {
    if (c.skipIf?.some((a) => avoid.includes(a))) continue;
    const reps = moments[c.part ?? 'main'] ?? [];
    const rows = !c.views.includes(view) ? [] : reps.flatMap((rep) => {
      const during = inSet.slice(rep.start, rep.end + 1).flatMap((f) => (f ? [f.p] : []));
      const at = c.at === 'low' ? rep.low : rep.peak;
      const near: number[] = [];
      for (let k = at - 1; k <= at + 1; k++) {
        const f = inSet[k];
        const v = f ? c.value({ pose: f.p, body, rep, during }) : null;
        if (v !== null && Number.isFinite(v)) near.push(v);
      }
      return near.length ? [{ n: rep.n, at, v: median(near) }] : [];
    });
    if (rows.length < Math.max(2, reps.length * 0.5)) { unseen.push({ id: c.id, label: c.label, views: c.views }); continue; }
    const value = median(rows.map((r) => r.v));
    const bad = rows.filter((r) => c.judge(r.v) === 'fix');
    // One wobbly rep is not a pattern: correct only when it repeats.
    const status: Status = bad.length >= Math.max(2, rows.length * (TIMING.includes(c.id) ? 0.5 : 0.3)) ? 'fix' : bad.length || c.judge(value) !== 'good' ? 'near' : 'good';
    const pool = bad.length ? bad : rows;
    const middle = median(pool.map((r) => r.v));
    const example = pool.reduce((a, b) => (Math.abs(b.v - middle) < Math.abs(a.v - middle) ? b : a));
    checks.push({ id: c.id, label: c.label, status, value, display: c.show(bad.length ? middle : value), badReps: bad.map((r) => r.n), clip, t: inSet[example.at]!.t });
  }
  return { checks, unseen, stills: pictures(raw, checks, inSet, clip, (c) => c.label) };
}
function pictures(raw: RawClip, checks: CheckResult[], frames: (Frame | null)[], clip: number, caption: (c: CheckResult) => string): Still[] {
  const fixes = checks.filter((c) => c.status === 'fix' && !TIMING.includes(c.id)).slice(0, 2);
  const shown = fixes.length ? fixes : checks.slice(0, 1);
  return shown.filter((c, i) => shown.findIndex((o) => o.t === c.t) === i).flatMap((c) => {
    const f = frames.find((x) => x?.t === c.t);
    return f ? [still(raw, f, clip, caption(c).toLowerCase())] : [];
  });
}

/** Holds have no reps, so they are judged second by second. */
function analyzeHold(raw: RawClip, def: FormDef, frames: Frame[], avoid: string[], clip: number): ClipOutcome {
  const rough = measure(frames); const side = def.id === 'side-plank';
  const holding = frames.map(({ p }) => {
    if (def.holding) return def.holding(p, rough);
    const s = mid(p, 'Sho'); const h = mid(p, 'Hip'); const q = side ? propped(p) : null; const e = q?.e ?? mid(p, 'Elb'); const end = plankEnd(p);
    if (!s || !h || !end) return false;
    const low = Math.min(end.y, e?.y ?? end.y);
    return Math.abs(s.y - h.y) < 0.6 * rough.torso && Math.abs(s.x - end.x) > 1.2 * rough.torso && (q?.s.y ?? s.y) - low > 0.45 * rough.upper;
  });
  // Longest stretch in position, forgiving flickers shorter than a second.
  let best = [0, -1]; let from = -1; let last = -1;
  holding.forEach((on, i) => {
    if (!on) return;
    if (from < 0 || frames[i].t - frames[last].t > 1) from = i;
    last = i;
    if (frames[last].t - frames[from].t > (best[1] < 0 ? -1 : frames[best[1]].t - frames[best[0]].t)) best = [from, last];
  });
  const hold = best[1] < 0 ? 0 : frames[best[1]].t - frames[best[0]].t;
  if (hold < 5) return no(`I couldn't find a steady ${def.name.toLowerCase()}`, `${def.filming} Hold for at least five seconds.`);
  const used = frames.slice(best[0], best[1] + 1).filter((_, i) => holding[best[0] + i]);
  const body = measure(used);
  // Shoulders on top of each other mean a side plank. In a normal plank seen from the side they overlap.
  const seen = findView(used, body.torso, def.floor); const view: View = side && seen !== 'side' ? 'front' : seen;
  if (!def.checks.some((c) => c.views.includes(view))) return no("I can't judge this from that angle", def.filming);
  const begin = used[0].t;
  const checks: CheckResult[] = []; const unseen: ClipResult['unseen'] = [];
  const rep = {} as Rep; // holds have no reps, and plank checks never read this
  for (const c of def.checks) {
    if (c.skipIf?.some((a) => avoid.includes(a))) continue;
    const rows: { s: number; v: number; t: number }[] = [];
    // The first and last second are getting into and out of position.
    for (let s = 1; s < Math.floor(hold); s++) {
      const part = used.filter((f) => f.t - begin >= s && f.t - begin < s + 1);
      const v = defined(part.map((f) => c.value({ pose: f.p, body, rep, during: [] })));
      if (v.length >= part.length * 0.5 && v.length) rows.push({ s, v: median(v), t: part[Math.floor(part.length / 2)].t });
    }
    if (rows.length < 3) { unseen.push({ id: c.id, label: c.label, views: c.views }); continue; }
    const bad = rows.filter((r) => c.judge(r.v) === 'fix');
    const status: Status = bad.length >= Math.max(3, rows.length * 0.15) ? 'fix' : bad.length || c.judge(median(rows.map((r) => r.v))) !== 'good' ? 'near' : 'good';
    const value = median((bad.length ? bad : rows).map((r) => r.v));
    const example = status === 'fix' ? bad[Math.floor(bad.length / 2)] : rows[Math.floor(rows.length / 2)];
    // The start of the first stretch of three bad seconds.
    const first = bad.find((r, i) => bad[i + 2]?.s === r.s + 2) ?? bad[0];
    checks.push({ id: c.id, label: c.label, status, value, display: c.show(value), badReps: [], clip, t: example.t, ...(status === 'fix' ? { from: first.s } : {}) });
  }
  const trace: number[] = []; // the hip line only means something in a plank
  if (!def.holding) for (let s = 0; s < Math.floor(hold); s++) {
    const v = defined(used.filter((f) => f.t - begin >= s && f.t - begin < s + 1).map((f) => hipLine(f.p)));
    trace.push(v.length ? Math.round(median(v) * 1000) / 1000 : trace[s - 1] ?? 0);
  }
  return { ok: true, view, reps: 0, hold: Math.round(hold), ...(def.holding ? {} : { trace }), avgRepSeconds: 0, checks, unseen, stills: pictures(raw, checks, used, clip, (c) => c.label) };
}

/** Splits each round of the combo into push-up, lift, standing and raise. */
function analyzeCombo(raw: RawClip, def: FormDef, frames: Frame[], avoid: string[], clip: number): ClipOutcome {
  const body = measure(frames);
  if (findView(frames, body.torso, true) !== 'side') return no("I can't judge this from that angle", def.filming);
  const info = frames.map(({ p }) => {
    const s = mid(p, 'Sho'); const h = mid(p, 'Hip'); const e = mid(p, 'Ank') ?? mid(p, 'Kne'); const w = mid(p, 'Wri'); const k = mid(p, 'Kne');
    const up = s && h ? (s.y - h.y) / body.torso : null;
    return {
      floor: !!s && !!e && up !== null && up < 0.75 && Math.abs(s.x - e.x) > 1.5 * body.torso,
      stand: up !== null && up > 0.8, up: up ?? -9,
      hand: s && w ? (w.y - s.y) / body.arm : -9,
      knee: w && k ? Math.abs(w.y - k.y) : 9,
    };
  });
  const times = frames.map((f) => f.t);
  // Floor stretches, joined across flickers and long enough to hold a push-up.
  const floors: [number, number][] = [];
  info.forEach((x, i) => {
    if (!x.floor) return;
    const f = floors[floors.length - 1];
    if (f && times[i] - times[f[1]] < 0.6) f[1] = i; else floors.push([i, i]);
  });
  const real = floors.filter(([a, b]) => times[b] - times[a] >= 0.8);
  if (!real.length) return no("I couldn't find the push-up part", def.filming);

  const onFloor = frames.map((f, i) => (real.some(([a, b]) => i >= a && i <= b) ? f : null));
  const moments: Record<'pushup' | 'lift' | 'stand' | 'raise', Rep[]> = { pushup: findReps(onFloor, times, FORMS.pushup, body), lift: [], stand: [], raise: [] };
  const moment = (n: number, start: number, peak: number, end: number): Rep => ({ n, start, low: start, peak, end, tPeak: times[peak], down: 0, up: 0, hold: 0, seconds: times[end] - times[start], planted: 'l', working: 'l' });
  const most = (a: number, b: number, f: (i: number) => number) => { let m = a; for (let i = a; i <= b; i++) if (f(i) > f(m)) m = i; return m; };
  let rounds = 0;
  real.forEach(([, off], r) => {
    const stop = r + 1 < real.length ? real[r + 1][0] - 1 : frames.length - 1;
    let up = off + 1;
    while (up <= stop && !info[up].stand) up++;
    if (up > stop) return; // never stood up, so not a full round
    rounds++;
    let done = up;
    for (let i = up; i <= stop; i++) if (info[i].stand) done = i;
    moments.lift.push(moment(rounds, off, most(off, up, (i) => -info[i].knee), up));
    const top = most(up, done, (i) => info[i].hand);
    if (info[top].hand > -0.75) {
      // The raise starts at the last moment the hands were still low.
      let start = top; while (start > up && info[start].hand > -0.85) start--;
      let end = top; while (end < done && info[end].hand > -0.85) end++;
      moments.raise.push(moment(rounds, start, top, end));
      const settled = Math.min(top, Math.max(up, start));
      moments.stand.push(moment(rounds, up, most(up, Math.max(up, settled), (i) => info[i].up), done));
    } else moments.stand.push(moment(rounds, up, most(up, done, (i) => info[i].up), done));
  });
  if (rounds < 2) return no(rounds ? 'I only found one round' : "I couldn't find a full round", 'Film at least two full rounds: push-up, stand up with the weights, then raise.');
  return { ok: true, view: 'side', reps: rounds, avgRepSeconds: (times[times.length - 1] - times[0]) / rounds, ...judge(raw, def, 'side', moments, frames, body, avoid, clip) };
}

export function analyzeClip(raw: RawClip, form: FormId, avoid: string[] = [], clip = 0): ClipOutcome {
  const def = FORMS[form];
  const frames = toFrames(raw);
  const length = frames.length ? frames[frames.length - 1].t - frames[0].t : 0;
  if (length < 3) return no('That clip is too short', def.mode === 'hold' ? 'Film the whole hold, then try again.' : 'Film at least three reps, then try again.');

  const seenShare = (j: keyof typeof NAMES) => frames.filter(({ p }) => mid(p, j)).length / frames.length;
  if (seenShare('Hip') < 0.4) return no("I couldn't find you clearly", 'Use brighter light, wear something that stands out from the background, and keep other people out of the shot.');
  const missing = def.needs.find((j) => seenShare(j) < 0.55);
  if (missing) return no(`I couldn't see your ${NAMES[missing]}`, `Move the phone so your ${NAMES[missing]} stay in the picture the whole time.`);
  if (def.mode === 'hold') return analyzeHold(raw, def, frames, avoid, clip);
  if (def.mode === 'combo') return analyzeCombo(raw, def, frames, avoid, clip);

  const wrong = () => no(`This doesn't look like a ${def.name.toLowerCase()}`, 'Check that you picked the right exercise and that the video is the right way up.');
  const rough = measure(frames, def);
  const placed = def.gate ? frames.map((f) => (def.gate!(f.p, rough) ? f : null)) : frames;
  if (placed.filter((f) => f).length < Math.max(20, def.gate ? frames.length * 0.25 : 0)) return wrong();
  const inSet = duringSet(placed, def);
  const used = inSet.filter((f): f is Frame => f !== null);
  if (used.length < 20) return no("I couldn't follow your movement", 'Prop the phone somewhere steady and stay in one spot during the set.');
  const body = measure(used, def);
  const flat = median(defined(used.map(({ p }) => { const s = mid(p, 'Sho'); const h = mid(p, 'Hip'); return s && h ? Math.abs(s.y - h.y) / body.torso : null; })));
  const [least, most] = def.flat ?? (def.floor ? [0, 0.8] : [0.35, 9]);
  if (flat > most || flat < least) return wrong();
  // On her feet or hanging, the hips are well above the ankles. On the floor or a bench they are not.
  const height = defined(used.map(({ p }) => { const h = mid(p, 'Hip'); const a = mid(p, 'Ank'); return h && a ? (h.y - a.y) / body.torso : null; }));
  if (!def.floor && !def.flat && height.length > used.length * 0.5 && median(height) < 0.6) return wrong();
  const view = findView(used, body.torso, def.floor);
  if (!def.checks.some((c) => !TIMING.includes(c.id) && c.views.includes(view))) return no("I can't judge this from that angle", def.filming);

  const reps = findReps(inSet, frames.map((f) => f.t), def, body);
  if (reps.length < 2) return no(reps.length ? 'I only found one rep' : "I couldn't find any reps", 'Film at least three full reps, pausing briefly between each one.');
  const poses = (a: number, b: number) => inSet.slice(a, b + 1).flatMap((f) => (f ? [f.p] : []));
  if (def.real && reps.filter((r) => def.real!({ low: inSet[r.low]!.p, top: inSet[r.peak]!.p, during: poses(r.start, r.end), body, arm: r.working })).length < reps.length / 2) return wrong();
  return { ok: true, view, reps: reps.length, avgRepSeconds: median(reps.map((r) => r.seconds)), ...judge(raw, def, view, { main: reps }, inSet, body, avoid, clip) };
}

/** Joins one or two camera angles. A clear correction from either angle is kept. */
export function combine(form: FormId, clips: ClipResult[], id: string, date: string): Analysis {
  const rank: Record<Status, number> = { good: 0, near: 1, fix: 2 };
  const checks: CheckResult[] = [];
  for (const c of clips.flatMap((r) => r.checks)) {
    const i = checks.findIndex((o) => o.id === c.id);
    if (i < 0) checks.push(c);
    else if (rank[c.status] > rank[checks[i].status]) checks[i] = c;
  }
  const order = FORMS[form].checks.map((c) => c.id);
  checks.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const unseen = clips[0].unseen.filter((u) => !checks.some((c) => c.id === u.id));
  return {
    id, date, form, engine: ENGINE_VERSION, views: clips.map((c) => c.view),
    reps: clips[0].reps, ...(clips[0].hold ? { hold: clips[0].hold, ...(clips[0].trace ? { trace: clips[0].trace } : {}) } : {}), avgRepSeconds: clips[0].avgRepSeconds, checks, unseen, stills: clips.flatMap((c) => c.stills),
  };
}
export type { Pose };
