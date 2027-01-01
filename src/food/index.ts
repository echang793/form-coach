import { Ate } from '../coach/body';
import { getLang, Lang } from '../i18n';
import LIST from './foods.json';
import USDA from './usda.json';

/** kcal and protein (`p`, in grams) are for 100 g. `g` is a normal serving, `one` a single piece or slice, `cup` a US cup. `est` means it isn't in the USDA list. */
export type Food = { id: string; en: string[]; zh: string[]; k: number; p: number; g: number; one?: number; cup?: number; est?: number };
export const FOODS = LIST as Food[];
const BY = new Map(FOODS.map((f) => [f.id, f]));
export const foodById = (id?: string) => (id ? BY.get(id) : undefined);
const tenth = (n: number) => Math.round(n * 10) / 10;
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
export const foodName = (a: Pick<Ate, 'id' | 'name'>, lang: Lang = getLang()) => { const f = foodById(a.id); return f ? (lang === 'zh' ? f.zh[0] : cap(f.en[0])) : a.name; };
/** One tap of the plus button: one egg or slice when it comes in pieces, otherwise half a serving. */
export const stepOf = (a: Ate) => { const f = foodById(a.id); return f ? (f.one && f.one >= 20 ? f.one : f.g / 2) : Math.max(5, a.g / 2); };
export const withGrams = (a: Ate, g: number): Ate => ({ ...a, g: Math.round(g), kcal: a.g ? Math.round((a.kcal / a.g) * g) : a.kcal, ...(a.p !== undefined && a.g ? { p: tenth((a.p / a.g) * g) } : {}) });
/** Grams of protein. Null when it isn't known, as for foods she typed the calories for. */
export const proteinIn = (a: Ate): number | null => a.p ?? (foodById(a.id) ? tenth((foodById(a.id)!.p * a.g) / 100) : null);
export const ate = (f: Food, g = f.g): Ate => ({ id: f.id, name: cap(f.en[0]), g: Math.round(g), kcal: Math.round((f.k * g) / 100), p: tenth((f.p * g) / 100) });
/** "2 pieces, 100 g" in either language. */
export function portion(a: Ate, lang: Lang = getLang()): string {
  const f = foodById(a.id); const zh = lang === 'zh'; if (!a.g) return ''; const grams = zh ? `${a.g} 克` : `${a.g} g`;
  const n = f?.one && f.one >= 20 ? a.g / f.one : f ? a.g / f.g : 0; const r = Math.round(n * 10) / 10; if (!r) return grams;
  const word = f?.one && f.one >= 20 ? (zh ? '个' : r === 1 ? 'piece' : 'pieces') : zh ? '份' : r === 1 ? 'serving' : 'servings'; return zh ? `${r} ${word}，${grams}` : `${r} ${word}, ${grams}`;
}

const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, dozen: 12, half: 0.5, quarter: 0.25, couple: 2, few: 3, some: 1, 半: 0.5, 一: 1, 两: 2, 兩: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 几: 3 };
type Unit = 'one' | 'cup' | 'bowl' | 'plate' | 'glass' | 'can' | 'bottle' | 'tbsp' | 'tsp' | 'oz' | 'g' | 'lb' | 'kg' | 'ml' | 'handful' | 'serving' | 'liang' | 'jin';
const EN_UNIT: [RegExp, Unit][] = [[/^(slices?|pieces?|pcs?|sticks?|strips?|links?|patty|patties|fillets?|ears?|scoops?|rolls?|bars?|cookies?|wedges?)$/, 'one'], [/^cups?$/, 'cup'], [/^bowls?$/, 'bowl'], [/^plates?$/, 'plate'], [/^(glass|glasses|mugs?)$/, 'glass'], [/^cans?$/, 'can'], [/^bottles?$/, 'bottle'], [/^(tbsps?|tablespoons?|spoonfuls?|spoons?)$/, 'tbsp'], [/^(tsps?|teaspoons?)$/, 'tsp'], [/^(oz|ounces?)$/, 'oz'], [/^(g|grams?)$/, 'g'], [/^(lbs?|pounds?)$/, 'lb'], [/^(kg|kilos?)$/, 'kg'], [/^ml$/, 'ml'], [/^handfuls?$/, 'handful'], [/^(servings?|portions?|orders?|sides?)$/, 'serving']];
const ZH_UNIT: [string, Unit][] = [['毫升', 'ml'], ['公斤', 'kg'], ['汤匙', 'tbsp'], ['茶匙', 'tsp'], ['盎司', 'oz'], ['克', 'g'], ['斤', 'jin'], ['碗', 'bowl'], ['杯', 'cup'], ['盘', 'plate'], ['碟', 'serving'], ['份', 'serving'], ['勺', 'tbsp'], ['罐', 'can'], ['听', 'can'], ['瓶', 'bottle'], ['把', 'handful'], ['片', 'one'], ['块', 'one'], ['个', 'one'], ['個', 'one'], ['只', 'one'], ['根', 'one'], ['条', 'one'], ['串', 'one'], ['颗', 'one'], ['粒', 'one'], ['张', 'one'], ['角', 'one'], ['两', 'liang']];
function grams(f: Food, n: number | null, u: Unit | null, size: number): number {
  const cup = f.cup ?? Math.min(240, Math.max(f.g, 120)); const q = n ?? 1;
  const each: Record<Unit, number> = { one: f.one ?? f.g, cup, bowl: Math.max(cup * 1.5, f.g > 250 ? f.g : 0), plate: Math.max(f.g, cup * 1.5), glass: f.cup ?? 240, can: 355, bottle: 500, tbsp: cup / 16 > 20 ? 15 : Math.max(8, cup / 16), tsp: 5, oz: 28.35, g: 1, lb: 453.6, kg: 1000, ml: 1, handful: 30, serving: f.g, liang: 50, jin: 500 };
  if (u) return q * each[u] * (['g', 'oz', 'lb', 'kg', 'ml', 'liang', 'jin'].includes(u) ? 1 : size);
  // "2 eggs" counts eggs. "half pizza slice" and "chicken" fall back to a serving.
  return (n !== null && f.one ? q * f.one : q * f.g) * size;
}

const norm = (t: string) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/½/g, ' 1/2 ').replace(/¼/g, ' 1/4 ').replace(/¾/g, ' 3/4 ').replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
  // Fractions become decimals first, because a slash also separates foods.
  .replace(/(?:(\d+)\s+)?(\d+)\s*\/\s*([1-9]\d*)/g, (_, w, x, y) => String(Math.round((Number(w ?? 0) + Number(x) / Number(y)) * 100) / 100));
/** Every name, longest first, so "fried rice" wins over "rice". */
const NAMES = FOODS.flatMap((f) => [...f.en.map((n) => ({ n, f, zh: false })), ...f.zh.map((n) => ({ n, f, zh: true }))]).sort((a, b) => b.n.length - a.n.length)
  .map((x) => ({ ...x, r: x.zh ? null : new RegExp(`(^|[^a-z])(${x.n}(?:e?s)?)(?![a-z])`, 'g') }));
const SPLIT = /[,;\n/+&，、；。!！]|\.(?!\d)|\b(?:and|with|plus|then)\b|和|加上|加|配|跟|还有|以及|与/;
const NOT = /\b(no|without|hold the)\s+(\w+\s+)?$|(没有|不加|不要|无)\s*$/;
const JUNK = /\b(of|the|my|i|had|ate|eat|drank|for|breakfast|lunch|dinner|snack|some|little|bit|fresh|grilled|baked|steamed|roasted|boiled|cooked|plain|homemade|topped|on|in|side|top|style|regular|medium|large|small|big|just|about|also|was|it|to|today|from|restaurant|extra|hot|cold|iced?|leftover|mixed|sliced|chopped|whole|low|fat|free|organic|sauce|no|without)\b|我|吃了|喝了|吃|喝|早餐|早饭|午餐|午饭|中午|晚餐|晚饭|晚上|今天|了|的|一些|一点|点|大约|还|有|大|小|中|清炒|炒|煮|蒸|烤|煎|炸/g;

function amount(text: string, zh: boolean, last = true): { n: number | null; u: Unit | null; size: number } {
  const size = /\b(large|big|huge|xl)\b|大/.test(text) ? 1.35 : /\b(small|little|mini|tiny)\b|小/.test(text) ? 0.7 : 1; let n: number | null = null; let u: Unit | null = null;
  const frac = [...text.matchAll(/(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)|(\d+(?:\.\d+)?)/g)]; const f = frac[last ? frac.length - 1 : 0];
  if (f) n = f[4] ? Number(f[4]) : Number(f[1] ?? 0) + Number(f[2]) / Number(f[3]);
  if (zh) {
    if (n === null) { const m = /(半|[一两兩二三四五六七八九十几])\s*(?=大|小)?/.exec(text); if (m) n = NUM[m[1]]; if (/十[一二三四五]/.test(text)) n = 10 + NUM[/十(.)/.exec(text)![1]]; if (/个半|碗半|杯半/.test(text) && n !== null) n += 0.5; }
    // 两 is both "two" and a unit of 50 g, so it is only a unit after a number.
    for (const [w, unit] of ZH_UNIT) if (w === '两' ? /[\d一二三四五六七八九十半]两/.test(text) : text.includes(w)) { u = unit; break; }
  } else for (const w of text.replace(/(\d)([a-z])/g, '$1 $2').split(/[^a-z\d]+/)) {
    const unit = EN_UNIT.find(([r]) => r.test(w))?.[1]; if (unit) u = unit; else if (!f && w in NUM) n = w === 'half' || w === 'quarter' || n === null ? NUM[w] : n * (NUM[w] === 1 ? 1 : NUM[w]);
  }
  return { n, u, size };
}
const single = (w: string) => (w.length > 4 && /(ches|shes|sses|xes|oes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
let index: { d: string; k: number; g: number; p: number; w: string[] }[] | null = null;
/** Made on first use, so opening the app stays quick. */
const lookup = () => (index ??= (USDA as [string, number, number, number][]).map(([d, k, g, p]) => ({ d, k, g, p, w: d.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 1).map(single) })));
/** Looks through the whole USDA survey list for something the short list doesn't have. */
function search(text: string, q: string): Ate | null {
  const words = text.replace(JUNK, ' ').split(/[^a-z]+/).filter((w) => w.length > 2 && !(w in NUM) && !EN_UNIT.some(([r]) => r.test(w))).map(single); if (!words.length) return null;
  const hits = lookup().filter((x) => words.every((w) => x.w.includes(w))); if (!hits.length) return null;
  const best = hits.reduce((a, b) => { const s = (x: typeof a) => (x.w[0] === words[0] ? 0 : 3) + x.w.length; return s(b) < s(a) ? b : a; });
  const { n, u, size } = amount(q, false); const g = Math.round(grams({ id: '', en: [], zh: [], k: best.k, p: best.p, g: best.g }, n, u, size)); return { name: best.d, g, kcal: Math.round((best.k * g) / 100), p: tenth((best.p * g) / 100) };
}
/** Reads "a bowl of rice and chicken with lettuce" or "两个包子和一杯豆浆". Anything it doesn't know is handed back, never guessed. */
export function readMeal(input: string): { items: Ate[]; unknown: string[] } {
  const text = norm(input).slice(0, 400); let mask = text; const found: { at: number; end: number; f: Food; zh: boolean }[] = [];
  for (const x of NAMES) {
    if (x.zh) { let i = mask.indexOf(x.n); while (i >= 0) { const end = i + x.n.length; if (x.n.length > 1 || aloneZh(mask, i)) { found.push({ at: i, end, f: x.f, zh: true }); mask = mask.slice(0, i) + '\u0000'.repeat(x.n.length) + mask.slice(end); } i = mask.indexOf(x.n, end); } continue; }
    x.r!.lastIndex = 0; let m = x.r!.exec(mask);
    while (m) { const at = m.index + m[1].length; const end = at + m[2].length; found.push({ at, end, f: x.f, zh: false }); mask = mask.slice(0, at) + '\u0000'.repeat(end - at) + mask.slice(end); x.r!.lastIndex = 0; m = x.r!.exec(mask); }
  }
  found.sort((a, b) => a.at - b.at); const out: { at: number; a: Ate }[] = []; const unknown: string[] = [];
  found.forEach((x, i) => {
    const before = text.slice(i ? found[i - 1].end : 0, x.at); if (NOT.test(before)) return;
    const near = before.split(SPLIT).pop() ?? ''; const after = (text.slice(x.end, found[i + 1]?.at ?? text.length).split(SPLIT)[0] ?? '').trim();
    let q = amount(near, x.zh); if (q.n === null && q.u === null && after) { const t = amount(after, x.zh, false); if (t.u || (t.n !== null && /^[\d半一两二三四五六七八九十x×]/.test(after))) q = { ...t, size: q.size === 1 ? t.size : q.size }; }
    out.push({ at: x.at, a: ate(x.f, grams(x.f, q.n, q.u, q.size)) });
  });
  // "Chicken pot pie" is one dish, not chicken and then pie. When foods touch with nothing between them, try the whole name first.
  for (let i = 0; i + 1 < found.length; i++) {
    let j = i; while (j + 1 < found.length && !found[j + 1].zh && !SPLIT.test(text.slice(found[j].end, found[j + 1].at)) && !/\b(no|without)\b/.test(text.slice(found[j].end, found[j + 1].at))) j++;
    if (j > i && !found[i].zh) { const from = found[i].at; const to = found[j].end; const hit = search(text.slice(from, to), text.slice(i ? found[i - 1].end : 0, from).split(SPLIT).pop() ?? ''); if (hit) { for (let k = out.length - 1; k >= 0; k--) if (out[k].at >= from && out[k].at < to) out.splice(k, 1); out.push({ at: from, a: hit }); } }
    i = j;
  }
  // Whatever is left between the foods that were recognized.
  let pos = 0; for (const chunk of mask.split(SPLIT)) {
    const at = mask.indexOf(chunk, pos); pos = at + chunk.length; if (chunk.includes('\u0000')) continue; if (/\b(no|without|hold the)\b|没有|不加|不要/.test(chunk)) continue;
    const rest = chunk.replace(JUNK, ' ').replace(/[\d\s.]+/g, ' ').replace(/[半一两二三四五六七八九十几个碗杯片块只根条份盘勺克瓶罐]/g, '').trim(); if (rest.length < 2 || rest.split(' ').every((w) => w in NUM || EN_UNIT.some(([r]) => r.test(w)))) continue;
    const hit = /[a-z]{3}/.test(rest) ? search(chunk, chunk) : null; if (hit) out.push({ at, a: hit }); else unknown.push(chunk.trim());
  }
  return { items: out.sort((a, b) => a.at - b.at).map((x) => x.a), unknown };
}
/** One-character names such as 鱼 or 饭 count only on their own, so 鱼香茄子 is not read as fish. */
function aloneZh(t: string, i: number) { const near = (c: string | undefined) => !c || !/[\u4e00-\u9fff]/.test(c) || /[个碗杯片块只根条份盘勺克瓶罐两斤半一二三四五六七八九十和加配跟与吃喝了的大小煎炒蒸煮烤炸]/.test(c); return near(t[i - 1]) && near(t[i + 1]); }
