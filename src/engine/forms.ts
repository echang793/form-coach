import { aboveLine, angle, clamp, deg, mid, quantile } from './geometry';
import { FormId, Pose, Pt, Status, View } from './types';

/** Body lengths measured from this clip, so distance from the phone does not matter. */
export type Body = { torso: number; leg: number; thigh: number; arm: number; upper: number; fore: number;
  /** The arm whose elbow travels most in this clip. Only needed when the other hand rests on something. */
  busy: 'l' | 'r' };
export type Rep = { n: number; start: number; peak: number; end: number;
  /** The most relaxed frame before this rep. */
  low: number; tPeak: number; down: number; up: number; hold: number; seconds: number; planted: 'l' | 'r'; working: 'l' | 'r' };
/** `during` holds every pose from the start to the end of the rep. */
type Ctx = { pose: Pose; body: Body; rep: Rep; during: Pose[] };
export type Part = 'main' | 'pushup' | 'lift' | 'stand' | 'raise';

export type Check = {
  id: string; label: string; views: View[];
  /** Which part of a combo this belongs to. */
  part?: Part;
  /** Judge the bottom of the rep instead of the hardest point. */
  at?: 'low';
  /** Value for one rep, or null when the joints needed were hidden. */
  value: (c: Ctx) => number | null;
  /** `near` is a grey zone: shown as "close", never as a correction. */
  judge: (v: number) => Status;
  show: (v: number) => string;
  good: string; cue: string; why: string;
  /** Movements to avoid that switch this correction off. */
  skipIf?: string[];
};
export type FormDef = {
  id: FormId; name: string; floor: boolean; bestView: View; filming: string; limits: string;
  /** Movement signal: about 0 at rest and larger with effort. */
  signal: (p: Pose, b: Body) => number | null;
  mode?: 'hold' | 'combo';
  /** For holds that aren't planks: true while she is in position. */
  holding?: (p: Pose, b: Body) => boolean;
  /** Extra test for "she is in position", such as hands on the bar. */
  gate?: (p: Pose, b: Body) => boolean;
  /** Which arm did this rep. The one with the higher forearm unless the exercise says otherwise. */
  arm?: (p: Pose, b: Body) => 'l' | 'r';
  /** True when a rep really is this exercise. If most reps fail, the clip is refused instead of scored. */
  real?: (x: { low: Pose; top: Pose; during: Pose[]; body: Body; arm: 'l' | 'r' }) => boolean;
  /** Allowed height of the shoulders above the hips, as a share of the torso. */
  flat?: [number, number];
  clip?: string; seconds?: number;
  minRange: number;
  /** Joints that stay put during a set. Used to ignore walking to and from the phone. */
  anchor: (p: Pose) => Pt | null;
  needs: ('Sho' | 'Elb' | 'Wri' | 'Hip' | 'Kne' | 'Ank')[];
  checks: Check[];
  easier: string; harder: string;
};

const ALL: View[] = ['side', 'angled', 'front'];
const over = (near: number, bad: number) => (v: number): Status => (v > bad ? 'fix' : v > near ? 'near' : 'good');
const under = (near: number, bad: number) => (v: number): Status => (v < bad ? 'fix' : v < near ? 'near' : 'good');
const secs = (v: number) => `${v.toFixed(1)} s`;

const lean = ({ pose, body }: Ctx) => {
  const s = mid(pose, 'Sho'); const h = mid(pose, 'Hip');
  return s && h ? deg(Math.acos(clamp((s.y - h.y) / body.torso, -1, 1))) : null;
};
/** Thigh angle: 0 is parallel to the floor, positive is above parallel. */
const thighAngle = (hip: Pt | null, knee: Pt | null, body: Body) =>
  hip && knee ? deg(Math.asin(clamp((hip.y - knee.y) / body.thigh, -1, 1))) : null;
const showDepth = (v: number) => (Math.abs(v) < 5 ? 'About parallel' : `${Math.round(Math.abs(v))}° ${v > 0 ? 'above' : 'below'} parallel`);

const lowering = (near: number, bad: number): Check => ({
  id: 'tempo', label: 'Lowering speed', views: ALL,
  value: ({ rep }) => rep.down, judge: under(near, bad), show: secs,
  good: 'You controlled the way down.',
  cue: 'Slow the lowering. Count "one, two" on the way down.',
  why: 'A controlled lowering makes the muscles work and keeps your position steady.',
});

const lowestAnkle = (p: Pose) => {
  if (p.lAnk && p.rAnk) return p.lAnk.y < p.rAnk.y ? p.lAnk : p.rAnk;
  return p.lAnk ?? p.rAnk;
};

type Side = 'l' | 'r';
/** Forearm height: -1 hangs straight down, 0 is level, +1 points straight up. Reads the same from any angle. */
const forearm = (p: Pose, side: Side, b: Body) => {
  const e = p[`${side}Elb`]; const w = p[`${side}Wri`];
  return e && w ? clamp((w.y - e.y) / b.fore, -1, 1) : null;
};
export const workingArm = (p: Pose, b: Body): Side => ((forearm(p, 'l', b) ?? -9) >= (forearm(p, 'r', b) ?? -9) ? 'l' : 'r');
/** Forward or backward tilt of the torso in degrees, with a sign. */
const tilt = (p: Pose) => { const s = mid(p, 'Sho'); const h = mid(p, 'Hip'); return s && h ? deg(Math.atan2(s.x - h.x, s.y - h.y)) : null; };
const spread = (v: (number | null)[]) => { const n = v.filter((x) => x !== null); return n.length > 2 ? quantile(n, 0.95) - quantile(n, 0.05) : null; };
/** The far end of the body line: the knees in a knee plank, otherwise the feet. When her hips sag her knees drop too, but her legs stay straight. */
export const plankEnd = (p: Pose) => { const h = mid(p, 'Hip'); const k = mid(p, 'Kne'); const a = mid(p, 'Ank'); return a && k ? (k.y <= a.y && (!h || angle(h, k, a) < 165) ? k : a) : a ?? k; };
export const hipLine = (p: Pose) => { const s = mid(p, 'Sho'); const h = mid(p, 'Hip'); const e = plankEnd(p); return s && h && e ? aboveLine(h, s, e) : null; };
/** How far a joint travels up and down in one rep, as a share of the torso. */
const travel = (during: Pose[], j: 'Sho' | 'Hip', b: Body) => (spread(during.map((p) => mid(p, j)?.y ?? null)) ?? 0) / b.torso;
/** Upper arm height in degrees: -90 hangs straight down, 0 is level with the shoulder, 90 points up. Reads the same from any angle. */
const upperArm = (p: Pose, side: Side, b: Body) => { const s = p[`${side}Sho`]; const e = p[`${side}Elb`]; return s && e ? deg(Math.asin(clamp((e.y - s.y) / b.upper, -1, 1))) : null; };
/** Hand height above the shoulder as a share of the arm: 1 is straight up.
 * If she never straightens her arms the clip makes them look short, so they are never taken as shorter than a real arm. */
const hand = (p: Pose, side: Side, b: Body) => { const s = p[`${side}Sho`]; const w = p[`${side}Wri`]; return s && w ? (w.y - s.y) / Math.max(b.arm, 0.92 * b.torso) : null; };
const higher = (f: (p: Pose, side: Side, b: Body) => number | null) => (p: Pose, b: Body): Side => ((f(p, 'l', b) ?? -999) >= (f(p, 'r', b) ?? -999) ? 'l' : 'r');
const best = (f: (p: Pose, side: Side, b: Body) => number | null, p: Pose, b: Body) => { const v = [f(p, 'l', b), f(p, 'r', b)].filter((x) => x !== null); return v.length ? Math.max(...v) : null; };
/** Shoulders above feet, as a share of the torso. Tells a bridge on the floor from a thrust on a bench. */
const raised = (p: Pose, b: Body) => { const s = mid(p, 'Sho'); const a = mid(p, 'Ank'); return s && a ? (s.y - a.y) / b.torso : null; };
const kneesBent = (p: Pose) => { const h = mid(p, 'Hip'); const k = mid(p, 'Kne'); const a = mid(p, 'Ank'); return !h || !k || !a || angle(h, k, a) < 145; };
/** The elbow nearest the floor, and the shoulder above it. In a side plank the other arm is in the air. */
export const propped = (p: Pose): { s: Pt; e: Pt; w: Pt | null } | null => {
  const side: Side = (p.lElb?.y ?? 9) <= (p.rElb?.y ?? 9) ? 'l' : 'r'; const s = p[`${side}Sho`]; const e = p[`${side}Elb`]; return s && e ? { s, e, w: p[`${side}Wri`] } : null;
};
const letDown = (near: number, bad: number, cue: string, why: string): Check => ({ id: 'release', label: 'Lowering speed', views: ALL, value: ({ rep }) => rep.up, judge: under(near, bad), show: secs, good: 'You controlled the way down.', cue, why });
const pushupLine = (p: Pose) => { const s = mid(p, 'Sho'); const h = mid(p, 'Hip'); const k = mid(p, 'Kne'); return s && h && k ? aboveLine(h, s, k) : null; };

export const FORMS: Record<FormId, FormDef> = {
  plank: {
    id: 'plank', name: 'Plank', floor: true, bestView: 'side', mode: 'hold', seconds: 180,
    filming: 'Put the phone low and directly beside you, far enough back to see you from head to feet.',
    clip: 'Film the whole hold, up to three minutes. Forearms or straight arms both work.',
    limits: 'Lower-back arching and breathing are not checked.',
    needs: ['Sho', 'Hip', 'Kne'], minRange: 0, anchor: (p) => mid(p, 'Sho'), signal: () => null,
    checks: [
      {
        id: 'sag', label: 'Hips sagging', views: ['side'],
        value: ({ pose }) => { const v = hipLine(pose); return v === null ? null : -v; },
        // On real people the hip joint sits a little above the line in a good plank, and a full sag only reaches about 0.08.
        judge: over(0.02, 0.04), show: (v) => (v > 0.02 ? 'Hips below the line' : 'Hips held up'),
        good: 'Your hips stayed up.',
        cue: 'Squeeze your glutes and pull your ribs toward your hips. End the hold when your hips drop.',
        why: 'Once your hips sag, your lower back takes over from your abs. A shorter, solid hold is worth more.',
      },
      {
        id: 'pike', label: 'Hips too high', views: ['side'], value: ({ pose }) => hipLine(pose),
        judge: over(0.08, 0.12), show: (v) => (v > 0.08 ? 'Hips above the line' : 'Hips not too high'),
        good: 'Your body stayed in line.',
        cue: 'Lower your hips until shoulders, hips and feet make one straight line.',
        why: 'High hips make the plank easier and take work away from your abs.',
      },
      {
        id: 'stack', label: 'Shoulder position', views: ['side'],
        value: ({ pose, body }) => {
          const s = mid(pose, 'Sho'); const e = mid(pose, 'Elb'); const w = mid(pose, 'Wri');
          if (!s || !e) return null;
          const base = w && e.y - w.y > 0.5 * body.fore ? w : e; // straight arms use the hands
          return Math.abs(s.x - base.x) / body.torso;
        },
        judge: over(0.28, 0.4), show: (v) => (v > 0.28 ? 'Shoulders not over your support' : 'Shoulders stacked'),
        good: 'Your shoulders stayed stacked.',
        cue: 'Shift until your shoulders are right above your elbows, or your hands if your arms are straight.',
        why: 'Stacked shoulders let you hold longer with less strain.',
      },
    ],
    easier: 'knee-plank', harder: 'side-plank',
  },
  pullup: {
    id: 'pullup', name: 'Pull-up', floor: false, bestView: 'angled',
    filming: 'Put the phone at chest height on a front or back diagonal. Your hands on the bar and your hips must stay in the picture.',
    limits: 'Shoulder blade position is not checked. Band or machine assistance is fine.',
    needs: ['Sho', 'Elb', 'Wri', 'Hip'], minRange: 0.25,
    anchor: (p) => mid(p, 'Wri'),
    gate: (p, b) => { const s = mid(p, 'Sho'); const w = mid(p, 'Wri'); return !!s && !!w && w.y > s.y - 0.15 * b.torso; },
    signal: (p, b) => { const s = mid(p, 'Sho'); const w = mid(p, 'Wri'); return s && w ? 1 - (w.y - s.y) / b.arm : null; },
    real: ({ during, body }) => travel(during, 'Hip', body) > 0.15, // in an overhead press the hands move and the body does not
    checks: [
      {
        id: 'top', label: 'Height at the top', views: ALL,
        value: ({ pose, body }) => { const s = mid(pose, 'Sho'); const w = mid(pose, 'Wri'); return s && w ? (w.y - s.y) / body.arm : null; },
        judge: over(0.47, 0.57), show: (v) => (v <= 0.47 ? 'About chin over the bar' : v <= 0.57 ? 'Just short of the bar' : 'Well short of the bar'),
        good: 'You pulled all the way up.',
        cue: 'Drive your elbows down to your ribs until your chin clears the bar. Use a band if you need one.',
        why: 'Full reps with a little help build more strength than partial ones.',
      },
      {
        id: 'hang', label: 'Straight arms at the bottom', views: ALL, at: 'low',
        value: ({ pose }) => {
          const a = pose.lSho && pose.lElb && pose.lWri ? angle(pose.lSho, pose.lElb, pose.lWri) : null;
          const b = pose.rSho && pose.rElb && pose.rWri ? angle(pose.rSho, pose.rElb, pose.rWri) : null;
          return a !== null && b !== null ? Math.max(a, b) : a ?? b;
        },
        judge: under(150, 136), show: (v) => (v >= 150 ? 'Arms straight' : `Elbows still bent about ${Math.round(180 - v)}°`),
        good: 'You started each rep from a full hang.',
        cue: 'Lower until your arms are straight before you pull again.',
        why: 'The bottom of the pull-up is where you build strength to start each rep.',
      },
      {
        id: 'swing', label: 'Body swing', views: ['side', 'angled'],
        value: ({ during, body }) => { const v = spread(during.map((p) => mid(p, 'Hip')?.x ?? null)); return v === null ? null : v / body.torso; },
        judge: over(0.35, 0.5), show: (v) => (v > 0.35 ? 'Hips swinging' : 'Body steady'),
        good: 'You kept your body still.',
        cue: 'Cross your ankles, squeeze your legs together and stop the swing before the next rep.',
        why: 'Swinging lets momentum do work your back should be doing.',
      },
      {
        id: 'release', label: 'Lowering speed', views: ALL, value: ({ rep }) => rep.up, judge: under(0.9, 0.6), show: secs,
        good: 'You controlled the way down.',
        cue: 'Take two slow counts to lower yourself. Do not drop.',
        why: 'Slow lowering is one of the fastest ways to get stronger at pull-ups.',
      },
    ],
    easier: 'slow-negative', harder: 'pullup',
  },
  kneeRaise: {
    id: 'kneeRaise', name: "Captain's chair leg raise", floor: false, bestView: 'angled',
    filming: 'Put the phone at hip height on a front diagonal, so the arm pads do not hide your hips and knees.',
    clip: 'One clip with at least three reps is enough. Bent or straight legs both work.',
    limits: 'Lower-back rounding against the pad is not checked.',
    needs: ['Sho', 'Hip', 'Kne'], minRange: 0.3,
    anchor: (p) => mid(p, 'Sho'),
    signal: (p, b) => { const h = mid(p, 'Hip'); const k = mid(p, 'Kne'); return h && k ? 1 - (h.y - k.y) / b.thigh : null; },
    checks: [
      {
        id: 'raiseHeight', label: 'Leg height', views: ALL,
        value: ({ pose, body }) => thighAngle(mid(pose, 'Hip'), mid(pose, 'Kne'), body),
        judge: over(15, 25), show: (v) => (Math.abs(v) < 6 ? 'Thighs about level' : `Thighs ${Math.round(Math.abs(v))}° ${v > 0 ? 'below' : 'above'} level`),
        good: 'You brought your legs all the way up.',
        cue: 'Lift until your thighs are at least level. Bend your knees more if that is hard.',
        why: 'The top of the raise is where your abs work hardest.',
      },
      {
        id: 'reset', label: 'Full lowering', views: ALL, at: 'low',
        value: ({ pose, body }) => thighAngle(mid(pose, 'Hip'), mid(pose, 'Kne'), body),
        judge: under(62, 50), show: (v) => (v >= 62 ? 'Legs all the way down' : 'Legs stopped early'),
        good: 'You lowered your legs all the way.',
        cue: 'Lower your legs all the way and pause before the next rep.',
        why: 'A full reset stops you bouncing from rep to rep.',
      },
      {
        id: 'release', label: 'Lowering speed', views: ALL, value: ({ rep }) => rep.up, judge: under(0.8, 0.55), show: secs,
        good: 'You controlled the way down.',
        cue: 'Take two slow counts to lower your legs. Do not let them drop.',
        why: 'Dropping your legs starts a swing and skips half of the ab work.',
      },
    ],
    easier: 'dead-bug', harder: 'straight-leg-raise',
  },
  curl: {
    id: 'curl', name: 'Bicep curl', floor: false, bestView: 'side',
    filming: 'Put the phone beside you at about waist height. If you alternate arms, turn slightly toward the phone so it can see both.',
    limits: 'Wrist position is not checked. From the side, the far arm may be hidden and not counted.',
    needs: ['Sho', 'Elb', 'Wri', 'Hip'], minRange: 0.3,
    anchor: (p) => mid(p, 'Hip'),
    signal: (p, b) => { const v = [forearm(p, 'l', b), forearm(p, 'r', b)].filter((x) => x !== null); return v.length ? (Math.max(...v) + 1) / 2 : null; },
    real: ({ top, body, arm }) => (upperArm(top, arm, body) ?? -90) < -20, // a lateral raise lifts the whole arm
    checks: [
      {
        id: 'sway', label: 'Body swing', views: ['side', 'angled'], value: ({ during }) => spread(during.map(tilt)),
        judge: over(10, 15), show: (v) => `Torso moved ${Math.round(v)}°`,
        good: 'You kept your body still.',
        cue: 'Stand tall and still. If you have to rock to lift it, use a lighter weight.',
        why: 'Rocking moves the work from your biceps to your lower back.',
      },
      {
        id: 'elbow', label: 'Elbows by your sides', views: ALL,
        value: ({ pose, body, rep }) => { const s = pose[`${rep.working}Sho`]; const e = pose[`${rep.working}Elb`]; return s && e ? deg(Math.acos(clamp((s.y - e.y) / body.upper, -1, 1))) : null; },
        judge: over(33, 43), show: (v) => (v > 33 ? `Elbows drifted about ${Math.round(v)}°` : 'Elbows stayed in place'),
        good: 'Your elbows stayed by your sides.',
        cue: 'Pin your elbows to your ribs and move only your forearms.',
        why: 'When your elbows drift forward, your shoulders take over.',
      },
      {
        id: 'curlTop', label: 'Curl height', views: ALL, value: ({ pose, body, rep }) => forearm(pose, rep.working, body),
        judge: under(0.42, 0.25), show: (v) => (v >= 0.42 ? 'Full curl' : 'Stopped partway up'),
        good: 'You curled all the way up.',
        cue: 'Bring the weight up toward your shoulder and squeeze for a moment.',
        why: 'A full curl works your biceps through their whole range.',
      },
      {
        id: 'curlLow', label: 'Straight arms at the bottom', views: ALL, at: 'low', value: ({ pose, body, rep }) => forearm(pose, rep.working, body),
        judge: over(-0.85, -0.72), show: (v) => (v <= -0.85 ? 'Arms straight' : 'Arms still bent'),
        good: 'You lowered all the way.',
        cue: 'Lower until your arm is straight before the next curl.',
        why: 'Stopping early skips the part where your biceps are stretched.',
      },
      {
        id: 'release', label: 'Lowering speed', views: ALL, value: ({ rep }) => rep.up, judge: under(0.8, 0.55), show: secs,
        good: 'You controlled the way down.',
        cue: 'Take two slow counts to lower the weight.',
        why: 'The lowering half builds as much strength as the lift.',
      },
    ],
    easier: 'curl', harder: 'curl',
  },
  complex: {
    id: 'complex', name: 'Push-up, deadlift, overhead combo', floor: false, bestView: 'side', mode: 'combo', seconds: 120,
    filming: 'Put the phone directly beside you at about knee height, far enough back to see you stretched out on the floor and standing with your hands overhead.',
    clip: 'Film at least two full rounds, up to two minutes.',
    limits: 'Back rounding is NOT checked, and it matters most when you lift the dumbbells off the floor. Keep them light until someone has watched your back in person.',
    needs: ['Sho', 'Elb', 'Wri', 'Hip', 'Kne'], minRange: 0.15, anchor: () => null, signal: () => null,
    checks: [
      {
        id: 'sag', label: 'Hips sagging in push-ups', part: 'pushup', views: ['side'], value: ({ pose }) => { const v = pushupLine(pose); return v === null ? null : -v; },
        judge: over(0.06, 0.09), show: (v) => (v > 0.06 ? 'Hips below the line' : 'Hips held up'),
        good: 'Your hips stayed up in the push-ups.',
        cue: 'Squeeze your glutes before each push-up. Drop to your knees when your hips start to sag.',
        why: 'Sagging hips load your lower back, which still has to do the deadlift.',
      },
      {
        id: 'depth', label: 'Push-up depth', part: 'pushup', views: ['side'],
        value: ({ pose, body }) => { const s = mid(pose, 'Sho'); const w = mid(pose, 'Wri'); return s && w ? (s.y - w.y) / body.arm : null; },
        judge: over(0.58, 0.66), show: (v) => (v <= 0.58 ? 'Full range' : v <= 0.66 ? 'Nearly full range' : 'Partial range'),
        good: 'Your push-ups used a full range.',
        cue: 'Lower until your elbows bend to about a right angle before you push up.',
        why: 'Rushing into the next move often cuts the push-up short.',
      },
      {
        id: 'close', label: 'Weights close in the deadlift', part: 'lift', views: ['side'],
        value: ({ pose, body }) => { const w = mid(pose, 'Wri'); const k = mid(pose, 'Kne'); return w && k ? Math.abs(w.x - k.x) / body.torso : null; },
        judge: over(0.45, 0.6), show: (v) => (v > 0.45 ? 'Weights far from your legs' : 'Weights close to your legs'),
        good: 'You kept the weights close as you stood up.',
        cue: 'Step your feet in close to the dumbbells, then keep them brushing your legs as you stand.',
        why: 'The further the weights are from you, the harder your lower back works.',
      },
      {
        id: 'tall', label: 'Standing tall', part: 'stand', views: ['side'], value: ({ pose }) => { const v = tilt(pose); return v === null ? null : Math.abs(v); },
        judge: over(13, 20), show: (v) => (v > 13 ? `Still leaning ${Math.round(v)}°` : 'Fully upright'),
        good: 'You stood all the way up before the raise.',
        cue: 'Finish the deadlift first. Stand tall and squeeze your glutes, then start the raise.',
        why: 'Raising the weights while bent over adds strain to your back.',
      },
      {
        id: 'raiseTop', label: 'Raise height', part: 'raise', views: ['side'],
        value: ({ pose, body }) => { const s = mid(pose, 'Sho'); const w = mid(pose, 'Wri'); return s && w ? deg(Math.asin(clamp((w.y - s.y) / body.arm, -1, 1))) : null; },
        judge: under(60, 48), show: (v) => (v >= 60 ? 'Fully overhead' : v >= 48 ? 'Just short of overhead' : v >= 20 ? 'Partway overhead' : v >= -18 ? 'About shoulder height' : 'Below shoulder height'),
        good: 'You finished with the weights fully overhead.',
        cue: 'Finish with straight arms and the weights above your shoulders. Use lighter dumbbells if you cannot get there without leaning back.',
        why: 'The overhead part is usually the weakest, so it decides how heavy the combo should be.',
      },
      {
        id: 'sway', label: 'Body swing in the raise', part: 'raise', views: ['side'], value: ({ during }) => spread(during.map(tilt)),
        judge: over(11, 16), show: (v) => `Torso moved ${Math.round(v)}°`,
        good: 'You raised the weights without swinging.',
        cue: 'Pause after you stand up. Squeeze your glutes, keep your ribs down, then lift without leaning back.',
        why: 'Leaning back to get the weights overhead puts the load on your lower back.',
      },
    ],
    easier: 'complex-knees', harder: 'complex',
  },
  squat: {
    id: 'squat', name: 'Squat', floor: false, bestView: 'angled',
    filming: 'Put the phone at about knee-to-hip height, halfway between in front of you and beside you.',
    limits: 'Heel lift and lower-back rounding are not checked.',
    needs: ['Sho', 'Hip', 'Kne', 'Ank'], minRange: 0.18,
    anchor: (p) => mid(p, 'Ank'),
    signal: (p, b) => { const h = mid(p, 'Hip'); const a = mid(p, 'Ank'); return h && a ? 1 - (h.y - a.y) / b.leg : null; },
    checks: [
      {
        id: 'depth', label: 'Depth', views: ALL, skipIf: ['deepKnee'],
        value: ({ pose, body }) => thighAngle(mid(pose, 'Hip'), mid(pose, 'Kne'), body),
        judge: over(17, 25), show: showDepth,
        good: 'You reached good depth.',
        cue: 'Sit a little lower, as if reaching for a low chair. Stop before anything pinches.',
        why: 'More range trains your glutes and thighs through more of the movement.',
      },
      {
        id: 'knees', label: 'Knee tracking', views: ['front', 'angled'],
        value: ({ pose: { lKne, rKne, lAnk, rAnk } }) => {
          if (!lKne || !rKne || !lAnk || !rAnk) return null;
          const feet = lAnk.x - rAnk.x;
          return Math.abs(feet) < 0.03 ? null : (lKne.x - rKne.x) / feet;
        },
        judge: under(0.85, 0.72), show: (v) => `Knees ${Math.round(clamp(v, 0, 3) * 100)}% as wide as feet`,
        good: 'Your knees stayed in line with your feet.',
        cue: 'Push your knees out over your middle toes as you stand up.',
        why: 'Keeping knees over feet spreads the work evenly through your legs.',
      },
      {
        id: 'lean', label: 'Torso lean', views: ['side', 'angled'], value: lean,
        judge: over(48, 56), show: (v) => `${Math.round(v)}° forward`,
        good: 'Your chest stayed up.',
        cue: 'Keep your chest up. Holding a light weight at your chest can help.',
        why: 'Folding forward moves the work from your legs to your back.',
      },
      lowering(0.8, 0.6),
    ],
    easier: 'box-squat', harder: 'goblet-squat',
  },
  lunge: {
    id: 'lunge', name: 'Reverse lunge', floor: false, bestView: 'side',
    filming: 'Put the phone beside you at about knee-to-hip height. Your whole body should stay in the picture when you step back.',
    limits: 'Balance and foot pressure are not checked.',
    needs: ['Sho', 'Hip', 'Kne', 'Ank'], minRange: 0.13,
    anchor: (p) => mid(p, 'Hip'),
    signal: (p, b) => { const h = mid(p, 'Hip'); const a = lowestAnkle(p); return h && a ? 1 - (h.y - a.y) / b.leg : null; },
    checks: [
      {
        id: 'depth', label: 'Depth', views: ALL, skipIf: ['deepKnee'],
        value: ({ pose, body, rep }) => thighAngle(mid(pose, 'Hip'), pose[`${rep.planted}Kne`], body),
        judge: over(24, 32), show: showDepth,
        good: 'You lowered through a full range.',
        cue: 'Lower your back knee closer to the floor, straight down.',
        why: 'The lower part of the lunge is where your front leg works hardest.',
      },
      {
        id: 'knees', label: 'Front knee tracking', views: ['front'],
        value: ({ pose, rep }) => {
          const knee = pose[`${rep.planted}Kne`]; const ankle = pose[`${rep.planted}Ank`]; const hips = mid(pose, 'Hip');
          if (!knee || !ankle || !hips) return null;
          const shin = Math.abs(knee.y - ankle.y) || 1e-6;
          return ((knee.x - ankle.x) * Math.sign(hips.x - ankle.x)) / shin;
        },
        judge: over(0.2, 0.3), show: (v) => (v > 0.2 ? 'Drifting inward' : 'Over the foot'),
        good: 'Your front knee stayed over your foot.',
        cue: 'Point your front knee over your middle toes the whole way.',
        why: 'A steady knee keeps the work in your thigh and glute.',
      },
      {
        id: 'lean', label: 'Torso lean', views: ['side', 'angled'], value: lean,
        judge: over(32, 40), show: (v) => `${Math.round(v)}° forward`,
        good: 'Your torso stayed steady.',
        cue: 'Stay tall and drop straight down instead of tipping forward.',
        why: 'A steady torso makes balance easier and keeps the work in your front leg.',
      },
      lowering(0.8, 0.55),
    ],
    easier: 'split-squat-hold', harder: 'db-reverse-lunge',
  },
  pushup: {
    id: 'pushup', name: 'Push-up', floor: true, bestView: 'side',
    filming: 'Put the phone low and beside you, far enough back to see you from head to knees. Knee push-ups work too.',
    limits: 'Elbow flare is not checked.',
    needs: ['Sho', 'Elb', 'Wri', 'Hip', 'Kne'], minRange: 0.15,
    real: ({ during, body }) => travel(during, 'Sho', body) > 0.12, // in a row the arm moves and the shoulders do not
    anchor: (p) => mid(p, 'Wri'),
    signal: (p, b) => { const s = mid(p, 'Sho'); const w = mid(p, 'Wri'); return s && w ? 1 - (s.y - w.y) / b.arm : null; },
    checks: [
      {
        id: 'depth', label: 'Depth', views: ['side', 'angled'],
        value: ({ pose, body }) => { const s = mid(pose, 'Sho'); const w = mid(pose, 'Wri'); return s && w ? (s.y - w.y) / body.arm : null; },
        judge: over(0.58, 0.66), show: (v) => (v <= 0.58 ? 'Full range' : v <= 0.66 ? 'Nearly full range' : 'Partial range'),
        good: 'You used a full range.',
        cue: 'Lower until your elbows bend to about a right angle. Raise your hands on a bench if that is too hard.',
        why: 'A full, easier push-up builds more strength than a shallow, harder one.',
      },
      {
        id: 'sag', label: 'Hips sagging', views: ['side'],
        value: ({ pose }) => { const s = mid(pose, 'Sho'); const h = mid(pose, 'Hip'); const k = mid(pose, 'Kne'); return s && h && k ? -aboveLine(h, s, k) : null; },
        judge: over(0.06, 0.09), show: (v) => (v > 0.06 ? 'Hips below the line' : 'Hips held up'),
        good: 'Your hips stayed up.',
        cue: 'Squeeze your glutes and brace your stomach so your body moves as one piece.',
        why: 'Sagging hips put the load on your lower back.',
      },
      {
        id: 'pike', label: 'Hips too high', views: ['side'],
        value: ({ pose }) => { const s = mid(pose, 'Sho'); const h = mid(pose, 'Hip'); const k = mid(pose, 'Kne'); return s && h && k ? aboveLine(h, s, k) : null; },
        judge: over(0.1, 0.15), show: (v) => (v > 0.1 ? 'Hips above the line' : 'Hips not too high'),
        good: 'Your body stayed in line.',
        cue: 'Lower your hips until shoulders, hips and knees make one straight line.',
        why: 'High hips take the work away from your chest and core.',
      },
      lowering(0.65, 0.5),
    ],
    easier: 'incline-pushup', harder: 'tempo-pushup',
  },
  bridge: {
    id: 'bridge', name: 'Glute bridge', floor: true, bestView: 'side',
    filming: 'Put the phone on the floor beside you, far enough back to see your shoulders and knees.',
    limits: 'Lower-back arching is not checked.',
    needs: ['Sho', 'Hip', 'Kne'], minRange: 0.09,
    real: ({ top, body }) => (raised(top, body) ?? 0) < 0.45 && kneesBent(top), // shoulders on a bench is a hip thrust
    anchor: (p) => mid(p, 'Sho'),
    signal: (p, b) => { const s = mid(p, 'Sho'); const h = mid(p, 'Hip'); return s && h ? (h.y - s.y) / b.torso : null; },
    checks: [
      {
        id: 'height', label: 'Hip height', views: ['side'],
        value: ({ pose }) => { const s = mid(pose, 'Sho'); const h = mid(pose, 'Hip'); const k = mid(pose, 'Kne'); return s && h && k ? -aboveLine(h, s, k) : null; },
        judge: over(0.06, 0.095), show: (v) => (v <= 0.06 ? 'Shoulders to knees in line' : 'Hips below the line'),
        good: 'Your hips reached full height.',
        cue: 'Push through your heels until shoulders, hips and knees line up.',
        why: 'The top of the bridge is where your glutes work hardest.',
      },
      {
        id: 'hold', label: 'Pause at the top', views: ['side', 'angled'],
        value: ({ rep }) => rep.hold, judge: under(0.35, 0.2), show: secs,
        good: 'You paused at the top.',
        cue: 'Hold the top and squeeze for one full second.',
        why: 'Pausing stops momentum from doing the work.',
      },
    ],
    easier: 'short-bridge', harder: 'single-leg-bridge',
  },
  rdl: {
    id: 'rdl', name: 'Dumbbell Romanian deadlift', floor: false, bestView: 'side',
    filming: 'Put the phone directly beside you at about hip height.',
    limits: 'Back rounding is NOT checked. Keep the weight light until someone has watched your back position in person.',
    needs: ['Sho', 'Hip', 'Kne', 'Ank'], minRange: 0.28,
    anchor: (p) => mid(p, 'Ank'),
    signal: (p, b) => { const s = mid(p, 'Sho'); const h = mid(p, 'Hip'); return s && h ? deg(Math.acos(clamp((s.y - h.y) / b.torso, -1, 1))) / 90 : null; },
    checks: [
      {
        id: 'hinge', label: 'Hinge depth', views: ['side', 'angled'], value: lean, skipIf: ['hinge'],
        judge: under(50, 42), show: (v) => `${Math.round(v)}° forward`,
        good: 'You hinged through a good range.',
        cue: 'Push your hips further back, like closing a car door behind you.',
        why: 'Reaching the hips back is what loads your hamstrings.',
      },
      {
        id: 'kneeBend', label: 'Knee bend', views: ['side'],
        value: ({ pose }) => { const h = mid(pose, 'Hip'); const k = mid(pose, 'Kne'); const a = mid(pose, 'Ank'); return h && k && a ? 180 - angle(h, k, a) : null; },
        judge: over(42, 52), show: (v) => `${Math.round(v)}° bend`,
        good: 'Your knees stayed soft without turning it into a squat.',
        cue: 'Keep a small, fixed knee bend. Move your hips back, not down.',
        why: 'Too much knee bend turns this into a squat.',
      },
      lowering(0.9, 0.7),
    ],
    easier: 'bodyweight-hinge', harder: 'rdl',
  },
  'db-press': {
    id: 'db-press', name: 'Dumbbell overhead press', floor: false, bestView: 'angled',
    filming: 'Put the phone at chest height on a front diagonal. Leave room above your head, so your hands stay in the picture at the top.',
    clip: 'One clip with at least three reps is enough. Both arms together or one at a time both work.',
    limits: 'Lower-back arching and wrist position are not checked.',
    needs: ['Sho', 'Elb', 'Wri', 'Hip'], minRange: 0.22,
    anchor: (p) => mid(p, 'Hip'),
    // Weights at the shoulders or higher. Lifting them off the floor is not a rep.
    gate: (p, b) => (best(hand, p, b) ?? -9) > -0.25,
    signal: (p, b) => best(hand, p, b), arm: higher(hand),
    // Forearms upright at the top, or it is a raise. Hips steady, or it is a pull-up.
    real: ({ top, during, body, arm }) => travel(during, 'Hip', body) < 0.35 && (forearm(top, arm, body) ?? 0) > 0.5,
    checks: [
      {
        id: 'sway', label: 'Leaning back', views: ['side', 'angled'], value: ({ during }) => spread(during.map(tilt)),
        judge: over(9, 14), show: (v) => `Torso moved ${Math.round(v)}°`,
        good: 'You kept your body still.',
        cue: 'Squeeze your glutes and keep your ribs down. If you still lean back, use a lighter weight.',
        why: 'Leaning back moves the load from your shoulders to your lower back.',
      },
      {
        id: 'pressTop', label: 'Height at the top', views: ALL, value: ({ pose, body, rep }) => hand(pose, rep.working, body),
        // Real people finish between 0.84 and 0.99.
        judge: under(0.8, 0.7), show: (v) => (v >= 0.8 ? 'Arms straight overhead' : v >= 0.7 ? 'Just short of straight' : 'Pressed only partway'),
        good: 'You pressed all the way up.',
        cue: 'Press until your arms are straight and the weights are right above your shoulders.',
        why: 'The last part of the press is where your shoulders learn to hold weight overhead.',
      },
      {
        id: 'pressLow', label: 'Lowering to your shoulders', views: ALL, at: 'low', value: ({ pose, body, rep }) => hand(pose, rep.working, body),
        judge: over(0.55, 0.66), show: (v) => (v <= 0.55 ? 'Weights back to shoulder height' : 'Weights stopped above your shoulders'),
        good: 'You brought the weights all the way back down.',
        cue: 'Lower until the weights are beside your shoulders before the next press.',
        why: 'Half reps skip the part where your shoulders work hardest.',
      },
      letDown(0.8, 0.55, 'Take two slow counts to lower the weights.', 'The lowering half builds as much strength as the lift.'),
    ],
    easier: 'lateral-raise', harder: 'db-press',
  },
  'lateral-raise': {
    id: 'lateral-raise', name: 'Lateral raise', floor: false, bestView: 'angled',
    filming: 'Put the phone at chest height on a front diagonal, far enough back to see both hands with your arms out wide.',
    limits: 'Shrugging is not checked. Keep your shoulders low, away from your ears.',
    needs: ['Sho', 'Elb', 'Wri', 'Hip'], minRange: 0.25,
    anchor: (p) => mid(p, 'Hip'),
    signal: (p, b) => { const v = best(upperArm, p, b); return v === null ? null : Math.sin((v * Math.PI) / 180) + 1; }, arm: higher(upperArm),
    // The arm starts low and does not finish like a curl, with the hand far above the elbow.
    real: ({ low, top, body, arm }) => (upperArm(low, arm, body) ?? 0) < -30 && (forearm(top, arm, body) ?? 0) < 0.85 && (hand(top, arm, body) ?? 0) > -0.75,
    checks: [
      {
        id: 'sway', label: 'Body swing', views: ['side', 'angled'], value: ({ during }) => spread(during.map(tilt)),
        judge: over(9, 14), show: (v) => `Torso moved ${Math.round(v)}°`,
        good: 'You kept your body still.',
        cue: 'Stand tall and still. If you have to swing to lift it, use a lighter weight.',
        why: 'Swinging lets momentum do the work your shoulders should be doing.',
      },
      {
        id: 'armTop', label: 'Arm height', views: ALL, value: ({ pose, body, rep }) => upperArm(pose, rep.working, body),
        judge: under(-16, -28), show: (v) => (Math.abs(v) <= 16 ? 'About shoulder height' : `${Math.round(Math.abs(v))}° ${v > 0 ? 'above' : 'below'} your shoulders`),
        good: 'You lifted your arms to shoulder height.',
        cue: 'Lift until your elbows are level with your shoulders. Use a lighter weight if you cannot get there.',
        why: 'The top of the raise is where the sides of your shoulders work hardest.',
      },
      {
        id: 'armHigh', label: 'Stopping at shoulder height', views: ALL, value: ({ pose, body, rep }) => upperArm(pose, rep.working, body),
        judge: over(24, 36), show: (v) => (v > 24 ? 'Arms well above your shoulders' : 'Arms not too high'),
        good: 'You stopped at the right height.',
        cue: 'Stop when your elbows are level with your shoulders.',
        why: 'Going higher turns it into a shrug, and can pinch the front of your shoulder.',
      },
      {
        id: 'even', label: 'Arms even', views: ['front'],
        value: ({ pose, body }) => { const l = upperArm(pose, 'l', body); const r = upperArm(pose, 'r', body); return l === null || r === null || Math.min(l, r) < -45 ? null : Math.abs(l - r); }, // one arm at a time is fine
        judge: over(16, 25), show: (v) => (v > 16 ? `One arm ${Math.round(v)}° higher` : 'Both arms level'),
        good: 'Both arms went up together.',
        cue: 'Lift both arms at the same speed, and let the weaker side set the height.',
        why: 'Your stronger side can hide a weaker one.',
      },
      letDown(0.8, 0.55, 'Take two slow counts to lower your arms.', 'Lowering slowly is half of the work, and it stops you swinging into the next rep.'),
    ],
    easier: 'lateral-raise', harder: 'db-press',
  },
  'side-plank': {
    id: 'side-plank', name: 'Side plank', floor: true, bestView: 'front', mode: 'hold', seconds: 180,
    filming: 'Put the phone low, facing your chest, far enough back to see you from head to feet.',
    clip: 'Film the whole hold, up to three minutes. Film each side as its own clip. Knees down or feet stacked both work.',
    limits: 'Rolling forward or back is not checked. Keep your chest facing the phone.',
    needs: ['Sho', 'Hip', 'Kne'], minRange: 0, anchor: (p) => mid(p, 'Sho'), signal: () => null,
    checks: [
      {
        id: 'sag', label: 'Hips sagging', views: ['front'],
        value: ({ pose }) => { const v = hipLine(pose); return v === null ? null : -v; },
        // A real person measures about 0 when straight, and only 0.07 with the hip resting on the floor.
        judge: over(0.025, 0.042), show: (v) => (v > 0.025 ? 'Hips below the line' : 'Hips held up'),
        good: 'Your hips stayed up.',
        cue: 'Push the floor away and lift your bottom hip. Drop to your knees if you cannot keep it up.',
        why: 'Once your hips drop, the side of your waist stops working and your shoulder takes the load.',
      },
      {
        id: 'pike', label: 'Hips too high', views: ['front'], value: ({ pose }) => hipLine(pose),
        judge: over(0.09, 0.13), show: (v) => (v > 0.09 ? 'Hips above the line' : 'Hips not too high'),
        good: 'Your body stayed in line.',
        cue: 'Lower your hips until shoulders, hips and feet make one straight line.',
        why: 'High hips make the hold easier and take work away from your waist.',
      },
      {
        id: 'stack', label: 'Shoulder position', views: ['front'],
        value: ({ pose, body }) => {
          const q = propped(pose); if (!q) return null;
          const base = q.w && q.e.y - q.w.y > 0.5 * body.fore ? q.w : q.e; // straight arm uses the hand
          return Math.abs(q.s.x - base.x) / body.torso;
        },
        judge: over(0.25, 0.36), show: (v) => (v > 0.25 ? 'Shoulder not over your elbow' : 'Shoulder stacked'),
        good: 'Your shoulder stayed right above your support.',
        cue: 'Move your elbow until it is right under your shoulder.',
        why: 'A stacked shoulder carries your weight with less strain.',
      },
    ],
    easier: 'knee-plank', harder: 'side-plank',
  },
  'hip-thrust': {
    id: 'hip-thrust', name: 'Dumbbell hip thrust', floor: true, bestView: 'side', flat: [0, 0.9],
    filming: 'Put the phone directly beside you at about bench height, far enough back to see your shoulders and feet.',
    limits: 'Lower-back arching is not checked. Large barbell plates hide your hips from the phone, so film with a dumbbell.',
    needs: ['Sho', 'Hip', 'Kne', 'Ank'], minRange: 0.14,
    anchor: (p) => mid(p, 'Sho'),
    signal: (p, b) => { const s = mid(p, 'Sho'); const h = mid(p, 'Hip'); return s && h ? (h.y - s.y) / b.torso + 1 : null; },
    real: ({ top, body }) => { const s = mid(top, 'Sho'); const k = mid(top, 'Kne'); return (raised(top, body) ?? 0) > 0.35 && kneesBent(top) && !!s && !!k && Math.abs(s.x - k.x) > body.torso; }, // otherwise it is a bridge on the floor
    checks: [
      {
        id: 'height', label: 'Hip height', views: ['side', 'angled'],
        value: ({ pose }) => { const s = mid(pose, 'Sho'); const h = mid(pose, 'Hip'); const k = mid(pose, 'Kne'); return s && h && k ? -aboveLine(h, s, k) : null; },
        judge: over(0.06, 0.095), show: (v) => (v <= 0.06 ? 'Shoulders to knees in line' : 'Hips below the line'),
        good: 'Your hips reached full height.',
        cue: 'Drive through your heels until your body is level from shoulders to knees.',
        why: 'The top of the thrust is where your glutes work hardest.',
      },
      {
        id: 'shins', label: 'Foot position', views: ['side'],
        value: ({ pose }) => { const h = mid(pose, 'Hip'); const k = mid(pose, 'Kne'); const a = mid(pose, 'Ank'); return h && k && a ? deg(Math.atan2((k.x - a.x) * Math.sign(k.x - h.x || 1), k.y - a.y)) : null; },
        judge: (v) => over(15, 24)(Math.abs(v)), show: (v) => (Math.abs(v) <= 15 ? 'Shins upright' : v > 0 ? 'Feet too close to you' : 'Feet too far away'),
        good: 'Your shins were upright at the top.',
        cue: 'Move your feet until your shins are straight up and down at the top.',
        why: 'With your feet too far out your hamstrings take over, and too close shifts the work to your thighs.',
      },
      {
        id: 'hold', label: 'Pause at the top', views: ['side', 'angled'],
        value: ({ rep }) => rep.hold, judge: under(0.35, 0.2), show: secs,
        good: 'You paused at the top.',
        cue: 'Hold the top and squeeze for one full second.',
        why: 'Pausing stops momentum from doing the work.',
      },
      letDown(0.7, 0.5, 'Take two slow counts to lower your hips.', 'Dropping your hips lets you bounce into the next rep.'),
    ],
    easier: 'glute-bridge', harder: 'hip-thrust',
  },
  'db-row': {
    id: 'db-row', name: 'One-arm dumbbell row', floor: false, bestView: 'side', flat: [0, 0.88],
    filming: 'Put the phone directly beside you at about hip height, on the side that holds the dumbbell.',
    clip: 'One clip with at least three reps is enough. Film each arm as its own clip.',
    limits: 'Back rounding and twisting are NOT checked. Keep the weight light until someone has watched your back position in person.',
    needs: ['Sho', 'Elb', 'Wri', 'Hip'], minRange: 0.25,
    anchor: (p) => mid(p, 'Hip'),
    signal: (p, b) => { const v = upperArm(p, b.busy, b); return v === null ? null : Math.sin((v * Math.PI) / 180) + 1; }, arm: (_, b) => b.busy,
    // Bent over, and the hand travels: otherwise it is a raise or a push-up.
    real: ({ low, during, body, arm }) => (lean({ pose: low, body } as Ctx) ?? 0) > 20 && (spread(during.map((p) => p[`${arm}Wri`]?.y ?? null)) ?? 0) > 0.2 * body.torso && (upperArm(low, arm, body) ?? 0) < -35,
    checks: [
      {
        id: 'sway', label: 'Body swing', views: ['side', 'angled'], value: ({ during }) => spread(during.map(tilt)),
        // Real people with good form still move about 9 degrees.
        judge: over(14, 20), show: (v) => `Torso moved ${Math.round(v)}°`,
        good: 'You kept your body still.',
        cue: 'Keep your chest facing the floor and move only your arm. Use a lighter weight if you have to heave it.',
        why: 'Heaving the weight up moves the work from your upper back to your lower back.',
      },
      {
        id: 'rowTop', label: 'Elbow height', views: ['side', 'angled'], value: ({ pose, body, rep }) => upperArm(pose, rep.working, body),
        judge: under(-16, -27), show: (v) => (v >= -16 ? 'Elbow up to your back' : 'Elbow stopped short of your back'),
        good: 'You pulled all the way up.',
        cue: 'Pull your elbow up and back until it is level with your back.',
        why: 'The last part of the pull is where your upper back works hardest.',
      },
      {
        id: 'rowLow', label: 'Straight arm at the bottom', views: ['side', 'angled'], at: 'low',
        value: ({ pose, rep }) => { const s = pose[`${rep.working}Sho`]; const e = pose[`${rep.working}Elb`]; const w = pose[`${rep.working}Wri`]; return s && e && w ? angle(s, e, w) : null; },
        judge: under(148, 134), show: (v) => (v >= 148 ? 'Arm straight' : `Elbow still bent about ${Math.round(180 - v)}°`),
        good: 'You lowered until your arm was straight.',
        cue: 'Lower until your arm is straight before you pull again.',
        why: 'The stretch at the bottom is half of the exercise.',
      },
      {
        id: 'hinge', label: 'Bent over enough', views: ['side', 'angled'], at: 'low', value: lean, skipIf: ['hinge'],
        judge: under(42, 34), show: (v) => `${Math.round(v)}° forward`,
        good: 'You stayed bent over enough.',
        cue: 'Bend further at your hips and rest your free hand on a bench or chair.',
        why: 'Standing too upright turns the row into a shrug.',
      },
      letDown(0.8, 0.55, 'Take two slow counts to lower the weight.', 'The lowering half builds as much strength as the lift.'),
    ],
    easier: 'band-row', harder: 'db-row',
  },
  'wall-sit': {
    id: 'wall-sit', name: 'Wall sit', floor: false, bestView: 'side', mode: 'hold', seconds: 180,
    filming: 'Put the phone directly beside you at about knee height, far enough back to see you from head to feet.',
    clip: 'Film the whole hold, up to three minutes.',
    limits: 'Knees falling inward and hands pushing on your legs are not checked.',
    needs: ['Sho', 'Hip', 'Kne', 'Ank'], minRange: 0, anchor: (p) => mid(p, 'Hip'), signal: () => null,
    // Upright, sitting well below standing height, with the feet out in front of the hips.
    holding: (p, b) => {
      const s = mid(p, 'Sho'); const h = mid(p, 'Hip'); const k = mid(p, 'Kne'); const a = mid(p, 'Ank'); const t = thighAngle(h, k, b); if (!s || !h || !k || !a || t === null) return false;
      return s.y - h.y > 0.8 * b.torso && Math.abs(t) < 52 && k.y - a.y > 0.45 * b.thigh && Math.abs(h.x - a.x) > 0.35 * b.thigh;
    },
    checks: [
      {
        id: 'shins', label: 'Foot position', views: ['side'],
        value: ({ pose }) => { const h = mid(pose, 'Hip'); const k = mid(pose, 'Kne'); const a = mid(pose, 'Ank'); return h && k && a ? deg(Math.atan2((k.x - a.x) * Math.sign(k.x - h.x || 1), k.y - a.y)) : null; },
        judge: (v) => over(12, 20)(Math.abs(v)), show: (v) => (Math.abs(v) <= 12 ? 'Shins upright' : v > 0 ? 'Feet too close to the wall' : 'Feet too far from the wall'),
        good: 'Your knees stayed right above your ankles.',
        cue: 'Move your feet until your knees are right above your ankles.',
        why: 'Feet too close push your knees past your toes and load them more. Feet too far make you slide.',
      },
      {
        id: 'depth', label: 'Sitting too high', views: ['side'], skipIf: ['deepKnee'],
        value: ({ pose, body }) => thighAngle(mid(pose, 'Hip'), mid(pose, 'Kne'), body),
        judge: over(13, 23), show: (v) => (v <= 13 ? 'Low enough' : 'Hips well above your knees'),
        good: 'You sat low enough the whole time.',
        cue: 'Slide down until your thighs are level with the floor. If your knees hurt, stay a little higher.',
        why: 'Level thighs make the front of your legs work hardest. Sliding up makes the hold easier.',
      },
      {
        id: 'low', label: 'Sitting too low', views: ['side'],
        value: ({ pose, body }) => { const v = thighAngle(mid(pose, 'Hip'), mid(pose, 'Kne'), body); return v === null ? null : -v; },
        judge: over(12, 20), show: (v) => (v <= 12 ? 'Not too low' : 'Hips below your knees'),
        good: 'Your hips never dropped below your knees.',
        cue: 'Slide up until your hips are level with your knees.',
        why: 'Below level, your knees bend more than they need to and it is harder to stand back up.',
      },
      {
        id: 'lean', label: 'Back off the wall', views: ['side'], value: lean,
        judge: over(13, 20), show: (v) => (v <= 13 ? 'Back upright' : 'Leaning away from the wall'),
        good: 'Your back stayed upright against the wall.',
        cue: 'Press your back and shoulders flat against the wall.',
        why: 'Leaning forward takes the work out of your legs.',
      },
    ],
    easier: 'box-squat', harder: 'goblet-squat',
  },
};
export const FORM_LIST = Object.values(FORMS);
