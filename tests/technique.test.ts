import { describe, expect, it } from 'vitest';
import { LIBRARY } from '../src/coach/library';
import { LESSONS, lessonFor } from '../src/coach/teach';
import { FORM_LIST } from '../src/engine/forms';
import { Joints, P2, probe } from '../src/ui/figure';
import { drawMove, kindOf, lessonBeats, moveAt, MOVES, pace, repSeconds, wrongFor } from '../src/ui/moves';
import { look } from '../src/ui/theme';

// What a trainer would check, measured on the joints behind every drawn frame.
const c = look('pale', 'light');
const joints = (id: string, e: number): Joints => { probe.joints = null; drawMove(id, e, c); if (!probe.joints) throw new Error(`${id} has no side view`); return probe.joints; };
const dist = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Degrees between two bones at a joint. 180 is straight. */
const angle = (a: P2, b: P2, d: P2) => { const u = [a[0] - b[0], a[1] - b[1]]; const v = [d[0] - b[0], d[1] - b[1]]; return (Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) * 180) / Math.PI; };
/** Degrees away from straight up. */
const tilt = (low: P2, high: P2) => (Math.atan2(high[0] - low[0], low[1] - high[1]) * 180) / Math.PI;
/** How far a point is above the line between two others. */
const above = (p: P2, a: P2, b: P2) => { const t = (p[0] - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t - p[1]; };
const all = (id: string, n = 40, to = 1) => Array.from({ length: n + 1 }, (_, i) => joints(id, (i / n) * to));
const FRONT = ['pullup', 'dead-hang', 'slow-negative', 'towel-row', 'side-steps', 'side-plank', 'lateral-raise', 'arm-circles', 'jumping-jack', 'step-jack', 'band-pullapart'];
const sideMoves = [...LIBRARY.map((e) => e.id), 'squat', 'lunge', 'bridge', 'kneeRaise'].filter((id) => !FRONT.includes(id));
const near = (v: number, want: number, by: number, why: string) => expect(Math.abs(v - want), `${why}: ${v.toFixed(1)}, wanted ${want} within ${by}`).toBeLessThanOrEqual(by);

describe('the body is real', () => {
  it('bones never stretch or shrink, in any exercise', () => {
    for (const id of sideMoves) for (let t = 0; t < repSeconds(id); t += 0.1) {
      const j = joints(id, moveAt(id, t).e); const say = `${id} at ${t.toFixed(1)}s`;
      near(dist(j.sho, j.hip), 96, 1.5, `${say} back`); near(dist(j.hip, j.kne), 88, 1.5, `${say} thigh`); near(dist(j.kne, j.ank), 84, 1.5, `${say} shin`); near(dist(j.hip, j.kne2!), 88, 1.5, `${say} far thigh`); near(dist(j.kne2!, j.ank2!), 84, 1.5, `${say} far shin`);
      if (!['open-book', 'chest-opener'].includes(id)) { near(dist(j.sho, j.elb), 58, 1, `${say} upper arm`); near(dist(j.elb, j.wri), 50, 1, `${say} forearm`); } // these two reach toward the viewer
    }
  });
  it('moves smoothly, with no jumps, all the way round', () => {
    for (const id of sideMoves) { const len = repSeconds(id); let was = joints(id, moveAt(id, 0).e); for (let t = 0.04; t <= len; t += 0.04) { const j = joints(id, moveAt(id, t % len).e); for (const k of ['sho', 'hip', 'kne', 'ank', 'elb', 'wri'] as const) expect(dist(j[k]!, was[k]!), `${id} ${k} at ${t.toFixed(2)}s`).toBeLessThan(kindOf(id) === 'beat' ? 40 : 24); was = j; } }
  }, 30000);
  it('knees and elbows only bend the way they can', () => {
    const cross = (a: P2, b: P2, d: P2) => (b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]);
    for (const id of sideMoves.filter((x) => x !== 'open-book' && x !== 'chest-opener')) for (let t = 0; t < repSeconds(id); t += 0.1) { const j = joints(id, moveAt(id, t).e); expect(cross(j.hip, j.kne, j.ank), `${id} knee at ${t.toFixed(1)}`).toBeGreaterThan(-420); expect(cross(j.sho, j.elb, j.wri), `${id} elbow at ${t.toFixed(1)}`).toBeLessThan(420); }
  });
  it('planted feet and hands stay planted', () => {
    const still = (id: string, k: 'ank' | 'wri', by = 1.5) => { const a = all(id); for (const j of a) expect(dist(j[k], a[0][k]), `${id} ${k}`).toBeLessThan(by); };
    for (const id of ['squat', 'bw-squat', 'box-squat', 'goblet-squat', 'rdl', 'bodyweight-hinge', 'reverse-lunge', 'db-reverse-lunge', 'split-squat-hold', 'curl', 'band-curl', 'db-press', 'glute-bridge', 'single-leg-bridge', 'hip-thrust', 'pushup', 'incline-pushup', 'wall-pushup', 'db-row', 'band-row', 'ankle-rock', 'step-up', 'foot-pullup']) still(id, 'ank');
    for (const id of ['pushup', 'incline-pushup', 'wall-pushup', 'assisted-pullup', 'foot-pullup', 'plank', 'knee-plank', 'cat-cow']) still(id, 'wri', 3);
  });
});

describe('her main exercises', () => {
  it('plank: elbows under shoulders, and one line from shoulders to heels', () => { for (const j of all('plank')) { near(j.elb[0], j.sho[0], 8, 'elbow under shoulder'); near(above(j.hip, j.ank, j.sho), 0, 3, 'hips on the line'); near(angle(j.hip, j.kne, j.ank), 180, 6, 'straight knees'); } });
  it('pull-up: starts with straight arms and ends with the chin over the bar', () => {
    for (const id of ['assisted-pullup', 'foot-pullup']) { const [a, b] = [joints(id, 0), joints(id, 1)]; expect(angle(a.sho, a.elb, a.wri), id).toBeGreaterThan(160); expect(b.sho[1] - b.wri[1], `${id} shoulders close under the bar`).toBeLessThan(28); expect(b.elb[1], 'elbows driven down').toBeGreaterThan(b.sho[1]); for (const j of all(id)) near(tilt(j.hip, j.sho), 2, 4, 'body upright, no swing'); }
  });
  it("captain's chair: back on the pad, elbows under shoulders, thighs to level, no swinging behind", () => {
    for (const id of ['knee-raise', 'straight-leg-raise']) { for (const j of all(id)) { near(tilt(j.hip, j.sho), 0, 3, 'back on the pad'); near(j.elb[0], j.sho[0], 4, 'elbow under shoulder'); expect(j.kne[0], 'legs never swing behind').toBeGreaterThan(j.hip[0]); } const top = joints(id, 1); expect(top.hip[1] - top.kne[1], `${id} thighs level or higher`).toBeGreaterThan(-4); }
  });
  it('curl: elbows pinned, body still, full range', () => { const a = all('curl'); for (const j of a) { near(dist(j.elb, a[0].elb), 0, 2, 'elbow moves'); near(tilt(j.hip, j.sho), 1, 1, 'no leaning'); } expect(angle(a[0].sho, a[0].elb, a[0].wri)).toBeGreaterThan(165); const top = joints('curl', 1); expect(angle(top.sho, top.elb, top.wri)).toBeLessThan(50); });
  it('combo: every part of the round is done properly, and it never skips a step', () => {
    const f = (e: number) => joints('complex', e);
    const [top, low, set, tall, rack, over] = [f(0), f(1), f(6), f(8), f(9), f(10)];
    for (const j of [top, low]) near(above(j.hip, j.ank, j.sho), 0, 4, 'straight body in the push-up'); expect(low.sho[1], 'chest close to the floor').toBeGreaterThan(-62); expect(angle(low.sho, low.elb, low.wri)).toBeLessThan(100);
    near(tilt(set.hip, set.sho), 72, 6, 'flat, low back angle before the lift'); expect(set.hip[1], 'hips between knees and shoulders').toBeGreaterThan(set.sho[1]); expect(angle(set.sho, set.elb, set.wri), 'long arms before the lift').toBeGreaterThan(150); near(set.wri[0], set.ank[0], 24, 'weights beside the feet');
    for (let e = 6; e <= 8; e += 0.05) { const j = f(e); expect(Math.min(Math.abs(j.wri[0] - j.kne[0]), Math.abs(j.wri[0] - j.ank[0]), Math.abs(j.wri[0] - j.hip[0])), `weights close at ${e.toFixed(2)}`).toBeLessThan(38); }
    near(tilt(tall.hip, tall.sho), 1, 2, 'fully tall before the raise'); expect(angle(tall.hip, tall.kne, tall.ank)).toBeGreaterThan(165); expect(rack.wri[1], 'weights at the shoulders').toBeLessThan(rack.sho[1] + 20);
    near(over.wri[0], over.sho[0], 8, 'weights over the shoulders'); expect(angle(over.sho, over.elb, over.wri)).toBeGreaterThan(165); for (let e = 8; e <= 12; e += 0.1) near(tilt(f(e).hip, f(e).sho), 1, 2, 'no leaning back to press');
    const hands = [0, 1, 2, 3, 4, 5, 6].map((e) => f(e).wri); for (const h of hands) near(dist(h, hands[0]), 0, 3, 'weights stay put until the lift');
  });
});

describe('other checked exercises', () => {
  it('squat: thighs to parallel, back and shins at the same angle, weight over the feet', () => { for (const id of ['squat', 'goblet-squat', 'bw-squat']) { const j = joints(id, 1); near(j.hip[1], j.kne[1], 8, `${id} parallel`); near(tilt(j.hip, j.sho), tilt(j.ank, j.kne), 12, `${id} back matches shins`); near(j.sho[0], 8, 22, `${id} balanced over the foot`); } });
  it('Romanian deadlift: hips back, shins upright, soft knees, weights brushing the legs', () => { const b = joints('rdl', 1); near(tilt(b.ank, b.kne), 0, 10, 'shins'); near(180 - angle(b.hip, b.kne, b.ank), 26, 14, 'knee bend'); expect(tilt(b.hip, b.sho)).toBeGreaterThan(65); expect(b.wri[1], 'weights below the knee').toBeGreaterThan(b.kne[1]); for (const j of all('rdl')) { const y = j.wri[1]; const x = y < j.kne[1] ? j.hip[0] + ((j.kne[0] - j.hip[0]) * (y - j.hip[1])) / (j.kne[1] - j.hip[1]) : j.kne[0] + ((j.ank[0] - j.kne[0]) * (y - j.kne[1])) / (j.ank[1] - j.kne[1]); near(j.wri[0] - x, 22, 8, 'gap to the legs'); } });
  it('wall sit: thighs level, shins upright, back flat on the wall, hands off the legs', () => { for (const j of all('wall-sit')) { near(j.hip[1], j.kne[1], 2, 'thighs level'); near(tilt(j.ank, j.kne), 0, 3, 'shins upright'); near(angle(j.hip, j.kne, j.ank), 90, 3, 'knees at a right angle'); near(tilt(j.hip, j.sho), 0, 2, 'back on the wall'); near(j.hip[0] - 26, -114, 4, 'touching the wall'); expect(j.wri[1], 'hands above the thighs').toBeLessThan(j.hip[1] - 30); } });
  it('lunge: both knees near 90, front shin upright, back knee under the hip', () => { for (const id of ['lunge', 'db-reverse-lunge', 'split-squat-hold']) { const j = joints(id, 1); near(angle(j.hip, j.kne, j.ank), 90, 10, `${id} front knee`); near(angle(j.hip, j.kne2!, j.ank2!), 90, 12, `${id} back knee`); near(tilt(j.ank, j.kne), 0, 8, `${id} front shin`); near(j.kne2![0], j.hip[0], 12, `${id} back knee under hip`); expect(j.kne2![1], 'back knee close to the floor').toBeGreaterThan(-24); near(tilt(j.hip, j.sho), 6, 5, `${id} tall`); } });
  it('push-up: straight body, elbows past a right angle, hands under shoulders', () => { for (const id of ['pushup', 'tempo-pushup']) { for (const j of all(id)) { near(above(j.hip, j.ank, j.sho), 0, 3, 'straight body'); near(angle(j.hip, j.kne, j.ank), 180, 4, 'straight knees'); } const [a, b] = [joints(id, 0), joints(id, 1)]; near(a.wri[0], a.sho[0], 8, 'hands under shoulders'); expect(angle(a.sho, a.elb, a.wri)).toBeGreaterThan(155); expect(angle(b.sho, b.elb, b.wri)).toBeLessThan(92); } });
  it('bridges: shins upright and one line from shoulders to knees at the top', () => { for (const id of ['bridge', 'single-leg-bridge']) { const j = joints(id, 1); near(tilt(j.ank, j.kne), 0, 5, `${id} shins`); near(angle(j.sho, j.hip, j.kne), 180, 5, `${id} line`); } const t = joints('hip-thrust', 1); near(tilt(t.ank, t.kne), 0, 5, 'thrust shins'); near(angle(t.sho, t.hip, t.kne), 180, 5, 'thrust line'); });
  it('presses finish over the shoulders, rows finish with the elbow behind the body', () => { const p = joints('db-press', 1); near(p.wri[0], p.sho[0], 6, 'press'); expect(angle(p.sho, p.elb, p.wri)).toBeGreaterThan(165); for (const id of ['band-row', 'cable-row']) { const j = joints(id, 1); expect(j.elb[0], id).toBeLessThan(j.sho[0]); near(tilt(j.hip, j.sho), 0, 3, `${id} no leaning back`); } const r = joints('db-row', 1); expect(r.elb[1], 'row elbow above the back').toBeLessThan(r.sho[1] + 12); });
  it('dead bug: hips and knees at right angles, then the opposite arm and leg reach out', () => { const s = joints('dead-bug', 0); near(angle(s.sho, s.hip, s.kne), 90, 6, 'hip'); near(angle(s.hip, s.kne, s.ank), 90, 6, 'knee'); const [a, b] = [joints('dead-bug', 0.999), joints('dead-bug', 1.999)]; expect(angle(a.hip, a.kne, a.ank)).toBeGreaterThan(170); near(a.wri[0], a.sho[0], 4, 'same-side arm stays up'); expect(a.wri2![0], 'opposite arm reaches back').toBeLessThan(a.sho[0] - 90); expect(b.wri[0]).toBeLessThan(b.sho[0] - 90); });
  it('stretches: the back heel stays down and the knee passes the toes', () => { const j = joints('calf-stretch', 0); near(angle(j.hip, j.kne, j.ank), 180, 14, 'straight back leg'); const a = joints('ankle-rock', 1); expect(a.kne[0], 'knee over toes').toBeGreaterThan(a.ank[0] + 20); });
});

describe('the exercises added later', () => {
  it('triceps: the upper arm stays still and the elbow does the work', () => { for (const [id, bentAt] of [['kickback', 0], ['pushdown', 0], ['tri-extension', 1]] as const) { const a = all(id); for (const j of a) near(dist(j.elb, a[0].elb), 0, id === 'tri-extension' ? 10 : 2, `${id} elbow`); const [bent, long] = [joints(id, bentAt), joints(id, 1 - bentAt)]; expect(angle(long.sho, long.elb, long.wri), id).toBeGreaterThan(165); expect(angle(bent.sho, bent.elb, bent.wri), id).toBeLessThan(110); } const low = joints('tri-extension', 1); expect(low.wri[0], 'behind the head').toBeLessThan(low.sho[0] - 20); expect(low.elb[1], 'elbows up').toBeLessThan(low.sho[1] - 50); const k = joints('kickback', 1); near(k.wri[1], k.elb[1], 10, 'arm level with the body'); });
  it('hammer curl matches the curl: elbows pinned, full range', () => { const a = all('hammer-curl'); for (const j of a) near(dist(j.elb, a[0].elb), 0, 2, 'elbow'); expect(angle(a[0].sho, a[0].elb, a[0].wri)).toBeGreaterThan(165); });
  it('front raise stops at the shoulder, without leaning', () => { const j = joints('front-raise', 1); near(j.wri[1], j.sho[1], 12, 'height'); for (const x of all('front-raise')) near(tilt(x.hip, x.sho), 1, 2, 'upright'); });
  it('bench press: straight up over the shoulders, forearms upright at the bottom, feet on the floor', () => { const [a, b] = [joints('db-bench-press', 0), joints('db-bench-press', 1)]; near(a.wri[0], a.sho[0], 8, 'over the shoulder'); near(b.wri[0], b.elb[0], 2, 'forearm upright'); expect(b.elb[1], 'elbow below the shoulder').toBeGreaterThan(b.sho[1] + 10); near(a.ank[1], -14, 1, 'feet down'); });
  it('Bulgarian split squat: front shin near upright, back knee above the floor, back foot on the bench', () => { const j = joints('bulgarian', 1); near(tilt(j.ank, j.kne), 14, 16, 'front shin'); expect(j.kne2![1]).toBeLessThan(-12); expect(j.kne2![1]).toBeGreaterThan(-50); near(j.ank2![1], -100, 2, 'foot on the bench'); near(Math.abs(tilt(j.kne, j.hip)), 90, 25, 'front thigh close to level'); });
  it('leg extension and calf raise move only the joint they train', () => { const a = all('leg-extension'); for (const j of a) near(dist(j.kne, a[0].kne), 0, 1, 'knee still'); expect(angle(a[40].hip, a[40].kne, a[40].ank)).toBeGreaterThan(168); const [f, t] = [joints('calf-raise', 0), joints('calf-raise', 1)]; near(f.ank[1], -14, 0.5, 'heel down'); expect(t.ank[1]).toBeLessThan(-25); near(angle(t.hip, t.kne, t.ank), 180, 8, 'straight knee'); });
  it('on hands and knees: the back stays still, and the limbs stop level with it', () => { for (const id of ['donkey-kick', 'bird-dog']) { const a = all(id, 40, id === 'bird-dog' ? 1.999 : 1); for (const j of a) { near(dist(j.hip, a[0].hip), 0, 0.5, `${id} hips`); near(dist(j.sho, a[0].sho), 0, 0.5, `${id} shoulders`); } } const d = joints('donkey-kick', 1); near(d.kne[1], d.hip[1], 8, 'thigh level'); near(angle(d.hip, d.kne, d.ank), 90, 8, 'knee bent'); const b = joints('bird-dog', 0.999); near(b.ank[1], b.hip[1], 10, 'leg level'); near(b.wri2![1], b.sho[1], 22, 'opposite arm level'); near(b.wri[1], -10, 2, 'same-side hand planted'); });
  it('floor abs: the lower back stays down and the legs stay straight', () => { const c0 = joints('crunch', 1); const lift = 90 + tilt(c0.hip, c0.sho); expect(lift, 'a crunch, not a sit-up').toBeLessThan(25); for (const j of all('leg-raise')) { expect(angle(j.hip, j.kne, j.ank)).toBeGreaterThan(170); expect(j.ank[1], 'feet off the floor').toBeLessThan(-30); } const h = joints('hollow-hold', 0); expect(h.sho[1]).toBeLessThan(h.hip[1] - 15); expect(h.ank[1]).toBeLessThan(h.hip[1] - 15); });
  it('mountain climbers keep the plank line and the planted foot', () => { for (const j of all('mountain-climber')) { near(above(j.hip, j.ank2!, j.sho), 6, 9, 'hips rise only a little'); near(j.wri[0], j.sho[0], 10, 'hands under shoulders'); } const j = joints('mountain-climber', 1 - 1e-6); expect(j.kne[0], 'knee comes forward of the hip').toBeGreaterThan(j.hip[0] + 30); expect(j.kne[1]).toBeLessThan(-24); });
  it('stretches sit where they should', () => { const p = joints('child-pose', 0); expect(dist(p.hip, p.ank), 'hips by the heels').toBeLessThan(62); const k = joints('cobra', 1); near(k.hip[1], -25, 1, 'hips on the floor'); near(tilt(k.hip, k.sho), 50, 6, 'chest up'); for (const j of all('cobra')) expect(j.elb[1], 'elbows never under the floor').toBeLessThan(-8); const d = joints('down-dog', 0); near(angle(d.hip, d.kne, d.ank), 180, 12, 'legs'); near(angle(d.hip, d.sho, d.wri), 180, 14, 'arms in line with the back'); const q = joints('quad-stretch', 0); near(dist(q.wri, q.ank), 0, 8, 'holding the foot'); near(q.kne[0], q.kne2![0], 10, 'knees together'); });
  it('nothing goes through the floor', () => { for (const e of LIBRARY.slice()) { if (FRONT.includes(e.id) || e.id === 'open-book' || ['pullup', 'assisted-pullup', 'foot-pullup', 'dead-hang', 'slow-negative', 'knee-raise', 'straight-leg-raise'].includes(e.id)) continue; for (let t = 0; t < repSeconds(e.id); t += 0.1) { const j = joints(e.id, moveAt(e.id, t).e); for (const k of ['sho', 'hip', 'kne', 'ank', 'elb', 'wri', 'kne2', 'ank2', 'elb2', 'wri2'] as const) if (j[k]) expect(j[k]![1], `${e.id} ${k} at ${t.toFixed(1)}`).toBeLessThan(-3); } } });
});

it('lowering is always slower than lifting, like a coached rep', () => { for (const e of LIBRARY) { if (!['lift', 'lower'].includes(kindOf(e.id)) || ['cat-cow', 'open-book', 'towel-row', 'side-steps', 'standing-march', 'ankle-rock', 'cobra'].includes(e.id)) continue; const [w, , r] = pace(e.id); const [up, down] = kindOf(e.id) === 'lift' ? [w, r] : [r, w]; expect(down, e.id).toBeGreaterThan(up); } });
it('every exercise that looks different has its own movement', () => { for (const id of ['box-squat', 'knee-plank', 'complex-knees', 'foot-pullup', 'side-plank', 'wall-sit', 'dead-bug', 'step-up']) expect(MOVES[id], id).toBeTruthy(); });

describe('lessons', () => {
  const ids = [...LIBRARY.map((e) => e.id), ...FORM_LIST.map((f) => f.id)];
  it('every exercise has one, with the right number of steps, where to feel it and a mistake to avoid', () => {
    for (const id of ids) { const l = lessonFor(id); expect(l, id).toBeTruthy(); const k = kindOf(id); expect(l.steps.length, id)[k === 'round' ? 'toBe' : 'toBeGreaterThanOrEqual'](k === 'round' ? 8 : k === 'hold' ? 3 : 4); if (k === 'lift' || k === 'lower') expect(l.steps.length, id).toBe(4); expect(l.feel.length, id).toBeGreaterThan(8); expect(l.mistakes.length, id).toBeGreaterThan(0); }
    for (const id of Object.keys(LESSONS)) expect(LIBRARY.some((e) => e.id === id), id).toBe(true);
  });
  it('each step points at a real part of the movement, in order', () => {
    for (const id of ids) { const b = lessonBeats(id, lessonFor(id).steps.length); for (const x of b) { expect(x.from, id).toBeGreaterThanOrEqual(0); expect(x.to, id).toBeGreaterThan(x.from); expect(x.to, id).toBeLessThanOrEqual(repSeconds(id) + 0.01); } if (kindOf(id) === 'round') for (let i = 1; i < b.length; i++) expect(b[i].from).toBeGreaterThan(b[i - 1].from); }
  });
  it('she breathes out on the effort', () => { expect(lessonBeats('curl', 4)[1].breath).toBe('out'); expect(lessonBeats('goblet-squat', 4)[1].breath).toBe('in'); expect(lessonBeats('goblet-squat', 4)[3].breath).toBe('out'); expect(lessonBeats('complex', 8)[4].breath).toBe('out'); });
  it('mistake pictures belong to a listed mistake and draw cleanly', () => { for (const id of ids) for (const w of wrongFor(id)) { expect(lessonFor(id).mistakes[w.at], id).toBeTruthy(); expect(JSON.stringify(w.draw(c))).not.toMatch(/NaN|Infinity/); } for (const f of FORM_LIST) expect(wrongFor(f.id).length, f.id).toBeGreaterThan(0); });
});
