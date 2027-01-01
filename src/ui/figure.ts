import { FormId, Joint, Still } from '../engine/types';
import { Look } from './theme';

/**
 * Draws a person from joint positions. The poses below move the joints, and a form check can
 * pass in her own tracked joints, so the same figure shows both the example and her set.
 */
export type P2 = [number, number];
export type Node =
  | { k: 'path'; d: string; fill?: string; stroke?: string; sw?: number; op?: number; t?: string; clip?: string }
  | { k: 'ellipse'; x: number; y: number; rx: number; ry: number; fill: string; op?: number; t?: string }
  | { k: 'rect'; x: number; y: number; w: number; h: number; r: number; fill: string; t?: string };
type W = [number, number, number];
export type Joints = { sho: P2; hip: P2; kne: P2; ank: P2; elb: P2; wri: P2; kne2?: P2; ank2?: P2; elb2?: P2; wri2?: P2 };
export type Options = { tilt?: number; foot?: number; foot2?: number; hand?: 'fist' | 'palm'; handTurn?: number; back?: number; bell?: boolean };

const rad = (d: number) => (d * Math.PI) / 180;
const n1 = (v: number) => Math.round(v * 10) / 10;
export const mix = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** 0 points straight down and + swings forward. */
export const polar = (p: P2, a: number, l: number): P2 => [p[0] + l * Math.sin(rad(a)), p[1] + l * Math.cos(rad(a))];
/** The middle joint of a two-part limb. `pick` chooses which way it bends. */
export function bend(a: P2, b: P2, la: number, lb: number, pick: (p: P2, q: P2) => boolean): P2 {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]; const d = Math.min(Math.hypot(dx, dy) || 1e-6, la + lb - 0.01);
  const x = (la * la - lb * lb + d * d) / (2 * d); const h = Math.sqrt(Math.max(0, la * la - x * x)); const l = Math.hypot(dx, dy) || 1e-6;
  const [ux, uy] = [dx / l, dy / l]; const p: P2 = [a[0] + ux * x - uy * h, a[1] + uy * x + ux * h]; const q: P2 = [a[0] + ux * x + uy * h, a[1] + uy * x - ux * h];
  return pick(p, q) ? p : q;
}
export const forward = (p: P2, q: P2) => p[0] > q[0];
export const backward = (p: P2, q: P2) => p[0] < q[0];
export const upward = (p: P2, q: P2) => p[1] < q[1];

function spline(p: W[], n = 8): W[] {
  const q = [p[0], ...p, p[p.length - 1]]; const out: W[] = [];
  for (let i = 1; i < q.length - 2; i++) for (let k = 0; k < n; k++) {
    const t = k / n;
    out.push([0, 1, 2].map((d) => 0.5 * (2 * q[i][d] + (q[i + 1][d] - q[i - 1][d]) * t + (2 * q[i - 1][d] - 5 * q[i][d] + 4 * q[i + 1][d] - q[i + 2][d]) * t * t + (3 * q[i][d] - q[i - 1][d] - 3 * q[i + 1][d] + q[i + 2][d]) * t ** 3)) as W);
  }
  out.push(p[p.length - 1]); return out;
}
function smooth(pts: P2[]): string {
  const last = pts[pts.length - 1]; let d = `M${n1((pts[0][0] + last[0]) / 2)} ${n1((pts[0][1] + last[1]) / 2)}`;
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; d += `Q${n1(a[0])} ${n1(a[1])} ${n1((a[0] + b[0]) / 2)} ${n1((a[1] + b[1]) / 2)}`; });
  return `${d}Z`;
}
/** A shape of changing width around a curved center line. `shift` slides it sideways to make a shadow. */
function ribbon(p: W[], shift = 0, fade = 0, capStart = true): string {
  const s = spline(p); const L: P2[] = []; const R: P2[] = [];
  s.forEach(([x, y, w], i) => {
    const a = s[Math.max(0, i - 1)]; const b = s[Math.min(s.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; const c = shift * w * (1 + fade * 0.75 * Math.max(0, 1 - i / (s.length * 0.42)));
    L.push([x + nx * (w / 2 + c), y + ny * (w / 2 + c)]); R.push([x - nx * (w / 2 - c), y - ny * (w / 2 - c)]);
  });
  const cap = (i: number, j: number): P2[] => {
    const [x, y, w] = s[i]; const l = Math.hypot(x - s[j][0], y - s[j][1]) || 1; const [dx, dy] = [(x - s[j][0]) / l, (y - s[j][1]) / l];
    return [1, 2, 3, 4, 5].map((k) => { const t = (Math.PI * k) / 6; return [x + (-dy * Math.cos(t) + dx * Math.sin(t)) * (w / 2), y + (dx * Math.cos(t) + dy * Math.sin(t)) * (w / 2)]; });
  };
  const thin = (v: P2[]) => v.filter((_, i) => i % 2 === 0 || i === v.length - 1);
  return smooth([...thin(L), ...cap(s.length - 1, s.length - 2), ...thin([...R].reverse()), ...(capStart ? cap(0, 1) : [])]);
}
export function limb(p: W[], fill: string, shade?: string, side = 1, fade = 0, capStart = true): Node[] {
  const d = ribbon(p, 0, 0, capStart);
  return [{ k: 'path', d, fill }, ...(shade ? [{ k: 'path' as const, d: ribbon(p, side * 0.62, fade, capStart), fill: shade, clip: d }] : [])];
}
export const at = (x: number, y: number, turn: number, nodes: Node[], flip = 1): Node[] => nodes.map((n) => ({ ...n, t: `translate(${n1(x)} ${n1(y)}) rotate(${n1(turn)}) scale(${flip} 1)` }));
export const line = (d: string, stroke: string, sw: number): Node => ({ k: 'path', d, stroke, sw });
export const fill = (d: string, f: string): Node => ({ k: 'path', d, fill: f });
export const dot = (x: number, y: number, rx: number, ry: number, f: string, op?: number): Node => ({ k: 'ellipse', x, y, rx, ry, fill: f, op });

const manHead = (c: Look): Node[] => [
  fill('M-9 2C-19 -8 -21 -28 -13 -39C-5 -49 11 -49 17 -39C19.5 -35 19 -31 19.5 -28C21.5 -25 25 -22 25 -19.8C25 -18.3 22 -17.8 21 -17.3C22.3 -16 22.3 -14.5 21.2 -13.5C22 -12 21.5 -10.5 20.5 -10C21.5 -4 18.5 0 12 0C6 0 1.5 -3.5 -1 -7L-2 3Z', c.skin),
  fill('M18 -36C21 -46 13 -55 -1 -54C-15 -53 -23.5 -43 -22 -28C-21.5 -20 -19 -14 -15 -10C-11.5 -12 -9.5 -16 -9 -22C-8 -25 -5 -25 -4.5 -29C-3.5 -35 2 -37 8 -37.5C12 -38 15 -37.5 18 -36Z', c.hair),
  line('M-14 -41C-9 -47 0 -49 9 -46', c.hair2, 2.2), dot(-2, -20, 3.8, 5.2, c.skin), line('M-2.5 -22.5C0 -22 0 -19 -1.5 -18', c.skin2, 1.3),
  dot(15, -24, 1.9, 2.5, c.eye), line('M10.5 -30.5C12.5 -32 16 -32 18.2 -30.6', c.hair, 2.7), line('M20.5 -12.5C18.5 -11.8 17 -12 15.5 -12.8', '#B45A42', 1.6),
];
export const headNodes = (c: Look): Node[] => c.man ? manHead(c) : [
  dot(-21, -45, 11.5, 11.5, c.hair), line('M-28 -50C-26 -55 -19 -56 -15 -52', c.hair2, 2),
  fill('M-9 0C-19 -8 -21 -28 -13 -39C-5 -49 11 -49 17 -39C19.5 -35 19 -31 19.5 -28C21 -25 24 -22 24 -20C24 -18.5 21.5 -18 20.5 -17.5C22 -16 22 -14.5 20.8 -13.5C21.8 -12 21 -10.5 19.8 -10C20.5 -5 17 -1.5 11 -2C6 -2.5 2 -5 0 -8L-2 2Z', c.skin),
  fill('M16.5 -40C19 -44 12 -52 0 -51.5C-15 -51 -23 -40 -21.5 -26C-21 -17 -17 -9 -11 -5C-7 -8 -6 -13 -5.5 -18C-5 -25 1 -27 5 -32C8 -36 12 -38 16.5 -40Z', c.hair),
  line('M-15 -36C-11 -44 -2 -47 7 -45', c.hair2, 2.2), dot(-1, -20, 3.6, 5, c.skin), line('M-1.5 -22.5C1 -22 1 -19 -0.5 -18', c.skin2, 1.3),
  dot(14.8, -24, 1.9, 2.7, c.eye), line('M11.5 -26.5C13 -28 15.5 -28 17.2 -26.8', c.eye, 1.5), line('M10.5 -32C12.5 -33.8 15.5 -33.8 17.5 -32.5', c.hair, 1.8),
  line('M20 -13.6C18.5 -12.8 17 -13 16 -13.8', '#C4684E', 1.5), dot(10, -16, 3.6, 3.6, '#FF7D5C', 0.35),
];
export const shoe = (c: Look, far = false): Node[] => { const s = far ? c.soleFar : c.sole; return [fill('M-9 -7C-12 0 -12 7 -11 10H27C30 5 24 1 18 0C13 -1 9 -5 8 -9Z', far ? c.shoeFar : c.shoe), fill('M-11.5 9H28C30 14 27 15 24 15H-9C-12 15 -12.5 12 -11.5 9Z', s), line('M7 0L10.5 -4M12 2.5L15.5 -0.5', s, 2)]; };
export const fist = (f: string, f2: string): Node[] => [{ k: 'rect', x: -9, y: -9.5, w: 18, h: 19, r: 7.5, fill: f }, line('M-4 -8.5V-1M0.5 -9V-1M5 -8.5V-1', f2, 1.3)];
export const palm = (f: string): Node[] => [fill('M-6 -5C2 -7 12 -6 20 -3C23 -1.5 22 2 19 2.5C10 5 1 6 -6 5Z', f)];
export const bell = (c: Look): Node[] => [dot(0, 0, 14, 14, c.metal), dot(0, 0, 8.5, 8.5, c.metal2), dot(0, 0, 3, 3, c.metal3)];

/** Tests set this to read the joints behind each drawing. */
export const probe: { joints: Joints | null; back: number } = { joints: null, back: 0 };
export function person(j: Joints, c: Look, o: Options = {}): Node[] {
  probe.joints = j; probe.back = o.back ?? 0;
  const { sho: S, hip: H } = j; const l = Math.hypot(S[0] - H[0], S[1] - H[1]) || 1; const [ux, uy] = [(S[0] - H[0]) / l, (S[1] - H[1]) / l]; const [fx, fy] = [-uy, ux];
  const pt = (t: number, off = 0): P2 => [S[0] - ux * l * t + fx * off, S[1] - uy * l * t + fy * off];
  const back = o.back ?? 0; const foot = o.foot ?? 0; const turn = (Math.atan2(ux, -uy) * 180) / Math.PI + (o.tilt ?? 0);
  const nb = pt(-0.06, -1); const hd: P2 = [nb[0] + Math.sin(rad(turn)) * 17, nb[1] - Math.cos(rad(turn)) * 17];
  const leg = (k: P2, a: P2, f: string, sh: string | undefined, turnFoot: number, far: boolean): Node[] => {
    const m = (p: P2, w: number): W => [p[0], p[1], w];
    // Shorts, so the knee and calf are bare.
    if (c.man) return [...at(a[0], a[1], turnFoot, shoe(c, far)), ...limb([m(mix(H, k, 0.5), 35), m(mix(H, k, 0.82), 31), m(k, 28), m(mix(k, a, 0.3), 30), m(mix(k, a, 0.72), 19), m(mix(k, a, 0.93), 14.5)], far ? c.far : c.skin, far ? undefined : c.skin2, -1, 1), ...limb([m(pt(0.97, -3), 45), m(mix(H, k, 0.3), 45), m(mix(H, k, 0.62), 40)], f, sh, -1, 1)];
    return [...at(a[0], a[1], turnFoot, shoe(c, far)), ...limb([m(pt(0.97, -3), 46), m(mix(H, k, 0.35), 43), m(mix(H, k, 0.8), 30), m(k, 27), m(mix(k, a, 0.3), 28), m(mix(k, a, 0.72), 18), m(mix(k, a, 0.93), 14)], f, sh, -1, 1)];
  };
  const arm = (e: P2, w: P2, f: string, sh: string | undefined, far: boolean): Node[] => {
    const m = (p: P2, wd: number): W => [p[0], p[1], wd]; const a = (Math.atan2(w[1] - e[1], w[0] - e[0]) * 180) / Math.PI; const [x, y] = mix(e, w, 1.08);
    const body = c.man ? [...limb([m(pt(0.045, 1), 25), m(mix(S, e, 0.45), 24), m(e, 17.5), m(mix(e, w, 0.3), 19), m(mix(e, w, 0.95), 12)], f, sh, -1, 1), ...limb([m(pt(0.05, 1), 28), m(mix(S, e, 0.3), 27.5)], far ? c.top2 : c.top, far ? undefined : c.top2, -1, 1)]
      : limb([m(pt(0.045, 1), 22), m(mix(S, e, 0.45), 20.5), m(e, 15.5), m(mix(e, w, 0.3), 16.5), m(mix(e, w, 0.95), 10.5)], f, sh, -1, 1);
    if (o.hand === 'palm') return [...body, ...at(w[0], w[1], o.handTurn ?? a, palm(f))];
    return [...(o.bell && far ? at(x, y, 0, bell(c)) : []), ...body, ...at(x, y, a + 90, fist(f, c.skin2)), ...(o.bell && !far ? [...at(x, y, 0, bell(c)), ...at(x, y, a + 90, [line('M-8 -6H8M-8.5 -1.5H8.5M-8 3H7', f, 4.2)])] : [])];
  };
  const w3 = (p: P2, w: number): W => [p[0], p[1], w];
  return [
    ...(j.elb2 && j.wri2 ? arm(j.elb2, j.wri2, c.far, undefined, true) : []),
    ...(j.kne2 && j.ank2 ? leg(j.kne2, j.ank2, c.legFar, undefined, o.foot2 ?? foot, true) : []),
    ...limb(c.man ? [w3(pt(0.04), 25), w3(mix(pt(0.04), hd, 0.55), 20.5), w3(mix(pt(0.04), hd, 1.12), 20)] : [w3(pt(0.04), 21), w3(mix(pt(0.04), hd, 0.55), 16.5), w3(mix(pt(0.04), hd, 1.12), 17)], c.skin, c.skin2, 1),
    ...at(hd[0], hd[1], turn, headNodes(c)),
    ...limb(c.man ? [w3(pt(0), 31), w3(pt(0.2, 3 + back * 0.3), 50), w3(pt(0.42, 2 + back * 0.7), 47), w3(pt(0.68, back), 41), w3(pt(0.9, -1 + back * 0.3), 43)] : [w3(pt(0), 27), w3(pt(0.2, 3 + back * 0.3), 44), w3(pt(0.42, 2 + back * 0.7), 40), w3(pt(0.68, -1 + back), 34), w3(pt(0.88, -2 + back * 0.3), 42)], c.top, c.top2, -1),
    ...leg(j.kne, j.ank, c.leg, c.leg2, foot, false),
    ...limb(c.man ? [w3(pt(0.82, -1 + back * 0.5), 42.5), w3(pt(0.9, -2 + back * 0.3), 44), w3(pt(0.98, -3), 45)] : [w3(pt(0.7, -1 + back), 33.5), w3(pt(0.85, -2 + back * 0.3), 41), w3(pt(0.98, -3), 46)], c.leg, c.leg2, -1, 0, false),
    ...arm(j.elb, j.wri, c.skin, c.skin2, false),
  ];
}

/** Seen from behind. e = 0 is a full hang and 1 is chin over the bar. The bar is at y = 40. */
export function pullup(e: number, c: Look): Node[] {
  const y = (1 - e) * 40; const sh = (n: Node[]): Node[] => n.map((v) => ({ ...v, t: `translate(0 ${n1(y)})${v.t ? ` ${v.t}` : ''}` }));
  const back = 'M130 88C116 90 100 92 86 98C78 102 78 112 84 122C90 140 96 160 97 178C98 190 95 198 93 208H167C165 198 162 190 163 178C164 160 170 140 176 122C182 112 182 102 174 98C160 92 144 90 130 88Z';
  const clip = (d: string, f: string): Node => ({ k: 'path', d, fill: f, clip: back });
  const arms = ([1, -1] as const).flatMap((s): Node[] => {
    const X = (x: number) => 130 + s * (x - 130); const S: P2 = [92, 108 + y]; const H: P2 = [62, 46]; const E = bend(S, H, 46, 63, backward);
    const m = (p: P2, w: number): W => [X(p[0]), p[1], w];
    const big = c.man ? 1.15 : 1;
    return [...limb([m(S, 25 * big), m(mix(S, E, 0.45), 23 * big), m(E, 16 * big)], c.skin, c.skin2, s), ...(c.man ? limb([m([S[0] + 4, S[1] + 3], 32), m(mix(S, E, 0.34), 30)], c.top, c.top2, s) : []), ...limb([m(E, 16 * big), m(mix(E, H, 0.33), 18.5 * big), m(mix(E, H, 0.75), 13.5 * big), m(H, 10.5 * big)], c.skin, c.skin2, -s), ...at(X(62), 40, 0, fist(c.skin, c.skin2))];
  });
  return [
    { k: 'rect', x: -14, y: 34, w: 288, h: 11, r: 5.5, fill: c.metal }, { k: 'rect', x: -14, y: 35.5, w: 288, h: 3, r: 1.5, fill: c.metal3 },
    ...sh([
      ...at(136, 352, 168, shoe(c, true)), ...limb([[146, 226, 50], [150, 262, 44], [147, 300, 31], [144, 326, 27], [134, 346, 20]], c.man ? c.skin2 : c.leg2), ...(c.man ? limb([[146, 226, 51], [149, 262, 48]], c.leg2) : []),
      ...at(118, 358, -168, shoe(c), -1), ...limb([[114, 226, 50], [110, 262, 45], [113, 302, 32], [116, 328, 28], [120, 350, 19]], c.man ? c.skin : c.leg, c.man ? c.skin2 : c.leg2, 1), ...(c.man ? limb([[114, 226, 51], [110.5, 264, 49]], c.leg, c.leg2, 1) : []),
      fill('M94 202C86 220 84 243 95 253C107 262 123 258 130 247C137 258 153 262 165 253C176 243 174 220 166 202Z', c.leg), line('M130 222V244', c.leg2, 2.5),
      fill('M119 66H141V96H119Z', c.skin2), ...(c.man ? [fill(back, c.top), clip('M150 96C160 130 160 180 150 214H190V90Z', c.top2), line('M130 112V198', c.top2, 2.5), fill('M117 82C120 94 140 94 143 82Z', c.skin2), line('M110 116C103 122 102 132 107 139M150 116C157 122 158 132 153 139', c.top2, 2.5)] : [fill(back, c.skin), line('M112 104C104 110 102 120 107 128M148 104C156 110 158 120 153 128', c.skin2, 2.5),
      clip('M108 84C113 104 116 118 104 132C96 140 88 142 80 140V214H180V140C172 142 164 140 156 132C144 118 147 104 152 84H143C143 98 138 106 130 106C122 106 117 98 117 84Z', c.top), clip('M150 140C158 160 158 186 152 214H182V130Z', c.top2), line('M130 118V196', c.top2, 2.5)]),
      fill('M92 200C116 206 144 206 168 200L169 210C144 216 116 216 91 210Z', c.leg2),
    ]),
    ...arms,
    ...sh([
      dot(108.5, 60, 4, 6, c.skin), dot(151.5, 60, 4, 6, c.skin), ...(c.man ? [fill('M110 50C110 74 120 82 130 82C140 82 150 74 150 50Z', c.skin2), fill('M130 27C115 27 108 39 109 53C109.5 62 112 68 117 71C125 74 135 74 143 71C148 68 150.5 62 151 53C152 39 145 27 130 27Z', c.hair), line('M118 44C120 37 126 34 132 34', c.hair2, 2.2)]
        : [fill('M130 28C115 28 108 40 109 55C110 70 118 80 130 81C142 80 150 70 151 55C152 40 145 28 130 28Z', c.hair), dot(130, 29, 12, 12, c.hair), line('M121 26C124 20 134 19 139 25M117 46C119 39 124 36 129 36', c.hair2, 2.2)]),
    ]),
  ];
}

export const [TOR, THI, SHI, UPP, FOR] = [96, 88, 84, 58, 50];
export type Pose = { nodes: Node[]; floor?: { x: number; w: number } };
export const mixN = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const swing = (x: number) => (1 - Math.cos(Math.PI * clamp01(x))) / 2;

/**
 * A two-part limb that never stretches. If the target is out of reach, the end stops where a
 * straight limb would. `side` 1 bends like an elbow and -1 like a knee, whichever way she faces.
 */
export function limbTo(a: P2, b: P2, la: number, lb: number, side: 1 | -1): [P2, P2] {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(dx, dy) || 1e-6; const d = Math.max(Math.abs(la - lb) + 0.5, Math.min(l, la + lb - 0.05)); const [ux, uy] = [dx / l, dy / l];
  const x = (la * la - lb * lb + d * d) / (2 * d); const h = Math.sqrt(Math.max(0, la * la - x * x)) * side;
  return [[a[0] + ux * x - uy * h, a[1] + uy * x + ux * h], [a[0] + ux * d, a[1] + uy * d]];
}
/** Where a limb goes: to a point, or by two angles where 0 hangs down and + is forward. */
export type Aim = { to: P2 } | { a: [number, number] };
export type Rig = { hip: P2; lean: number; leg: Aim; leg2?: Aim; arm: Aim; arm2?: Aim; armSide?: 1 | -1; legSide?: 1 | -1 } & Options;
const aim = (r: P2, t: Aim, la: number, lb: number, side: 1 | -1): [P2, P2] => { if ('to' in t) return limbTo(r, t.to, la, lb, side); const q = polar(r, t.a[0], la); return [q, polar(q, t.a[1], lb)]; };
const beside = (t: Aim, dx: number, dy = 0): Aim => ('to' in t ? { to: [t.to[0] + dx, t.to[1] + dy] } : t);
export const shoulderOf = (hip: P2, lean: number): P2 => polar(hip, 180 - lean, TOR);
/** Every side-view pose is built here, so bone lengths are the same in every frame of every exercise. */
export function rig(c: Look, o: Rig): Node[] {
  const S = shoulderOf(o.hip, o.lean); const [kne, ank] = aim(o.hip, o.leg, THI, SHI, o.legSide ?? -1); const [elb, wri] = aim(S, o.arm, UPP, FOR, o.armSide ?? 1);
  const [kne2, ank2] = aim(o.hip, o.leg2 ?? beside(o.leg, 8, 1), THI, SHI, o.legSide ?? -1); const [elb2, wri2] = aim(S, o.arm2 ?? beside(o.arm, 7), UPP, FOR, o.armSide ?? 1);
  return person({ sho: S, hip: o.hip, kne, ank, elb, wri, kne2, ank2, elb2, wri2 }, c, o);
}
export const FOOT: P2 = [0, -14];
export const UP: P2 = [0, -185.5];

/** A straight body turning around the feet (or knees). Returns the hip and lean for shoulders at height `y`. */
export function plankLine(end: P2, y: number, length = TOR + THI + SHI): { hip: P2; lean: number; sho: P2 } {
  const dx = Math.sqrt(Math.max(0, length * length - (end[1] - y) ** 2)); const sho: P2 = [end[0] + dx, y]; return { sho, hip: mix(sho, end, TOR / length), lean: (Math.atan2(dx, end[1] - y) * 180) / Math.PI };
}
/** Straight arms with the weights just in front of the legs, the whole way down. */
export function hug(hip: P2, lean: number, ank: P2, gap = 24): P2 {
  const S = shoulderOf(hip, lean); const [k] = limbTo(hip, ank, THI, SHI, -1); const L = UPP + FOR - 1; let y = S[1] + L; let x = S[0];
  for (let i = 0; i < 12; i++) { const on = y < k[1] ? hip[0] + ((k[0] - hip[0]) * clamp01((y - hip[1]) / (k[1] - hip[1]))) : k[0] + ((ank[0] - k[0]) * clamp01((y - k[1]) / (ank[1] - k[1]))); x = Math.min(on + gap, S[0] + L * 0.6); y = S[1] + Math.sqrt(L * L - (x - S[0]) ** 2); }
  return [x, y];
}
/** One dumbbell held upright at the chest. */
export const goblet = (c: Look, x: number, y: number, turn: number): Node[] => at(x, y, turn, [{ k: 'rect', x: -4, y: -16, w: 8, h: 32, r: 3, fill: c.metal3 }, { k: 'rect', x: -14, y: -25, w: 28, h: 13, r: 5, fill: c.metal }, { k: 'rect', x: -14, y: 13, w: 28, h: 13, r: 5, fill: c.metal }]);

export function squatPose(e: number, c: Look, held: 'goblet' | 'reach', bottom: P2 = [-47, -91], lean = 30): Node[] {
  const hip: P2 = [mixN(0, bottom[0], e), mixN(UP[1], bottom[1], e)]; const l = mixN(2, lean, e);
  if (held === 'reach') return rig(c, { hip, lean: l, leg: { to: FOOT }, arm: { a: [mixN(6, 84, e), mixN(12, 90, e)] }, tilt: -20 * e });
  const S = shoulderOf(hip, l); const r = rad(l); const W: P2 = [S[0] + 33 * Math.cos(r) - 24 * Math.sin(r), S[1] + 33 * Math.sin(r) + 24 * Math.cos(r)];
  const body = rig(c, { hip, lean: l, leg: { to: FOOT }, arm: { to: W }, arm2: { to: [W[0] + 3, W[1] - 2] }, tilt: -20 * e }); return [...goblet(c, W[0] + 7, W[1] - 2, l * 0.4), ...body];
}
export const HINGE = { hip: [-46, -172] as P2, lean: 80 };
export function hingePose(e: number, c: Look, o: Partial<Rig> = {}): Node[] {
  const hip: P2 = [mixN(0, HINGE.hip[0], e), mixN(UP[1], HINGE.hip[1], e)]; const lean = mixN(2, HINGE.lean, e);
  return rig(c, { hip, lean, leg: { to: FOOT }, arm: { to: hug(hip, lean, FOOT) }, tilt: -14 * e, bell: true, ...o });
}
export function lungePose(e: number, c: Look, bells: boolean): Node[] {
  // The foot steps back first, then she drops straight down between her feet.
  const step = swing(e / 0.6); const hip: P2 = [mixN(0, -84, swing(e / 0.85)), mixN(UP[1], -105, e * e * (3 - 2 * e))]; const lean = mixN(2, 8, e);
  const back: P2 = [mixN(8, -166, step), mixN(-13, -31, step) - 20 * Math.sin(Math.PI * clamp01(e / 0.6))];
  return rig(c, { hip, lean, leg: { to: FOOT }, leg2: { to: back }, foot2: 58 * step, arm: bells ? { a: [3, 4] } : { a: [mixN(4, 14, e), mixN(12, 62, e)] }, arm2: bells ? { a: [7, 8] } : undefined, bell: bells });
}
const TOES: P2 = [-248, -22];
export function pushupPose(e: number, c: Look, bells: boolean, knees = false, sag = 0): Node[] {
  const end: P2 = knees ? [-174, -15] : TOES; const p = plankLine(end, mixN(bells ? -129 : -116.5, bells ? -58 : -48, e), knees ? TOR + THI : undefined); const top = plankLine(end, bells ? -129 : -116.5, knees ? TOR + THI : undefined); const W: P2 = [top.sho[0] - 2, bells ? -22 : -9];
  const hip: P2 = [p.hip[0], p.hip[1] + sag]; const lean = sag ? (Math.atan2(p.sho[0] - hip[0], hip[1] - p.sho[1]) * 180) / Math.PI : p.lean;
  return rig(c, { hip, lean, leg: knees ? { a: [-(180 - p.lean) + 90 + 0, -96] } : { to: end }, ...(knees ? { leg: aimKnee(hip, end) } : {}), arm: { to: W }, arm2: { to: [W[0] + 8, W[1]] }, foot: knees ? 108 : 78, tilt: -8, back: sag * 0.2, ...(bells ? { bell: true } : { hand: 'palm' as const, handTurn: 0 }) });
}
/** Thigh to a knee on the floor, with the lower leg resting behind it. */
export const aimKnee = (hip: P2, knee: P2): Aim => ({ a: [(Math.atan2(knee[0] - hip[0], knee[1] - hip[1]) * 180) / Math.PI, -94] });
export function plankPose(sag: number, c: Look, knees = false): Node[] {
  const end: P2 = knees ? [-174, -15] : [-262, -22]; const p = plankLine(end, -74, knees ? TOR + THI : undefined); const hip: P2 = [p.hip[0], p.hip[1] + sag]; const lean = (Math.atan2(p.sho[0] - hip[0], hip[1] - p.sho[1]) * 180) / Math.PI; const S = shoulderOf(hip, lean);
  const arm: Aim = { to: [S[0] + 49, -13] };
  return rig(c, { hip, lean, leg: knees ? aimKnee(hip, end) : { to: end }, arm, arm2: { to: [S[0] + 57, -15] }, tilt: -6, foot: knees ? 108 : 78, hand: 'palm', handTurn: 0, back: sag * 0.18 });
}
export const BRIDGE = { sho: [0, -30] as P2, foot: [171, -14] as P2 };
export function bridgePose(e: number, c: Look, o: Partial<Rig> = {}): Node[] {
  // At the top: shins upright, and shoulders, hips and knees in one line.
  const S = BRIDGE.sho; const y = mixN(-26, -65.5, e); const hip: P2 = [Math.sqrt(TOR * TOR - (y - S[1]) ** 2), y]; const lean = (Math.atan2(S[0] - hip[0], hip[1] - S[1]) * 180) / Math.PI;
  return rig(c, { hip, lean, leg: { to: BRIDGE.foot }, arm: { to: [105, -9] }, hand: 'palm', handTurn: 0, tilt: 20 * e, ...o });
}
export const chairFrame = (c: Look): Node[] => [{ k: 'rect', x: -48, y: -276, w: 9, h: 304, r: 4, fill: c.metal3 }, { k: 'rect', x: -42, y: -272, w: 20, h: 116, r: 9, fill: c.metal }, { k: 'rect', x: -40, y: -195, w: 96, h: 14, r: 7, fill: c.metal }];
export function raisePose(e: number, c: Look, straight: boolean, swingBack = 0): Node[] {
  // The hips tuck under as the knees come up. The back stays on the pad.
  const hip: P2 = [mixN(-2, 3, e), mixN(-166, -168, e)]; const lean = (Math.atan2(0 - hip[0], 95) * 180) / Math.PI;
  const thigh = mixN(3 - swingBack, straight ? 88 : 101, e); return [...chairFrame(c), ...rig(c, { hip, lean, leg: { a: straight ? [thigh, thigh + 1] : [thigh, mixN(1 - swingBack * 1.6, 6, e)] }, leg2: { a: straight ? [thigh - 3, thigh - 2] : [thigh - 3, mixN(3 - swingBack * 1.6, 8, e)] }, arm: { a: [0, 92] }, arm2: { a: [4, 92] }, foot: straight ? mixN(24, -52, e) : mixN(26, 14, e), back: -5 * e })];
}

// ---- The combo, as one unbroken round. Each frame is a position a coach would stop at.
type Frame = { hip: P2; lean: number; a: P2; b: P2; w: P2; fa: number; fb: number; tilt: number; knees?: number };
const FLOOR_W: P2 = [6, -22]; const NEAR: P2 = [-10, -14]; const FAR: P2 = [-2, -13];
function comboFrames(knees: boolean): Frame[] {
  const T = (y: number): Frame => { const p = plankLine(TOES, y); return { hip: [p.hip[0] - 14, p.hip[1]], lean: p.lean, a: [TOES[0] - 14, TOES[1]], b: [TOES[0] - 6, TOES[1]], w: FLOOR_W, fa: 78, fb: 78, tilt: -8 }; };
  const top = T(-129); const low = T(-58);
  const setup: Frame = { hip: [-78, -101], lean: 72, a: NEAR, b: FAR, w: FLOOR_W, fa: 0, fb: 0, tilt: -30 };
  const stand: Frame = { hip: UP, lean: 1, a: NEAR, b: FAR, w: [0, 0], fa: 0, fb: 0, tilt: 0 }; stand.hip = [-6, -185];
  const S = shoulderOf(stand.hip, 1); stand.w = polar(polar(S, 8, UPP), 12, FOR);
  const rack: Frame = { ...stand, w: polar(polar(S, 12, UPP), 158, FOR) }; const over: Frame = { ...stand, w: [S[0] + 3, S[1] - 107.9] };
  const half: Frame = { hip: [-52, -152], lean: 58, a: NEAR, b: FAR, w: hug([-52, -152], 58, NEAR, 20), fa: 0, fb: 0, tilt: -18 };
  const one: Frame = { hip: [-92, -104], lean: 76, a: [-128, -46], b: top.b, w: FLOOR_W, fa: 30, fb: 70, tilt: -16 };
  const oneIn: Frame = { hip: [-90, -98], lean: 74, a: NEAR, b: [-246, -24], w: FLOOR_W, fa: 0, fb: 66, tilt: -22 };
  const two: Frame = { hip: [-84, -100], lean: 73, a: NEAR, b: [-118, -44], w: FLOOR_W, fa: 0, fb: 30, tilt: -26 };
  const k = (f: Frame, y: number): Frame => { const p = plankLine([-168, -15], y, TOR + THI); return { ...f, hip: p.hip, lean: p.lean, knees: 1 }; };
  if (knees) return [top, k(top, -129), k(low, -58), k(top, -129), top, one, oneIn, two, setup, half, stand, rack, over, rack, stand, half, setup, two, oneIn, one, top];
  return [top, low, top, one, oneIn, two, setup, half, stand, rack, over, rack, stand, half, setup, two, oneIn, one, top];
}
/** Seconds for each part, and which teaching step it belongs to. */
const BEATS: [number, number][] = [[1.6, 0], [1.1, 0], [0.55, 1], [0.45, 1], [0.55, 1], [0.5, 1], [0.75, 2], [0.75, 2], [0.9, 3], [1.1, 4], [1.0, 5], [0.9, 5], [0.8, 6], [0.8, 6], [0.5, 7], [0.55, 7], [0.45, 7], [0.55, 7]];
const KNEE_BEATS: [number, number][] = [[0.7, 0], [1.5, 0], [1.1, 0], [0.7, 0], ...BEATS.slice(2)];
/** A short stop at the positions worth holding: bottom of the push-up, set to lift, tall, and overhead. */
const STOPS: Record<number, number> = { 0: 0.4, 1: 0.2, 6: 0.7, 8: 0.35, 10: 0.5 };
const beats = (knees: boolean) => (knees ? KNEE_BEATS : BEATS);
export const comboLength = (knees: boolean) => beats(knees).reduce((n, [s], i) => n + s + (STOPS[knees ? i - 2 : i] ?? 0), 0);
/** Turns seconds into a place in the round, with the stops included. */
export function comboAt(seconds: number, knees: boolean): { e: number; step: number } {
  let t = seconds % comboLength(knees); const all = beats(knees);
  for (let i = 0; i < all.length; i++) { const stop = STOPS[knees ? i - 2 : i] ?? 0; if (t < stop) return { e: i, step: i ? all[i - 1][1] : 0 }; t -= stop; if (t < all[i][0]) return { e: i + swing(t / all[i][0]) * 0.999, step: all[i][1] }; t -= all[i][0]; }
  return { e: 0, step: 0 };
}
export function comboPose(e: number, c: Look, knees = false): Node[] {
  const f = comboFrames(knees); const i = Math.min(f.length - 2, Math.floor(e)); const u = Math.min(1, e - i); const [p, q] = [f[i], f[i + 1]]; const m = (a: P2, b: P2) => mix(a, b, u);
  const hip = m(p.hip, q.hip); const lean = mixN(p.lean, q.lean, u); const kn = mixN(p.knees ?? 0, q.knees ?? 0, u);
  // On the way down and up the weights stay against the legs, and to the shoulders they follow the elbow.
  let w = m(p.w, q.w); const n = knees ? 2 : 0; const seg = i - n;
  if (seg === 7 || seg === 12) w = hug(hip, lean, NEAR, 20);
  const S = shoulderOf(hip, lean); if (seg === 8 || seg === 11) { const v = seg === 8 ? u : 1 - u; const E = polar(S, mixN(8, 12, v), UPP); w = polar(E, mixN(12, 158, v), FOR); }
  const flat = (a: P2): Aim => { if (!kn) return { to: a }; const K = aimKnee(hip, [-168, -15]) as { a: [number, number] }; const [kk, aa] = limbTo(hip, a, THI, SHI, -1); const t = [(Math.atan2(kk[0] - hip[0], kk[1] - hip[1]) * 180) / Math.PI, (Math.atan2(aa[0] - kk[0], aa[1] - kk[1]) * 180) / Math.PI]; return { a: [mixN(t[0], K.a[0], kn), mixN(t[1], K.a[1], kn)] }; };
  return rig(c, { hip, lean, leg: flat(m(p.a, q.a)), leg2: flat(m(p.b, q.b)), foot: mixN(mixN(p.fa, q.fa, u), 108, kn), foot2: mixN(mixN(p.fb, q.fb, u), 108, kn), arm: { to: w }, arm2: { to: [w[0] + 6, w[1]] }, tilt: mixN(p.tilt, q.tilt, u), bell: true });
}
/** Places in the round worth a still picture. */
export const COMBO = { set: 6, tall: 8, over: 10 };

/** e runs from 0 (rest) to 1 (hardest point). For the combo, e counts through its positions. */
/** The rest have their own entry in moves.ts. */
export type Drawn = Exclude<FormId, 'db-press' | 'lateral-raise' | 'side-plank' | 'hip-thrust' | 'db-row' | 'wall-sit'>;
export function pose(form: Drawn, e: number, c: Look): Pose {
  switch (form) {
    case 'pullup': return { nodes: pullup(e, c) };
    case 'plank': return { nodes: plankPose(Math.sin(e * Math.PI * 2) * 1.2, c), floor: { x: -285, w: 380 } };
    case 'pushup': return { nodes: pushupPose(e, c, false), floor: { x: -275, w: 350 } };
    case 'squat': return { nodes: squatPose(e, c, 'goblet') };
    case 'curl': return { nodes: rig(c, { hip: UP, lean: 1, leg: { to: FOOT }, arm: { a: [3, mixN(8, 142, e)] }, arm2: { a: [6, mixN(11, 142, e)] }, bell: true }) };
    case 'rdl': return { nodes: hingePose(e, c) };
    case 'lunge': return { nodes: lungePose(e, c, false) };
    case 'bridge': return { nodes: bridgePose(e, c), floor: { x: -100, w: 330 } };
    case 'kneeRaise': return { nodes: raisePose(e, c, false) };
    case 'complex': return { nodes: comboPose(e, c) };
  }
}
/** The space each exercise needs: x, y, width, height. */
export const BOX: Record<Drawn, [number, number, number, number]> = {
  pullup: [-14, 6, 288, 410], plank: [-292, -156, 394, 164], pushup: [-282, -200, 390, 208], squat: [-112, -372, 210, 382], curl: [-60, -372, 160, 382], rdl: [-114, -372, 250, 382],
  lunge: [-200, -372, 280, 382], bridge: [-116, -130, 344, 144], kneeRaise: [-66, -352, 210, 390], complex: [-296, -418, 400, 428],
};
/** The moment that best shows each exercise when nothing moves. */
export const KEY: Record<Drawn, number> = { pullup: 1, plank: 0, pushup: 0.75, squat: 1, curl: 0.85, rdl: 0.95, lunge: 1, bridge: 1, kneeRaise: 1, complex: COMBO.set + 0.35 };
export const ease = swing;

/** Turns her tracked joints from a side view into the same figure. Null when too much is hidden. */
export function fromStill(still: Still, form: FormId, c: Look): { nodes: Node[]; box: [number, number, number, number]; map: (p: P2) => P2; /** Where the working arm is, when the two arms do different things. */ arm?: Record<string, P2> } | null {
  const g = (n: string): P2 | null => {
    const l = still.pose[`l${n}` as Joint]; const r = still.pose[`r${n}` as Joint];
    const p = l && r ? mix(l, r, 0.5) : (l ?? r); return p ? [p[0] * still.aspect, p[1]] : null;
  };
  const [S, H, K, A, E, W0] = ['Sho', 'Hip', 'Kne', 'Ank', 'Elb', 'Wri'].map(g);
  if (!S || !H || !K || !A || !E || !W0) return null;
  const k = TOR / (Math.hypot(S[0] - H[0], S[1] - H[1]) || 1); const nose = still.pose.nose; const neck = still.pose.neck;
  const floor = form === 'plank' || form === 'pushup'; const face = form === 'bridge' || form === 'hip-thrust'; // on her back: head on the left, face up
  const flip = (face ? S[0] > K[0] : floor ? S[0] < A[0] : nose && neck ? nose[0] < neck[0] : false) ? -1 : 1;
  const map = (p: P2): P2 => [(p[0] - H[0]) * k * flip, (p[1] - H[1]) * k]; const j = { sho: map(S), hip: map(H), kne: map(K), ank: map(A), elb: map(E), wri: map(W0) };
  // In a row one hand rests on the bench, so the arms are drawn apart. The higher elbow is the one pulling.
  const one = (s: 'l' | 'r', n: 'Elb' | 'Wri') => { const p = still.pose[`${s}${n}`]; return p ? map([p[0] * still.aspect, p[1]]) : null; };
  const [le, re, lw, rw] = [one('l', 'Elb'), one('r', 'Elb'), one('l', 'Wri'), one('r', 'Wri')]; let arm: Record<string, P2> | undefined; let rest: Partial<Joints> = {};
  if (form === 'db-row' && le && re && lw && rw) { const l = le[1] <= re[1]; j.elb = l ? le : re; j.wri = l ? lw : rw; rest = { elb2: l ? re : le, wri2: l ? rw : lw }; arm = { Elb: j.elb, Wri: j.wri }; }
  const all = Object.values({ ...j, ...rest }) as P2[]; const xs = all.map((p) => p[0]); const ys = all.map((p) => p[1]);
  const box: [number, number, number, number] = [Math.min(...xs) - (face ? 84 : 44), Math.min(...ys) - (face ? 50 : floor ? 70 : 84), Math.max(...xs) - Math.min(...xs) + (face ? 130 : floor ? 116 : 88), Math.max(...ys) - Math.min(...ys) + (face ? 74 : floor ? 92 : 106)];
  const body = person({ ...j, ...rest }, c, floor ? { foot: 78, tilt: -6, hand: 'palm', ...(form === 'pushup' ? { handTurn: 0 } : {}) } : { ...(face ? { tilt: form === 'bridge' ? 24 : 8 } : {}), bell: ['curl', 'rdl', 'complex', 'db-press'].includes(form) });
  // Seen from the side, the pull-up bar is a round end in her hands.
  const bar: Node[] = form === 'pullup' ? [{ k: 'ellipse', x: j.wri[0], y: j.wri[1] - 4, rx: 9, ry: 9, fill: c.metal }, { k: 'ellipse', x: j.wri[0], y: j.wri[1] - 4, rx: 4, ry: 4, fill: c.metal3 }] : [];
  // One dumbbell only: in the working hand, or resting on her hips.
  const single: Node[] = form === 'db-row' || form === 'hip-thrust' ? [...at(j.wri[0], j.wri[1] + 4, 0, bell(c)), ...at(j.wri[0], j.wri[1] + 4, 0, [{ k: 'rect', x: -9, y: -7, w: 18, h: 14, r: 6, fill: c.skin }])] : [];
  return { nodes: [...body, ...bar, ...single], box, map, arm };
}
