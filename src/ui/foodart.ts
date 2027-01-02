import type { Node } from './figure';

/** Food seen from above, drawn from what is really in the meal. Each piece is about 40 units wide around 0,0, and the plate is 100 wide. */
type Art = () => Node[];
const o = (x: number, y: number, rx: number, ry: number, fill: string, t?: string, op?: number): Node => ({ k: 'ellipse', x, y, rx, ry, fill, ...(t ? { t } : {}), ...(op ? { op } : {}) });
const b = (x: number, y: number, w: number, h: number, r: number, fill: string, t?: string): Node => ({ k: 'rect', x, y, w, h, r, fill, ...(t ? { t } : {}) });
const p = (d: string, fill?: string, stroke?: string, sw?: number, t?: string): Node => ({ k: 'path', d, ...(fill ? { fill } : {}), ...(stroke ? { stroke, sw } : {}), ...(t ? { t } : {}) }) as Node;

const egg: Art = () => [p('M-17 2C-20 -12 -6 -19 4 -16C17 -15 21 -3 17 7C14 18 0 18 -8 15C-14 14 -16 9 -17 2Z', '#FFFFFF'), p('M-17 2C-16 12 -8 15 -8 15C0 18 14 18 17 7C14 12 2 15 -6 11C-12 9 -16 6 -17 2Z', '#E9E4D8'), o(1, 0, 8, 8, '#FFB627'), o(-1.5, -2.5, 2.6, 2, '#FFD978')];
const rounds = (skin: string, flesh: string, seed: string, r = 11): Art => () => ([[-9, 5], [9, 7], [0, -8]] as const).flatMap(([x, y]) => [o(x, y, r, r, skin), o(x, y, r - 2.4, r - 2.4, flesh), ...[0, 1, 2, 3, 4].map((i) => o(x + 4.6 * Math.cos(i * 1.257), y + 4.6 * Math.sin(i * 1.257), 1.3, 1.3, seed))]);
const tree = (head: string, light: string, stalk: string): Art => () => [b(-4, 2, 8, 16, 4, stalk), b(-11, 0, 6, 12, 3, stalk, 'rotate(-38 -8 6)'), b(5, 0, 6, 12, 3, stalk, 'rotate(38 8 6)'), o(-11, -3, 9, 8, head), o(11, -3, 9, 8, head), o(0, -9, 11, 10, head), o(0, 0, 10, 6, head), ...([[-12, -6], [-2, -13], [5, -8], [12, -5], [-4, -4]] as const).map(([x, y]) => o(x, y, 2.8, 2.4, light))];
const LEAF1 = 'M0 17C-15 8 -15 -10 0 -19C15 -10 15 8 0 17Z';
const leaves = (dark: string, light: string, vein: string): Art => () => [[-48, -7, 3], [46, 7, 3], [0, 0, -3]].flatMap(([a, x, y], i) => [p(LEAF1, i === 2 ? light : dark, undefined, undefined, `translate(${x} ${y}) rotate(${a}) scale(0.9)`), p('M0 15V-12M0 4L-6 -3M0 4L6 -3', undefined, vein, 1.6, `translate(${x} ${y}) rotate(${a}) scale(0.9)`)]);
const strips = (c: string, edge: string, n = 4): Art => () => Array.from({ length: n }, (_, i) => { const x = (i - (n - 1) / 2) * 9; return [b(x - 4.6, -16 + Math.abs(x) * 0.18, 9.4, 32 - Math.abs(x) * 0.36, 4.6, edge, `rotate(12 ${x} 0)`), b(x - 4.6, -16 + Math.abs(x) * 0.18, 6.6, 32 - Math.abs(x) * 0.36, 3.6, c, `rotate(12 ${x} 0)`)]; }).flat();
const cubes = (c: string, side: string): Art => () => ([[-10, 4, 8], [8, 7, -14], [-1, -11, 20], [13, -8, 40]] as const).flatMap(([x, y, a]) => [b(x - 7.5, y - 6, 15, 15, 3.4, side, `rotate(${a} ${x} ${y})`), b(x - 7.5, y - 8, 15, 14, 3.4, c, `rotate(${a} ${x} ${y})`)]);
const SPOTS = [[-13, 2], [-5, -12], [7, -11], [14, -1], [4, 1], [-4, 5], [-10, 13], [3, 14], [13, 11], [-14, -8]] as const;
const dots = (c: string, light: string, rx = 4.8, ry = 4): Art => () => SPOTS.flatMap(([x, y], i) => [o(x, y, rx, ry, c, `rotate(${i * 47} ${x} ${y})`), o(x - 1.3, y - 1.3, rx * 0.34, ry * 0.3, light)]);
const fish = (c: string, line: string, edge: string): Art => () => [p('M-20 6C-20 -6 -8 -13 6 -12C18 -11 22 -3 20 4C17 13 2 14 -8 13C-15 13 -20 11 -20 6Z', edge), p('M-20 3C-20 -8 -8 -15 6 -14C18 -13 22 -5 20 1C17 9 2 10 -8 9C-15 9 -20 8 -20 3Z', c), p('M-11 -8C-7 -4 -7 2 -10 6M-2 -11C3 -6 3 2 -1 7M8 -11C12 -6 12 1 9 6', undefined, line, 2)];
const shrimp: Art = () => [[-9, 4, 0], [9, 6, 130], [1, -10, 250]].flatMap(([x, y, a]) => [p('M-6 6C-13 -2 -6 -11 2 -9C10 -7 10 2 4 6', undefined, '#FF9A7B', 7, `translate(${x} ${y}) rotate(${a})`), p('M-7 1L-2 -1M-4 -6L-1 -2M3 -8L2 -3', undefined, '#FFD3C2', 1.8, `translate(${x} ${y}) rotate(${a})`), o(5, 8, 3.4, 2.4, '#E8613F', `translate(${x} ${y}) rotate(${a})`)]);
const spears = (c: string, tip: string): Art => () => [-12, -6, 0, 6, 12].flatMap((x, i) => { const t = `rotate(${(i - 2) * 5} ${x} 0)`; return [b(x - 2.3, -14, 4.6, 32, 2.3, c, t), o(x, -14, 3.2, 5.4, tip, t)]; });
const bread = (crust: string, crumb: string): Art => () => [p('M-17 -6C-21 -16 -8 -19 0 -18C8 -19 21 -16 17 -6L16 14Q16 18 12 18H-12Q-16 18 -16 14Z', crust), p('M-13.5 -6C-17 -13 -6 -15.5 0 -15C6 -15.5 17 -13 13.5 -6L13 12Q13 15 10 15H-10Q-13 15 -13 12Z', crumb), ...([[-6, -6], [5, -9], [7, 4], [-4, 7]] as const).map(([x, y]) => o(x, y, 1.7, 1.2, crust, undefined, 0.5))];
const bun: Art = () => [o(0, 2, 19, 17, '#E6DCC8'), o(0, 0, 19, 16.5, '#FFF9EC'), p('M-8 -3C-4 -9 4 -9 8 -3M-5 1C-2 -3 2 -3 5 1', undefined, '#E1D5BD', 1.8)];
const potato = (skin: string, flesh: string): Art => () => [o(0, 2, 20, 14, skin), o(0, 0, 20, 13.5, skin), p('M-15 0C-8 -8 8 -8 15 0C8 7 -8 7 -15 0Z', flesh), p('M-9 0H9', undefined, '#FFFFFF', 2.2)];
const mushrooms: Art = () => [[-9, 4, -18], [9, 5, 20], [0, -9, 0]].flatMap(([x, y, a]) => [b(-3.4, 0, 6.8, 11, 3, '#F3E6D2', `translate(${x} ${y}) rotate(${a})`), p('M-11 2C-11 -8 -5 -11 0 -11C5 -11 11 -8 11 2C7 4 -7 4 -11 2Z', '#B98A64', undefined, undefined, `translate(${x} ${y}) rotate(${a})`), p('M-7 -3C-6 -7 -3 -8 0 -8', undefined, '#D9B08C', 2, `translate(${x} ${y}) rotate(${a})`)]);
const PEAR = 'M0 -19C8 -19 8 -9 12 -2C17 8 10 18 0 18C-10 18 -17 8 -12 -2C-8 -9 -8 -19 0 -19Z';
const avocado: Art = () => [p(PEAR, '#3F7D4E'), p(PEAR, '#DDE99A', undefined, undefined, 'translate(0 0.6) scale(0.85)'), p(PEAR, '#F2F0B4', undefined, undefined, 'translate(0 1.4) scale(0.66)'), o(0, 6, 6.4, 6.4, '#8C5A3C'), o(-2, 4, 2, 1.6, '#B98A64')];
const pear: Art = () => [p(PEAR, '#B7CE5A'), p('M7 12C11 8 11 2 8 -2', undefined, '#9AB53F', 2.6), p('M0 -18C0 -22 2 -24 4 -25', undefined, '#7A5234', 2.4), p('M3 -21C9 -26 14 -22 14 -19C10 -17 5 -18 3 -21Z', '#549F7E')];
const ball = (c: string, shade: string, light: string): Art => () => [o(0, 1, 17, 16, shade), o(-1, 0, 16, 15, c), o(-6, -6, 4, 3, light), p('M0 -14C0 -18 2 -20 4 -21', undefined, '#7A5234', 2.4), p('M3 -17C9 -22 14 -18 14 -15C10 -13 5 -14 3 -17Z', '#549F7E')];
const berries: Art = () => [[-10, 4, -14], [10, 5, 16], [0, -9, 0]].flatMap(([x, y, a]) => { const t = `translate(${x} ${y}) rotate(${a})`; return [p('M0 12C-7 7 -10 1 -9 -4C-7 -9 7 -9 9 -4C10 1 7 7 0 12Z', '#F0503C', undefined, undefined, t), ...([[-3, -1], [3, -1], [0, 4]] as const).map(([q, r]) => o(q, r, 0.9, 1.3, '#FFD978', t)), p('M-7 -7C-3 -10 3 -10 7 -7L2 -5L0 -3L-2 -5Z', '#549F7E', undefined, undefined, t)]; });
const cup = (fill: string, ring: string): Art => () => [o(0, 1, 18, 18, '#B9C7EA'), o(0, 0, 17, 17, '#FFFFFF'), o(0, 0, 13.5, 13.5, ring), o(0, 0.8, 13, 12.6, fill), p('M-7 -5C-4 -8 1 -9 4 -8', undefined, '#FFFFFF', 2)];
const dip = (c: string, swirl: string): Art => () => [o(0, 1, 16, 16, '#B9C7EA'), o(0, 0, 15, 15, '#FFFFFF'), o(0, 0, 12, 12, c), p('M-6 1C-5 -6 5 -6 5 0C5 4 -1 4 -1 0', undefined, swirl, 2.2)];
const roll: Art = () => [b(-20, -9, 40, 19, 9.5, '#D9B07A'), b(-20, -10, 40, 18, 9, '#F3D9AC'), o(-17, -1, 6, 9, '#FFF3DA'), o(-17, -3, 3, 3, '#7CC3A0'), o(-17, 2, 2.6, 2.6, '#F0503C'), ...([[-4, -4], [6, 1], [13, -5]] as const).map(([x, y]) => o(x, y, 2.4, 1.6, '#D9B07A'))];
const halves = (skin: string, flesh: string, pit: string): Art => () => ([[-9, 4], [9, 3], [0, -9]] as const).flatMap(([x, y]) => [o(x, y, 10.5, 10.5, skin), o(x, y, 8.6, 8.6, flesh), o(x, y, 2.8, 2.8, pit)]);

/** Foods with a picture of their own. Similar foods share one. */
const PIECES: [string, Art][] = [
  ['egg fried-egg scrambled-eggs omelette', egg], ['tomato', rounds('#E5402F', '#F4705A', '#FFD9A0')], ['cucumber zucchini', rounds('#549F7E', '#D6EDC4', '#A6CF9B')], ['banana', rounds('#F6D35B', '#FFF1B8', '#D9B04A')], ['carrots', rounds('#F08A35', '#FFA95C', '#F08A35', 9)], ['orange', rounds('#F58B2B', '#FFB45C', '#FFDCA8', 12)], ['onion', rounds('#C98BC0', '#F6E3F2', '#DDB4D8', 10)],
  ['broccoli', tree('#3F9A5F', '#69BC80', '#A9D39A')], ['cauliflower', tree('#F1E9D3', '#FFFFFF', '#CFE0A8')], ['spinach kale lettuce plain-salad salad vegetables', leaves('#3F9A5F', '#62B877', '#BFE6BE')], ['bok-choy cabbage celery', leaves('#8CCB7C', '#CDEBB0', '#FFFFFF')], ['peppers', strips('#F4705A', '#D4452F', 5)], ['asparagus green-beans', spears('#5FAE62', '#3F8A4D')],
  ['chicken-breast chicken-thigh turkey pork', strips('#F2CE9F', '#C98F55')], ['steak beef', strips('#B5604A', '#7C3A2C')], ['salmon', fish('#FF9A76', '#FFD3C2', '#E56F4C')], ['fish', fish('#F6EBD6', '#DCCBAA', '#CDB88F')], ['tuna', dots('#E3B7A4', '#F7DDD2', 6.5, 4)], ['shrimp', shrimp], ['tofu', cubes('#FFF6DF', '#E2CB96')], ['sweet-potato', cubes('#F59348', '#CC6B25')], ['pineapple mango', cubes('#FFD34D', '#E3A92B')], ['baked-potato', potato('#B98A5A', '#FFE9A8')],
  ['beans', dots('#4A2F3A', '#8A6674', 5.2, 3.6)], ['chickpeas', dots('#E9BE74', '#FBE3B4')], ['edamame peas', dots('#6DBB5A', '#B5E3A0')], ['corn', dots('#FFC93C', '#FFEBA6', 4, 3.6)], ['blueberries', dots('#4657B8', '#93A2EE')], ['almonds walnuts peanuts', dots('#B5763F', '#DDA876', 6, 3.8)], ['granola', dots('#C98F4E', '#EAC690', 4, 3.2)], ['mushrooms', mushrooms], ['avocado', avocado],
  ['whole-wheat-bread', bread('#A8703C', '#DDAE76')], ['bread', bread('#C98F4E', '#F7E0B6')], ['steamed-bun', bun], ['tortilla', roll], ['apple', ball('#EF5A48', '#C93C2E', '#FFA698')], ['pear', pear], ['peach', halves('#F58B5B', '#FFC27A', '#A8552F')], ['strawberries', berries], ['soy-milk milk skim-milk', cup('#FFF7E4', '#EADFC6')], ['hummus', dip('#E8C88C', '#C79F58')], ['peanut-butter', dip('#C98F4E', '#A06A30')],
];
const ART = new Map(PIECES.flatMap(([ids, art]) => ids.split(' ').map((id) => [id, art] as const)));
const wavy = (c: string): Node[] => [-24, -14, -4, 6, 16, 26].map((y) => { const w = Math.sqrt(Math.max(0, 31 * 31 - y * y)); return p(`M${-w} ${y}C${-w * 0.5} ${y - 9} ${-w * 0.2} ${y + 9} ${w * 0.15} ${y}S${w * 0.7} ${y - 7} ${w} ${y}`, undefined, c, 2.6); });
const grains = (c: string): Node[] => Array.from({ length: 34 }, (_, i) => { const r = 5.3 * Math.sqrt(i + 0.5); const a = i * 2.39996; return o(r * Math.cos(a), r * Math.sin(a), 2.5, 1.3, c, `rotate(${i * 53} ${r * Math.cos(a)} ${r * Math.sin(a)})`); });
/** Foods that fill the bowl, with the rest on top. */
const FILL: Record<string, [string, () => Node[]]> = {
  'white-rice': ['#FFFFFF', () => grains('#DDE3F2')], 'brown-rice': ['#E5CFA6', () => grains('#C4A571')], quinoa: ['#F0DDB0', () => grains('#CFAE6C')], oatmeal: ['#EAD3AC', () => grains('#CDAE7C')], congee: ['#FBF5E6', () => grains('#E6DCC2')], lentils: ['#B9763F', () => grains('#8F5526')],
  noodles: ['#FFE6A3', () => wavy('#E9B94F')], pasta: ['#FFD98A', () => wavy('#E0A23C')], 'greek-yogurt': ['#FFFFFF', () => [p('M-17 2C-15 -17 15 -17 15 0C15 13 -4 13 -4 1C-4 -5 5 -5 5 0', undefined, '#DDE6FA', 4)]], yogurt: ['#FFFFFF', () => [p('M-17 2C-15 -17 15 -17 15 0C15 13 -4 13 -4 1C-4 -5 5 -5 5 0', undefined, '#DDE6FA', 4)]], 'cottage-cheese': ['#FFFFFF', () => grains('#E2E8F7')],
};
/** Where up to four pieces sit, and how big. */
const SPREAD: Record<string, [number, number, number][]> = {
  '1': [[0, 0, 1.35]], '2': [[-16, -3, 0.92], [16, 4, 0.92]], '3': [[-15, -9, 0.78], [16, -8, 0.78], [0, 16, 0.78]], '4': [[-15, -14, 0.68], [15, -14, 0.68], [-15, 15, 0.68], [15, 15, 0.68]],
};
const shift = (n: Node, x: number, y: number, k: number): Node => ({ ...n, t: `translate(${x} ${y}) scale(${k})${n.t ? ` ${n.t}` : ''}` });
export const hasArt = (id: string) => ART.has(id) || id in FILL;
/** A plate or bowl holding these foods, biggest first. Null when none of them has a picture. */
export function dish(ids: (string | undefined)[]): Node[] | null {
  const known = ids.filter((id): id is string => !!id && hasArt(id)); if (!known.length) return null;
  const base = known.find((id) => id in FILL); const top = known.filter((id) => ART.has(id)).slice(0, 4);
  const bowl: Node[] = base ? [o(0, 3, 45, 45, '#8FA8DE'), o(0, 0, 45, 45, '#FFFFFF'), o(0, 0, 38.5, 38.5, '#C9D6F5'), o(0, 0, 37.5, 37.5, FILL[base][0]), ...FILL[base][1]()] : [o(0, 3, 46, 46, '#A9BBE6'), o(0, 0, 46, 46, '#FFFFFF'), o(0, 0, 35, 35, '#E6ECFB'), o(0, 0.8, 34, 34, '#F7F9FF')];
  return [...bowl, ...(top.length ? SPREAD[top.length].flatMap(([x, y, k], i) => ART.get(top[i])!().map((n) => shift(n, x, y, k))) : [])];
}
