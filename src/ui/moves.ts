import { byId } from '../coach/library';
import { FormId, Joint, Still } from '../engine/types';
import { FORMS } from '../engine/forms';
import { aimKnee, at, backward, bell, bend, BOX, BRIDGE, bridgePose, clamp01, comboAt, comboLength, comboPose, dot, ease, fill, fist, FOOT, FOR, forward, fromStill, hingePose, KEY, limb, limbTo, line, lungePose, mix, mixN, Node, Options, P2, person, plankLine, plankPose, polar, Pose, Drawn, pose, pullup, pushupPose, raisePose, rig, SHI, squatPose, THI, TOR, UP, UPP } from './figure';
import { Look } from './theme';

/**
 * Every exercise in the library, moving the way a trainer would show it. `e` runs 0 to 1 through a
 * rep; moves that change sides run 0 to 2. tests/technique.test.ts checks the joints in every frame.
 */
type Box = [number, number, number, number];
export type Kind = 'lower' | 'lift' | 'hold' | 'beat' | 'round';
type Move = { box: Box; key: number; draw: (e: number, c: Look) => Pose; alt?: boolean };
const box = (x: number, y: number, w: number, h: number, r: number, f: string): Node => ({ k: 'rect', x, y, w, h, r, fill: f });
const p2 = (a: P2, dx: number, dy = 0): P2 => [a[0] + dx, a[1] + dy];
const spin = (n: Node[], turn: number, dx: number, dy: number): Node[] => n.map((v) => ({ ...v, t: `translate(${dx} ${dy}) rotate(${turn})${v.t ? ` ${v.t}` : ''}` }));
const cord = (a: P2, b: P2): Node => line(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, '#E8613F', 5);
const cable = (a: P2, b: P2, c: Look): Node => line(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, c.metal2, 3);
const bench = (x: number, w: number, top: number, c: Look): Node[] => [box(x + 14, top + 8, 9, -top - 8, 3, c.metal2), box(x + w - 23, top + 8, 9, -top - 8, 3, c.metal2), box(x, top, w, 15, 7, c.metal)];
const wall = (x: number, c: Look): Node => box(x, -330, 13, 330, 3, c.metal3);
const seat = (c: Look): Node[] => [box(-36, -205, 15, 150, 7, c.metal), box(-34, -58, 82, 14, 7, c.metal), box(-4, -46, 10, 46, 3, c.metal2)];
const chair = (x: number, c: Look): Node[] => [box(x, -178, 9, 178, 4, c.metal2), box(x + 58, -84, 9, 84, 4, c.metal2), box(x - 2, -92, 74, 12, 5, c.metal)];
const stool = (c: Look): Node[] => [box(8, -90, 74, 12, 5, c.metal), box(14, -80, 9, 80, 4, c.metal2), box(66, -80, 9, 80, 4, c.metal2)];
const barEnd = (x: number, y: number, c: Look): Node[] => [dot(x, y, 10, 10, c.metal), dot(x, y, 4.5, 4.5, c.metal3)];
const wave = (e: number) => Math.sin(e * Math.PI * 2);
const mat = (x: number, w: number) => ({ x, w });

// ---- Seen from the front
type Front = { sho?: P2; hip?: P2; legs: [[P2, P2], [P2, P2]]; arms: [[P2, P2], [P2, P2]]; bells?: boolean };
function front(c: Look, f: Front): Node[] {
  const S = f.sho ?? [0, -278]; const H = f.hip ?? [0, -182]; const l = Math.hypot(S[0] - H[0], S[1] - H[1]); const u: P2 = [(S[0] - H[0]) / l, (S[1] - H[1]) / l]; const on = (d: number, off: number): P2 => [S[0] - u[0] * d - u[1] * off, S[1] - u[1] * d + u[0] * off];
  const turn = (Math.atan2(u[0], -u[1]) * 180) / Math.PI; const w = (p: P2, v: number): [number, number, number] => [p[0], p[1], v];
  const leg = (i: 0 | 1): Node[] => { const s = i ? 1 : -1; const h = on(TOR - 2, s * 13); const [k, a] = f.legs[i]; return [...at(a[0], a[1] + 3, 0, [fill('M-10 -8C-14 2 -14 10 -11 12H12C15 10 13 2 9 -8Z', c.shoe), box(-12, 9, 25, 5, 2.5, c.sole)], 1), ...limb([w(h, 38), w(mix(h, k, 0.4), 36), w(k, 25), w(mix(k, a, 0.35), 25), w(mix(k, a, 0.94), 13)], c.man ? c.skin : c.leg, c.man ? c.skin2 : c.leg2, i ? -1 : 1, 1), ...(c.man ? limb([w(h, 38), w(mix(h, k, 0.35), 38), w(mix(h, k, 0.64), 35)], c.leg, c.leg2, i ? -1 : 1, 1) : [])]; };
  const arm = (i: 0 | 1): Node[] => { const s = i ? 1 : -1; const r = on(7, s * 27); const [e, h] = f.arms[i]; const q = mix(e, h, 1.08); const b = c.man ? 1.15 : 1; return [...limb([w(r, 21 * b), w(mix(r, e, 0.45), 19 * b), w(e, 15 * b), w(mix(e, h, 0.3), 16 * b), w(mix(e, h, 0.95), 10.5 * b)], c.skin, c.skin2, i ? -1 : 1, 1), ...(c.man ? limb([w(mix(r, on(7, 0), 0.12), 27), w(mix(r, e, 0.34), 26)], c.top, c.top2, i ? -1 : 1, 1) : []), ...(f.bells ? at(q[0], q[1], 0, [box(-17, -8, 34, 16, 6, c.metal2), box(-20, -13, 11, 26, 5, c.metal), box(9, -13, 11, 26, 5, c.metal)]) : []), ...at(q[0], q[1], (Math.atan2(h[1] - e[1], h[0] - e[0]) * 180) / Math.PI + 90, f.bells ? [box(-8, -9, 16, 18, 7, c.skin)] : fist(c.skin, c.skin2))]; };
  const head: Node[] = c.man ? [box(-10, -8, 20, 32, 7, c.skin2), dot(0, -31, 21, 21, c.hair), dot(-18, -21, 3.6, 5, c.skin), dot(18, -21, 3.6, 5, c.skin), dot(0, -20, 18.2, 22, c.skin), fill('M-19 -25C-22 -52 22 -52 19 -25C17 -32 14 -36 6 -37C-4 -37 -14 -36 -19 -25Z', c.hair), dot(-7, -21, 2, 2.6, c.eye), dot(7, -21, 2, 2.6, c.eye), line('M-11 -27C-9 -28.6 -6 -28.6 -4 -27.4M11 -27C9 -28.6 6 -28.6 4 -27.4', c.hair, 2.6), line('M-4.5 -8.5C-2 -6.8 2 -6.8 4.5 -8.5', '#B45A42', 1.8)]
    : [dot(0, -55, 12, 11, c.hair), dot(0, -26, 23, 26, c.hair), box(-8, -8, 16, 32, 6, c.skin2), dot(0, -22, 18, 22, c.skin), fill('M-19 -24C-20 -46 20 -46 19 -24C14 -31 8 -36 2 -37C-6 -36 -14 -32 -19 -24Z', c.hair), dot(-7, -21, 2, 2.8, c.eye), dot(7, -21, 2, 2.8, c.eye), line('M-10.5 -27.5C-9 -29 -6 -29 -4.5 -28M10.5 -27.5C9 -29 6 -29 4.5 -28', c.hair, 1.7), line('M-4 -10C-2 -8 2 -8 4 -10', '#C4684E', 1.8), dot(-11, -14, 3.4, 3.2, '#FF7D5C', 0.35), dot(11, -14, 3.4, 3.2, '#FF7D5C', 0.35)];
  const nk = on(-17, 0);
  return [...leg(0), ...leg(1), ...at(nk[0], nk[1], turn, head), ...limb(c.man ? [w(on(11, 0), 46), w(on(26, 0), 63), w(on(48, 0), 55), w(on(66, 0), 50), w(on(86, 0), 51)] : [w(on(11, 0), 40), w(on(26, 0), 57), w(on(48, 0), 45), w(on(66, 0), 42), w(on(84, 0), 50)], c.top, c.top2, -1), ...limb(c.man ? [w(on(82, 0), 51), w(on(90, 0), 52), w(on(98, 0), 52)] : [w(on(70, 0), 42), w(on(84, 0), 51), w(on(98, 0), 52)], c.leg, c.leg2, -1, 0, false), ...arm(0), ...arm(1)];
}
const legF = (s: number, foot: P2, hip: P2 = [0, -182], out = 3): [P2, P2] => [p2(mix([hip[0] + s * 13, hip[1]], foot, 0.5), s * out), foot];
const armF = (s: number, a: number, b: number, S: P2 = [0, -278]): [P2, P2] => { const e = polar([S[0] + s * 27, S[1] + 7], s * a, UPP); return [e, polar(e, s * b, FOR)]; };
const feet = (w: number): [[P2, P2], [P2, P2]] => [legF(-1, [-w, -14]), legF(1, [w, -14])];

// ---- Side views
const walk = (e: number, c: Look, high: number, drive: number): Pose => {
  const near = e < 1; const u = near ? e : e - 1; const up = { a: [high * u, mixN(0, -4, u)] as [number, number] }; const flat = { to: FOOT };
  const sw = (d: number) => ({ a: [drive * u * d + 3, d > 0 ? drive * u + mixN(8, 82, u) : -drive * u * 0.75 + mixN(8, 62, u)] as [number, number] });
  return { nodes: rig(c, { hip: UP, lean: 1, leg: near ? up : flat, leg2: near ? flat : up, arm: sw(near ? -1 : 1), arm2: sw(near ? 1 : -1), foot: near ? 8 * u : 0, foot2: near ? 0 : 8 * u }) };
};
const rowPose = (e: number, c: Look, o: Options = {}): Node[] => {
  const hip: P2 = [-46, -166]; const S = polar(hip, 180 - 76, TOR); const [, w] = limbTo(S, [mixN(48, -4, e), mixN(-83, -146, e)], UPP, FOR, 1);
  return [...bench(24, 120, -86, c), ...rig(c, { hip, lean: 76, leg: { to: [-34, -14] }, leg2: { to: [-68, -14] }, arm: { to: w }, arm2: { to: [66, -94] }, tilt: -14, ...o }), ...at(w[0], w[1] + 4, 0, bell(c)), ...at(w[0], w[1] + 4, 0, [box(-9, -7, 18, 14, 6, c.skin)])];
};
/** `l` is the torso angle: -90 is level. */
const thrustPose = (l: number, c: Look, o: Options = {}): Node[] => {
  const H = polar([2, -99], -l, TOR); const n = (-l * Math.PI) / 180; const top: P2 = [H[0] - 6 - 27 * Math.cos(n), H[1] - 27 * Math.sin(n)];
  return [...bench(-92, 100, -80, c), ...rig(c, { hip: H, lean: l, leg: { to: [187, -14] }, arm: { to: p2(top, -10, 4) }, ...o }), ...at(top[0], top[1], 0, bell(c)), ...at(top[0], top[1], 0, [box(-9, -8, 18, 13, 6, c.skin)])];
};
/** Straight body against a wall or bench, turning around the feet. */
const slant = (hand: P2, foot: P2, from: number, to: number, e: number, c: Look, turn: number, toes: number): Node[] => {
  const l = mixN(from, to, e); const hip = polar(foot, 180 - l, THI + SHI - 0.1); return rig(c, { hip, lean: l, leg: { to: foot }, arm: { to: hand }, foot: toes, tilt: -4, hand: 'palm', handTurn: turn });
};
/** Hands stay on the bar. e = 1 is chin over it. */
const BAR: P2 = [30, -388];
/** Sitting against a wall. The hips are placed so the thighs are level and the shins upright. */
const wallSit = (c: Look, hip: P2, foot: P2 = FOOT, lean = 0): Node[] => [box(-127, -330, 13, 330, 3, c.metal3), ...rig(c, { hip, lean, leg: { to: foot }, arm: { a: [40, 192] }, arm2: { a: [48, 178] } })];
const hangSide = (e: number): P2 => polar([mixN(12, 4, e), mixN(-283, -364, e)], -2, TOR);
const deadBug = (e: number, c: Look): Node[] => {
  const near = e < 1; const u = near ? e : e - 1; const up: [number, number] = [177, 90]; const out: [number, number] = [mixN(177, 98, u), mixN(90, 92, u)]; const armUp: [number, number] = [180, 180]; const armOut: [number, number] = [mixN(180, 262, u), mixN(180, 266, u)];
  return rig(c, { hip: [95.9, -28], lean: -88.8, leg: { a: near ? out : up }, leg2: { a: near ? up : out }, arm: { a: near ? armUp : armOut }, arm2: { a: near ? armOut : armUp }, foot: -60, foot2: -60 });
};
const kneel: P2 = [-94, -103];

export const MOVES: Record<string, Move> = {
  'bw-squat': { box: [-112, -372, 230, 382], key: 1, draw: (e, c) => ({ nodes: squatPose(e, c, 'reach') }) },
  'box-squat': { box: [-140, -372, 250, 382], key: 1, draw: (e, c) => ({ nodes: [...chair(-122, c), ...squatPose(e, c, 'reach', [-62, -114], 32)] }) },
  'leg-press': { box: [-120, -190, 340, 200], key: 1, draw: (e, c) => { const f: P2 = [mixN(158, 122, e), mixN(-124, -104, e)]; return { nodes: [...spin([box(-10, -128, 16, 150, 8, c.metal)], -48, -14, -46), box(-22, -44, 74, 14, 7, c.metal), box(-10, -32, 200, 10, 5, c.metal2), ...spin([box(-6, -48, 12, 92, 5, c.metal2)], 14, f[0] + 18, f[1] + 4), ...rig(c, { hip: [6, -62], lean: -46, leg: { to: f }, arm: { to: [12, -52] }, foot: -76, tilt: 34 })] }; } },
  'wall-sit': { box: [-150, -340, 210, 350], key: 0, draw: (e, c) => ({ nodes: wallSit(c, [-88, -98 + 0.5 * wave(e)]) }) },
  'split-squat-hold': { box: [-200, -372, 310, 382], key: 1, draw: (e, c) => ({ nodes: [...chair(34, c), ...rig(c, { hip: [mixN(-74, -84, e), mixN(-156, -105, e)], lean: 5, leg: { to: FOOT }, leg2: { to: [-166, -31] }, arm: { to: [36, -182] }, arm2: { a: [4, 12] }, foot2: 58 })] }) },
  'db-reverse-lunge': { box: BOX.lunge, key: 1, draw: (e, c) => ({ nodes: lungePose(e, c, true) }) },
  'step-up': { box: [-90, -430, 220, 440], key: 0.5, draw: (e, c) => ({ nodes: [box(16, -46, 92, 46, 8, c.metal), box(16, -46, 92, 9, 4, c.metal2), ...rig(c, { hip: [mixN(-12, 47, ease(e)), mixN(-180, -231, e)], lean: 3 + 14 * Math.sin(Math.PI * e), leg: { to: [48, -60] }, leg2: { to: [mixN(-28, 57, e), mixN(-14, -59, clamp01(e * 1.35)) - 18 * Math.sin(Math.PI * e)] }, arm: { a: [mixN(-12, 4, e), mixN(6, 14, e)] }, arm2: { a: [mixN(16, 6, e), mixN(44, 16, e)] }, foot2: 24 * Math.sin(Math.PI * e) })] }) },
  'wall-pushup': { box: [-110, -372, 270, 382], key: 0.9, draw: (e, c) => ({ nodes: [wall(104, c), ...slant([100, -236], [-62, -14], 13.5, 27, e, c, -88, 8 * e)] }) },
  'incline-pushup': { box: [-150, -290, 380, 300], key: 0.9, draw: (e, c) => ({ nodes: [...bench(88, 122, -92, c), ...slant([128, -100], [-92, -20], 47, 62, e, c, 0, 52)] }) },
  'db-floor-press': { box: [-116, -170, 344, 184], key: 0.1, draw: (e, c) => { const E = polar([0, -30], mixN(176, 72, e), UPP); return { nodes: rig(c, { hip: [95.9, -28], lean: -88.8, leg: { to: BRIDGE.foot }, arm: { to: polar(E, 180, FOR) }, bell: true }), floor: mat(-100, 320) }; } },
  'chest-press': { box: [-70, -290, 250, 300], key: 0.95, draw: (e, c) => { const h: P2 = [mixN(34, 103, e), -148]; return { nodes: [...seat(c), box(132, -230, 11, 230, 4, c.metal2), cable(h, [136, -148], c), ...rig(c, { hip: [0, -78], lean: 0, leg: { to: [84, -14] }, arm: { to: h } }), dot(h[0] + 3, h[1], 7, 7, c.metal)] }; } },
  'db-row': { box: [-116, -300, 280, 310], key: 0.95, draw: (e, c) => ({ nodes: rowPose(e, c) }) },
  'band-row': { box: [-80, -372, 250, 382], key: 0.95, draw: (e, c) => { const h: P2 = [mixN(96, 26, e), mixN(-240, -224, e)]; return { nodes: [box(142, -330, 11, 330, 4, c.metal2), cord(h, [146, -240]), ...rig(c, { hip: [-4, -180], lean: 0, leg: { to: FOOT }, arm: { to: h } })] }; } },
  'cable-row': { box: [-90, -250, 330, 260], key: 0.95, draw: (e, c) => { const h: P2 = [mixN(102, 30, e), mixN(-136, -116, e)]; return { nodes: [box(-36, -50, 104, 13, 6, c.metal), box(0, -40, 10, 40, 3, c.metal2), box(166, -92, 11, 72, 5, c.metal2), box(212, -200, 11, 200, 4, c.metal2), cable(h, [214, -122], c), ...rig(c, { hip: [0, -72], lean: 0, leg: { to: [148, -60] }, arm: { to: h }, foot: -72 }), dot(h[0] + 2, h[1], 6, 6, c.metal)] }; } },
  'lat-pulldown': { box: [-80, -380, 200, 390], key: 0.95, draw: (e, c) => { const h: P2 = [mixN(26, 27, e), mixN(-276, -178, e)]; return { nodes: [box(-34, -58, 82, 14, 7, c.metal), box(-4, -46, 10, 46, 3, c.metal2), box(24, -118, 40, 14, 7, c.metal), cable([28, -372], h, c), ...rig(c, { hip: [0, -78], lean: mixN(0, -9, e), leg: { to: [84, -14] }, arm: { to: h }, tilt: 6 * e }), ...barEnd(h[0] + 2, h[1] - 3, c)] }; } },
  'dead-hang': { box: BOX.pullup, key: 0, draw: (e, c) => ({ nodes: pullup(0.03 + 0.01 * wave(e), c) }) },
  'assisted-pullup': { box: [-100, -462, 230, 472], key: 0.8, draw: (e, c) => { const hip = hangSide(e); const K = polar(hip, 24, THI); return { nodes: [...rig(c, { hip, lean: 2, leg: { a: [24, -62] }, leg2: { a: [2, -14] }, arm: { to: BAR }, foot: 62, foot2: 30 }), cord([24, -392], [K[0] - 9, K[1] + 8]), cord([37, -392], [K[0] + 9, K[1] + 8]), ...barEnd(32, -392, c)] }; } },
  'foot-pullup': { box: [-100, -462, 230, 472], key: 0.8, draw: (e, c) => ({ nodes: [...stool(c), ...rig(c, { hip: hangSide(e), lean: 2, leg: { to: [38, -104] }, leg2: { a: [-4, -52] }, arm: { to: BAR }, foot2: 60 }), ...barEnd(32, -392, c)] }) },
  'slow-negative': { box: BOX.pullup, key: 0.5, draw: (e, c) => ({ nodes: pullup(1 - e, c) }) },
  'prone-y': { box: [-300, -130, 440, 140], key: 1, draw: (e, c) => { const p = plankLine([-264, -16], mixN(-27, -34, e)); return { nodes: rig(c, { hip: p.hip, lean: p.lean, leg: { to: [-264, -16] }, arm: { a: [mixN(84, 112, e), mixN(82, 112, e)] }, arm2: { a: [mixN(85, 117, e), mixN(83, 117, e)] }, foot: 92, hand: 'palm', tilt: -2 }), floor: mat(-290, 420) }; } },
  'towel-row': { box: [-110, -374, 220, 384], key: 1, draw: (e, c) => { const x = mixN(24, 44, e); const h = (s: number): P2 => [s * x, -232]; const el = (s: number): P2 => bend([s * 27, -271], h(s), UPP, FOR, s > 0 ? forward : backward); return { nodes: [...front(c, { legs: feet(24), arms: [[el(-1), h(-1)], [el(1), h(1)]] }), box(-x + 8, -240, 2 * x - 16, 13, 4, '#FFFFFF'), box(-x + 8, -230, 2 * x - 16, 3, 1, c.metal3), box(-x - 8, -243, 17, 20, 7, c.skin), box(x - 9, -243, 17, 20, 7, c.skin)] }; } },
  'bodyweight-hinge': { box: [-126, -372, 256, 382], key: 1, draw: (e, c) => { const hip: P2 = [mixN(0, -54, e), mixN(-185.5, -168, e)]; return { nodes: [wall(-92, c), ...hingePose(e, c, { hip, lean: mixN(2, 72, e), arm: { to: [hip[0] + mixN(18, 24, e), hip[1] - mixN(10, 2, e)] }, bell: false })] }; } },
  'leg-curl': { box: [-300, -200, 400, 210], key: 0.95, draw: (e, c) => { const H: P2 = [-95, -100]; const A = polar(polar(H, -91, THI), mixN(-88, -176, e), SHI); return { nodes: [...bench(-190, 214, -80, c), dot(A[0] + mixN(2, 15, e), A[1] - mixN(15, 2, e), 10, 10, c.metal), ...rig(c, { hip: H, lean: 89, leg: { a: [-91, mixN(-88, -176, e)] }, leg2: { a: [-90, mixN(-87, -175, e)] }, arm: { a: [-30, 32] }, foot: mixN(92, 4, e), tilt: -8 })] }; } },
  'short-bridge': { box: BOX.bridge, key: 1, draw: (e, c) => ({ nodes: bridgePose(e * 0.55, c), floor: mat(-100, 330) }) },
  'single-leg-bridge': { box: [-116, -190, 420, 204], key: 1, draw: (e, c) => { const y = mixN(-26, -65.5, e); const hip: P2 = [Math.sqrt(TOR * TOR - (y + 30) ** 2), y]; const [k] = limbTo(hip, BRIDGE.foot, THI, SHI, -1); const t = (Math.atan2(k[0] - hip[0], k[1] - hip[1]) * 180) / Math.PI; return { nodes: bridgePose(e, c, { leg2: { a: [t, t] }, foot2: -70 }), floor: mat(-100, 330) }; } },
  'hip-thrust': { box: [-116, -200, 350, 210], key: 1, draw: (e, c) => ({ nodes: thrustPose(mixN(-58, -90, e), c, { tilt: mixN(20, 34, e) }) }) },
  'side-steps': { box: [-120, -360, 240, 370], key: 0.8, alt: true, draw: (e, c) => { const s = e < 1 ? 1 : -1; const u = e < 1 ? e : e - 1; const H: P2 = [s * 24 * u, -168]; const S: P2 = [H[0], -264]; const L: P2 = [-24 - (s < 0 ? 48 * u : 0), -14]; const R: P2 = [24 + (s > 0 ? 48 * u : 0), -14]; const hands = (q: number): [P2, P2] => { const h: P2 = [S[0] + q * 9, -222]; return [bend([S[0] + q * 27, -257], h, UPP, FOR, q > 0 ? forward : backward), h]; }; return { nodes: front(c, { hip: H, sho: S, legs: [legF(-1, L, H, 14), legF(1, R, H, 14)], arms: [hands(-1), hands(1)] }) }; } },
  'straight-leg-raise': { box: [-66, -352, 270, 390], key: 1, draw: (e, c) => ({ nodes: raisePose(e, c, true) }) },
  'dead-bug': { box: [-140, -190, 450, 204], key: 0.95, alt: true, draw: (e, c) => ({ nodes: deadBug(e, c), floor: mat(-110, 380) }) },
  'knee-plank': { box: BOX.plank, key: 0, draw: (e, c) => ({ nodes: plankPose(1.2 * wave(e), c, true), floor: mat(-275, 370) }) },
  'side-plank': { box: [-300, -196, 400, 206], key: 0, draw: (e, c) => ({ nodes: front(c, { sho: [0, -84], hip: [-93, -60 + 0.8 * wave(e)], legs: [[[-176, -30], [-258, -21]], [[-176, -44], [-254, -34]]], arms: [[[3, -16], [48, -11]], [[8, -160], [10, -186]]] }), floor: mat(-285, 380) }) },
  'standing-march': { box: [-80, -372, 180, 382], key: 0.95, alt: true, draw: (e, c) => walk(e, c, 88, 22) },
  'band-curl': { box: BOX.curl, key: 0.85, draw: (e, c) => { const h = polar(polar(polar(UP, 179, TOR), 3, UPP), mixN(8, 142, e), FOR); return { nodes: [cord(h, [8, -6]), ...rig(c, { hip: UP, lean: 1, leg: { to: FOOT }, arm: { a: [3, mixN(8, 142, e)] }, arm2: { a: [6, mixN(11, 142, e)] } })] }; } },
  'complex-knees': { box: BOX.complex, key: 8.35, draw: (e, c) => ({ nodes: comboPose(e, c, true) }) },
  'db-press': { box: [-70, -440, 180, 450], key: 0.95, draw: (e, c) => { const S = polar(UP, 179, TOR); const lo = polar(polar(S, 12, UPP), 158, FOR); return { nodes: rig(c, { hip: UP, lean: 1, leg: { to: FOOT }, arm: { to: [mixN(lo[0], S[0] + 3, e), mixN(lo[1], S[1] - 107.9, e)] }, bell: true }) }; } },
  'lateral-raise': { box: [-170, -374, 340, 384], key: 1, draw: (e, c) => ({ nodes: front(c, { bells: true, legs: feet(20), arms: [armF(-1, mixN(8, 82, e), mixN(14, 88, e)), armF(1, mixN(8, 82, e), mixN(14, 88, e))] }) }) },
  'arm-circles': { box: [-160, -400, 320, 410], key: 0.62, draw: (e, c) => { const a = 90 - 80 * Math.cos(e * Math.PI * 2); const dots: Node[] = [-1, 1].map((s) => line(`M${s * 126} -330C${s * 152} -300 ${s * 152} -240 ${s * 122} -206`, c.top, 4)); return { nodes: [...dots, ...front(c, { legs: feet(20), arms: [armF(-1, a, a), armF(1, a, a)] })] }; } },
  'hip-flexor': { box: [-130, -320, 250, 330], key: 0.25, draw: (e, c) => { const K: P2 = [-10, -17]; const x = 8 + 6 * wave(e); const hip: P2 = [x, K[1] - Math.sqrt(THI * THI - (x - K[0]) ** 2)]; return { nodes: rig(c, { hip, lean: 0, leg: { to: [84, -14] }, leg2: aimKnee(hip, K), arm: { to: [72, -120] }, foot2: 176, back: -4 }), floor: mat(-125, 235) }; } },
  'open-book': { box: [-215, -152, 330, 290], key: 0.95, draw: (e, c) => { const y = Math.cos(Math.PI * e); return { nodes: [box(-210, -146, 320, 278, 18, '#8FB2F5'), box(6, -52, 76, 66, 16, '#FFFFFF'), ...person({ sho: [0, -20], hip: [-96, -20], kne: [-94, 68], ank: [-176, 80], kne2: [-88, 68], ank2: [-171, 80], elb: [4, -20 + 58 * y], wri: [6, -20 + 108 * y], elb2: [10, 38], wri2: [12, 88] }, c, { hand: 'palm', foot: 70 })] }; } },
  'cat-cow': { box: [-222, -200, 310, 210], key: 0, draw: (e, c) => ({ nodes: rig(c, { hip: kneel, lean: 81.5, leg: aimKnee(kneel, [-94, -15]), arm: { to: [2, -10] }, back: mixN(13, -17, e), tilt: mixN(-34, 30, e), foot: 150, hand: 'palm', handTurn: 0 }), floor: mat(-205, 245) }) },
  'ankle-rock': { box: [-110, -372, 230, 382], key: 1, draw: (e, c) => ({ nodes: [wall(86, c), ...rig(c, { hip: [mixN(-26, 4, e), mixN(-173, -158, e)], lean: 6, leg: { to: [24, -14] }, leg2: { to: [-66, -22] }, foot2: 32, arm: { to: [82, -236] }, hand: 'palm', handTurn: -88 })] }) },
  'calf-stretch': { box: [-160, -372, 280, 382], key: 0, draw: (e, c) => ({ nodes: [wall(88, c), ...rig(c, { hip: [-42 + 0.6 * wave(e), -163], lean: 15, leg: { to: [-126, -14] }, leg2: { to: [14, -14] }, arm: { to: [84, -232] }, hand: 'palm', handTurn: -88 })] }) },
  'chest-opener': { box: [-110, -372, 230, 382], key: 0.25, draw: (e, c) => { const x = 8 + 5 * wave(e); const [k, a] = limbTo([x, -176], [34, -14], THI, SHI, -1); const [k2, a2] = limbTo([x, -176], [-48, -18], THI, SHI, -1); return { nodes: [box(-52, -366, 14, 366, 3, c.metal3), ...person({ sho: [x + 3, -272], hip: [x, -176], kne: k, ank: a, kne2: k2, ank2: a2, elb: [-34, -272], wri: [-34, -322], elb2: [-26, -274], wri2: [-26, -324] }, c, { foot2: 26, hand: 'palm', handTurn: -90 })] }; } },
  'jumping-jack': { box: [-130, -440, 260, 450], key: 0.9, draw: (e, c) => { const hop = 9 * Math.sin(Math.PI * e); const y = mixN(-182, -170, e) - hop; const S: P2 = [0, y - 96]; const f = (s: number) => legF(s, [s * mixN(16, 66, e), -14 - hop], [0, y], 5); return { nodes: front(c, { legs: [f(-1), f(1)], hip: [0, y], sho: S, arms: [armF(-1, mixN(10, 150, e), mixN(6, 166, e), S), armF(1, mixN(10, 150, e), mixN(6, 166, e), S)] }) }; } },
  'fast-march': { box: [-100, -372, 210, 382], key: 0.95, alt: true, draw: (e, c) => walk(e, c, 92, 42) },
  'step-jack': { box: [-130, -432, 260, 442], key: 0.9, alt: true, draw: (e, c) => { const s = e < 1 ? 1 : -1; const u = e < 1 ? e : e - 1; const H: P2 = [s * 12 * u, -180]; const S: P2 = [H[0], -276]; const L: P2 = [s < 0 ? -16 - 56 * u : -16, -14]; const R: P2 = [s > 0 ? 16 + 56 * u : 16, -14]; return { nodes: front(c, { hip: H, sho: S, legs: [legF(-1, L, H), legF(1, R, H)], arms: [armF(-1, mixN(10, 150, u), mixN(6, 166, u), S), armF(1, mixN(10, 150, u), mixN(6, 166, u), S)] }) }; } },
};

// ---- One way to ask for a picture, by exercise or by form check.
export const formOf = (id: string): FormId => (id in FORMS ? (id as FormId) : byId(id)?.form ?? 'squat');
const own = (id: string): Move | undefined => MOVES[id];
const base = (id: string) => formOf(id) as Drawn; // only asked when there is no entry above
export const drawMove = (id: string, e: number, c: Look): Pose => own(id)?.draw(e, c) ?? pose(base(id), e, c);
export const moveBox = (id: string): Box => own(id)?.box ?? BOX[base(id)];
export const moveKey = (id: string): number => own(id)?.key ?? KEY[base(id)];

/** Filmed lying down, so their pictures are wide and short. */
export const LYING: string[] = ['plank', 'side-plank', 'pushup', 'bridge', 'hip-thrust'];
type Drawing = NonNullable<ReturnType<typeof fromStill>>;
/** A moment from her own clip, redrawn. Exercises filmed facing the phone are drawn from the front. */
export function drawStill(still: Still, form: FormId, c: Look): Drawing | null {
  const g = (n: Joint): P2 | null => { const p = still.pose[n]; return p ? [p[0] * still.aspect, p[1]] : null; };
  const [ls, rs, lh, rh] = (['lSho', 'rSho', 'lHip', 'rHip'] as Joint[]).map(g);
  const gap = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]); const torso = ls && rs && lh && rh ? gap(mix(ls, rs, 0.5), mix(lh, rh, 0.5)) : 0;
  const facing = form === 'lateral-raise' || form === 'side-plank' || (form === 'db-press' && !!ls && !!rs && gap(ls, rs) > 0.32 * torso);
  if (!facing) return fromStill(still, form, c);
  if (!ls || !rs || !lh || !rh) return null;
  const H = mix(lh, rh, 0.5); const k = TOR / (torso || 1); const map = (p: P2): P2 => [(p[0] - H[0]) * k, (p[1] - H[1]) * k]; const S = map(mix(ls, rs, 0.5));
  // Which arm and leg belong on which side of the spine, whatever way up the body is.
  const L = map(ls); const order = ((L[0] - S[0]) * -S[1] + (L[1] - S[1]) * S[0] < 0 ? ['l', 'r'] : ['r', 'l']) as ['l' | 'r', 'l' | 'r'];
  const pair = (a: string, b: string) => order.map((s) => [g(`${s}${a}` as Joint), g(`${s}${b}` as Joint)].map((p) => p && map(p))) as [[P2, P2], [P2, P2]];
  const arms = pair('Elb', 'Wri'); const legs = pair('Kne', 'Ank'); const all = [S, ...arms.flat(), ...legs.flat()]; if (all.some((p) => !p)) return null;
  const xs = [0, ...all.map((p) => p[0])]; const ys = [0, ...all.map((p) => p[1])]; const head = polar(S, 180 - (Math.atan2(S[0], -S[1]) * 180) / Math.PI, 62); xs.push(head[0]); ys.push(head[1]);
  const bounds: [number, number, number, number] = [Math.min(...xs) - 34, Math.min(...ys) - 30, Math.max(...xs) - Math.min(...xs) + 68, Math.max(...ys) - Math.min(...ys) + 52];
  const high = arms[0][0][1] < arms[1][0][1] ? arms[0] : arms[1];
  return { nodes: front(c, { sho: S, hip: [0, 0], legs, arms, bells: form !== 'side-plank' }), box: bounds, map, arm: form === 'side-plank' ? undefined : { Elb: high[0], Wri: high[1] } };
}

const HOLDS = ['plank', 'knee-plank', 'side-plank', 'wall-sit', 'dead-hang', 'arm-circles', 'hip-flexor', 'calf-stretch', 'chest-opener'];
const BEATS = ['jumping-jack', 'fast-march', 'step-jack'];
/** Moves whose hard part is on the way up. The rest start by lowering. */
const LIFTS = ['pullup', 'assisted-pullup', 'foot-pullup', 'curl', 'band-curl', 'kneeRaise', 'knee-raise', 'straight-leg-raise', 'bridge', 'glute-bridge', 'short-bridge', 'single-leg-bridge', 'hip-thrust', 'chest-press', 'db-row', 'band-row', 'cable-row', 'lat-pulldown', 'prone-y', 'towel-row', 'leg-curl', 'step-up', 'db-press', 'lateral-raise', 'side-steps', 'standing-march', 'open-book', 'ankle-rock', 'cat-cow'];
export const kindOf = (id: string): Kind => (id === 'complex' || id === 'complex-knees' ? 'round' : HOLDS.includes(id) ? 'hold' : BEATS.includes(id) ? 'beat' : LIFTS.includes(id) ? 'lift' : 'lower');
type Pace = [number, number, number, number];
/** Seconds to work, pause, return and rest. Lowering is always the slower half. */
const PACE: Record<'lift' | 'lower', Pace> = { lift: [1.2, 0.8, 2, 0.5], lower: [2, 0.5, 1.2, 0.5] };
const OWN_PACE: Record<string, Pace> = { 'slow-negative': [5, 0.3, 0.8, 0.6], 'tempo-pushup': [3, 0.4, 1.2, 0.5], 'towel-row': [0.8, 5, 0.8, 0.8], 'glute-bridge': [1.2, 1.4, 1.8, 0.5], bridge: [1.2, 1.4, 1.8, 0.5], 'cat-cow': [2, 0.8, 2, 0.8], 'open-book': [2.4, 1, 2.4, 0.6], 'dead-bug': [2, 0.6, 1.4, 0.5] };
export const pace = (id: string): Pace => OWN_PACE[id] ?? PACE[kindOf(id) === 'lift' ? 'lift' : 'lower'];
/** How long one full rep takes, both sides included. */
export const repSeconds = (id: string) => (kindOf(id) === 'round' ? comboLength(id === 'complex-knees') : kindOf(id) === 'hold' ? 4 : kindOf(id) === 'beat' ? 1 : pace(id).reduce((a, b) => a + b, 0)) * (own(id)?.alt ? 2 : 1);
/** Where the figure is after `t` seconds, and which part of the rep that is: 0 work, 1 pause, 2 return, 3 rest. For the combo, the part is its teaching step. */
export function moveAt(id: string, t: number): { e: number; part: number } {
  const kind = kindOf(id); if (kind === 'round') { const r = comboAt(t, id === 'complex-knees'); return { e: r.e, part: r.step }; }
  if (kind === 'hold') return { e: (t / 4) % 1, part: 0 };
  const [w, p, r, s] = kind === 'beat' ? [0.45, 0.05, 0.45, 0.05] : pace(id); const len = w + p + r + s; const x = t % len; const alt = !!own(id)?.alt; const side = alt ? Math.floor(t / len) % 2 : 0;
  const [e, part] = x < w ? [ease(x / w), 0] : x < w + p ? [1, 1] : x < w + p + r ? [1 - ease((x - w - p) / r), 2] : [0, 3];
  return { e: side + Math.min(alt ? 0.999 : 1, e), part };
}
export const movePhase = (id: string, t: number) => moveAt(id, t).e;

// ---- Teaching: where each step of a lesson sits in the rep.
export type Beat = { from: number; to: number; breath?: 'in' | 'out' };
/** One entry per lesson step, as seconds within the rep. */
export function lessonBeats(id: string, steps: number): Beat[] {
  const kind = kindOf(id);
  if (kind === 'round') {
    const len = repSeconds(id); const out: Beat[] = Array.from({ length: steps }, () => ({ from: -1, to: -1 }));
    for (let t = 0; t < len; t += 0.02) { const { part } = moveAt(id, t); const b = out[part]; if (b) { if (b.from < 0) b.from = t; b.to = t; } }
    return out.map((b, i) => ({ ...b, breath: ([undefined, undefined, 'out', undefined, 'out', 'in', 'in', undefined] as const)[i] }));
  }
  if (kind === 'hold' || kind === 'beat') return Array.from({ length: steps }, () => ({ from: 0, to: repSeconds(id) }));
  const [w, p, r, s] = pace(id); const lift = kind === 'lift'; const out = id === 'open-book' ? undefined : lift;
  return [{ from: w + p + r, to: w + p + r + s }, { from: 0, to: w, breath: out === undefined ? 'in' : out ? 'out' : 'in' }, { from: w, to: w + p }, { from: w + p, to: w + p + r, breath: out === undefined ? 'in' : out ? 'in' : 'out' }].slice(0, steps) as Beat[];
}

/** The usual mistake, drawn, next to the same moment done right. Matches the order of the lesson's mistakes. */
export const WRONG: Record<string, { at: number; draw: (c: Look) => Node[]; right: number }[]> = {
  plank: [{ at: 0, right: 0, draw: (c) => plankPose(22, c) }, { at: 1, right: 0, draw: (c) => plankPose(-40, c) }],
  pushup: [{ at: 0, right: 0.5, draw: (c) => pushupPose(0.5, c, false, false, 20) }, { at: 1, right: 1, draw: (c) => pushupPose(0.35, c, false) }],
  squat: [{ at: 0, right: 1, draw: (c) => squatPose(1, c, 'goblet', [-66, -104], 62) }],
  rdl: [{ at: 0, right: 1, draw: (c) => hingePose(1, c, { back: -22, tilt: 24 }) }, { at: 1, right: 1, draw: (c) => rig(c, { hip: [-50, -106], lean: 46, leg: { to: FOOT }, arm: { a: [2, 2] }, bell: true, tilt: -20 }) }, { at: 2, right: 1, draw: (c) => hingePose(1, c, { arm: { a: [26, 30] } }) }],
  lunge: [{ at: 0, right: 1, draw: (c) => rig(c, { hip: [-84, -105], lean: 44, leg: { to: FOOT }, leg2: { to: [-166, -31] }, foot2: 58, arm: { a: [10, 30] }, tilt: -10 }) }, { at: 1, right: 1, draw: (c) => rig(c, { hip: [-34, -112], lean: 14, leg: { to: FOOT }, leg2: { to: [-72, -30] }, foot2: 66, arm: { a: [10, 40] } }) }],
  bridge: [{ at: 0, right: 1, draw: (c) => rig(c, { hip: [78, -86], lean: -54, leg: { to: BRIDGE.foot }, arm: { to: [105, -9] }, hand: 'palm', handTurn: 0, tilt: 0, back: 16 }) }],
  curl: [{ at: 0, right: 1, draw: (c) => rig(c, { hip: [10, -184], lean: -17, leg: { to: FOOT }, arm: { a: [2, 118] }, bell: true, tilt: 6 }) }, { at: 1, right: 1, draw: (c) => rig(c, { hip: UP, lean: 2, leg: { to: FOOT }, arm: { a: [58, 160] }, bell: true }) }, { at: 2, right: 0, draw: (c) => rig(c, { hip: UP, lean: 1, leg: { to: FOOT }, arm: { a: [3, 62] }, bell: true }) }],
  kneeRaise: [{ at: 0, right: 0, draw: (c) => raisePose(0, c, false, 30) }],
  pullup: [{ at: 0, right: 0, draw: (c) => pullup(0.42, c) }],
  'db-press': [{ at: 0, right: 1, draw: (c) => rig(c, { hip: [15, -183], lean: -24, leg: { to: FOOT }, arm: { a: [168, 178] }, bell: true, tilt: 10 }) }],
  'db-row': [{ at: 1, right: 0, draw: (c) => rowPose(0, c, { back: -24, tilt: 20 }) }],
  'hip-thrust': [{ at: 0, right: 1, draw: (c) => thrustPose(-102, c, { tilt: 2, back: 16 }) }],
  'lateral-raise': [{ at: 1, right: 1, draw: (c) => front(c, { bells: true, legs: feet(20), arms: [armF(-1, 128, 136), armF(1, 128, 136)] }) }],
  'wall-sit': [{ at: 0, right: 0, draw: (c) => wallSit(c, [-88, -98], [-54, -14]) }, { at: 1, right: 0, draw: (c) => wallSit(c, [-88, -146]) }],
  'side-plank': [{ at: 0, right: 0, draw: (c) => front(c, { sho: [0, -84], hip: [-90, -32], legs: [[[-174, -17], [-256, -19]], [[-174, -31], [-252, -32]]], arms: [[[3, -16], [48, -11]], [[8, -160], [10, -186]]] }) }],
  complex: [{ at: 0, right: 6, draw: (c) => rig(c, { hip: [-52, -146], lean: 82, leg: { to: [-10, -14] }, arm: { to: [16, -30] }, bell: true, back: -26, tilt: 26 }) }, { at: 1, right: 10, draw: (c) => rig(c, { hip: [6, -184], lean: -18, leg: { to: [-6, -14] }, arm: { a: [172, 176] }, bell: true, tilt: 10 }) }],
};
WRONG['tempo-pushup'] = WRONG.pushup;
export const wrongFor = (id: string) => WRONG[id] ?? (['bw-squat', 'goblet-squat'].includes(id) ? WRONG.squat : ['reverse-lunge', 'split-squat-hold', 'db-reverse-lunge'].includes(id) ? WRONG.lunge : id === 'glute-bridge' ? WRONG.bridge : id === 'knee-raise' ? WRONG.kneeRaise : id === 'complex-knees' ? WRONG.complex : id === 'assisted-pullup' ? [] : []);
