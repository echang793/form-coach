import zh from './zh.json';

/**
 * Chinese (Simplified). The app writes, stores and tests everything in English, and this turns it into
 * Chinese at the moment it is shown. That way old workouts, form checks and chat switch language too.
 * `zh.json` holds fixed phrases. `TEMPLATES` holds phrases with a number or a name in them.
 */
export type Lang = 'en' | 'zh';
let lang: Lang = 'en';
export const getLang = () => lang;
export const setLang = (l: Lang) => { lang = l; };
/** What the phone is set to, used until she picks one herself. */
export const phoneLang = (): Lang => (typeof navigator !== 'undefined' && /^zh/i.test(navigator.language ?? '') ? 'zh' : 'en');

/** {n} is a number, {x} {y} {z} are translated as well, and {name} is kept exactly as typed. More specific ones come first. */
const TEMPLATES: [string, string][] = [
  // Amounts
  ['Add {n} calories', '添加 {n} 卡'], ['{n} seconds each side', '每侧 {n} 秒'], ['{n} reps each side', '每侧 {n} 次'], ['{n} rep each side', '每侧 {n} 次'],
  ['{n} seconds', '{n} 秒'], ['{n} reps', '{n} 次'], ['{n} rep', '{n} 次'], ['{n} rounds', '{n} 轮'], ['{n} sets', '{n} 组'], ['{n} set', '{n} 组'], ['{n} minutes', '{n} 分钟'], ['{n} min', '{n} 分钟'], ['{n} lb', '{n} 磅'], ['{n} kg', '{n} 公斤'], ['{n}s', '{n} 秒'], ['{n} s', '{n} 秒'],
  ['{n} workouts', '{n} 次训练'], ['{n} workout', '{n} 次训练'], ['{n} exercises\n{m} minutes', '{n} 个动作\n{m} 分钟'],
  ['{n} sets of {x}, {m} lb', '{n} 组，{x}，{m} 磅'], ['{n} sets of {x}, {m} kg', '{n} 组，{x}，{m} 公斤'], ['{n} sets of {x}', '{n} 组，{x}'],
  ['{n} lb for {m}', '{n} 磅 × {m} 次'], ['{n} kg for {m}', '{n} 公斤 × {m} 次'], ['{n} × {x}', '{n} × {x}'], ['{x} at {n} lb', '{x}，{n} 磅'], ['{x} at {n} kg', '{x}，{n} 公斤'], ['{n} to {m} lb', '{n} → {m} 磅'], ['{n} to {m} kg', '{n} → {m} 公斤'],
  ['lb each', '磅/只'], ['kg each', '公斤/只'],
  // Today and workouts
  ['Morning, {name}', '{name}，早上好'], ['Afternoon, {name}', '{name}，下午好'], ['Evening, {name}', '{name}，晚上好'], ['Nice work, {name}', '{name}，做得好'],
  ['Next: set {n} of {m}', '下一组：第 {n} 组，共 {m} 组'], ['Set {n} of {m}, {x}', '第 {n}/{m} 组，{x}'], ['Set {n} of {m}', '第 {n}/{m} 组'], ['Set {n} done, {x}. Undo', '第 {n} 组已完成，{x}。撤销'], ['Start set {n}', '开始第 {n} 组'], ['{x}, set {n}', '{x}，第 {n} 组'], ['Set {n}', '第 {n} 组'],
  ['Next: {n} sets of {x}, {y}', '接下来：{y}，{n} 组，{x}'], ['Next: {x}', '下一个：{x}'], ['Start {x}', '开始{x}'], ['Stop {x}?', '停止{x}？'], ['of {n} seconds', '目标 {n} 秒'], ['Your best: {x}', '你的最佳：{x}'], ['Best: {x}', '最佳：{x}'], ['{x} goal', '{x}目标'],
  ['Your goal is {n}', '你的目标是 {n} 次'], ['This week, work on your {x}', '本周重点改进：{x}'], ['{n} of {m}', '{n}/{m}'], ['Next step: {x}', '下一步：{x}'], ['{x} for {n} minutes', '{x} {n} 分钟'], ['Rest is over. {x}', '休息结束。{x}'], ['Rest is over', '休息结束'],
  ['More {x}', '增加{x}'], ['Less {x}', '减少{x}'], ['Add {x}', '添加{x}'], ['Use {x}', '改用{x}'],
  ['Last backup: {x}', '上次备份：{x}'],
  // Food and weight
  ['{n} easy moves, {m} seconds each. They get you ready for today\'s workout.', '{n} 个轻松的动作，每个 {m} 秒，为今天的训练做好准备。'], ['Move {n} of {m}', '第 {n}/{m} 个动作'],
  ['About {n} calories and {m} g of protein to go today.', '今天还差大约 {n} 卡和 {m} 克蛋白质。'], ['About {n} calories to go today. You already have enough protein.', '今天还差大约 {n} 卡。蛋白质已经够了。'],
  ['{x}: about the same since {name}.', '{x}：与{name}相比基本没变。'], ['{x}: {n} in smaller since {name}.', '{x}：比{name}小了 {n} 英寸。'], ['{x}: {n} in bigger since {name}.', '{x}：比{name}大了 {n} 英寸。'], ['{x}: {n} cm smaller since {name}.', '{x}：比{name}小了 {n} 厘米。'], ['{x}: {n} cm bigger since {name}.', '{x}：比{name}大了 {n} 厘米。'],
  ['Check that number. It should be between {n} in and {m} in.', '请检查这个数字，它应该在 {n} 到 {m} 英寸之间。'], ['Check that number. It should be between {n} cm and {m} cm.', '请检查这个数字，它应该在 {n} 到 {m} 厘米之间。'], ['Measure again around {name}. More often than that mostly shows noise.', '请在{name}前后再量一次。量得太频繁，看到的多半只是误差。'],
  ['Waist {n} in, Hips {m} in', '腰围 {n} 英寸，臀围 {m} 英寸'], ['Waist {n} cm, Hips {m} cm', '腰围 {n} 厘米，臀围 {m} 厘米'], ['Waist {n} in', '腰围 {n} 英寸'], ['Waist {n} cm', '腰围 {n} 厘米'], ['Hips {n} in', '臀围 {n} 英寸'], ['Hips {n} cm', '臀围 {n} 厘米'],
  ['of {n}', '目标 {n}'], ['{n} of {m} cal eaten', '已吃 {n} / {m} 卡'], ['{n} of {m} g', '{n} / {m} 克'], ['{n} of {m} portions', '{n} / {m} 份'], ['Protein goal reached on {n} of {m} finished days', '{m} 个记录完整的日子中，有 {n} 天达到蛋白质目标'], ['About {n} portions of fruit and vegetables a day', '平均每天约 {n} 份水果和蔬菜'], ['Aim for {n}', '目标是 {n} 份'], ['Your daily target is about {n} cal and {m} g of protein', '你每天的目标约为 {n} 卡和 {m} 克蛋白质'], ['For {n} day of planned meals, for one person', '{n} 天计划餐的用量，一人份'], ['For {n} days of planned meals, for one person', '{n} 天计划餐的用量，一人份'],
  ['{n} cal, {m} g protein', '{n} 卡，蛋白质 {m} 克'], ['{n} of about {m} g protein', '蛋白质 {n} / 约 {m} 克'], ['{n} of about {m} g', '{n} / 约 {m} 克'], ['{n} g protein', '蛋白质 {n} 克'], ['Forget {x}', '不再收藏{x}'], ['{n} of {m} cal', '{n} / {m} 卡'], ['{n} cal', '{n} 卡'], ['{n} calories', '{n} 卡'], ['calories eaten, of about {n}', '卡（已摄入），目标约 {n} 卡'],
  ['For your height, I can plan for {n} to {x}', '按你的身高，我可以为 {n} 到 {x}的目标制定计划'], ['{x} is too soon to be safe', '{x}太早了，不够安全'], ['At the fastest pace I\'d recommend, you\'d get there around {x}', '按我建议的最快速度，大约在{x}达到'], ['Losing or gaining faster mostly costs you muscle and makes it harder to keep', '更快地减重或增重，多半会损失肌肉，也更难保持'],
  ['Eat about {n} calories a day', '每天大约摄入 {n} 卡'], ['That\'s {n} less than you burn, which is around {x} a week', '比你的消耗少 {n} 卡，每周大约减 {x}'], ['That\'s {n} more than you burn, which is around {x} a week', '比你的消耗多 {n} 卡，每周大约增 {x}'], ['{x} to {y}', '从 {x}到 {y}'], ['Stay near {x}', '保持在 {x}左右'], ['You\'d reach {x} around {y}', '大约在{y}达到 {x}'],
  ['Stay near {x}, about {n} calories a day', '保持在 {x}左右，每天约 {n} 卡'], ['{x} to {y}, about {n} calories a day', '从 {x}到 {y}，每天约 {n} 卡'], ['• {x}', '• {x}'], ['Train {n} day a week, {m} minutes each, the whole way through', '全程每周训练 {n} 天，每次 {m} 分钟'], ['Train {n} days a week, {m} minutes each, the whole way through', '全程每周训练 {n} 天，每次 {m} 分钟'], ['It protects your muscle while your weight changes', '这能在体重变化时保护肌肉'],
  ['That\'s a big change from {x}', '这和 {x}相差很大'], ['If it\'s right, tap Save again', '如果没错，请再点一次“保存”'], ['Your body burns about {n} calories this day, with {m} from your workout', '你的身体这一天大约消耗 {n} 卡，其中 {m} 卡来自训练'], ['Your body burns about {n} calories this day', '你的身体这一天大约消耗 {n} 卡'],
  ['You finished {n} under your plan', '比计划少了 {n} 卡'], ['You finished {n} over', '比计划多了 {n} 卡'], ['One day doesn\'t change much, so carry on as normal tomorrow', '一天的影响不大，明天照常继续就好'], ['On this plan you\'d reach your goal around {x}', '按这个计划，大约在{x}达到目标'],
  ['{x} closer since you started', '自开始以来，离目标近了 {x}'], ['{x} the other way since you started', '自开始以来，朝相反方向变化了 {x}'], ['That\'s common early on', '刚开始时这很常见'], ['At a safe pace you\'d now get there around {x}, not {y}', '按安全的速度，现在大约在{x}达到，而不是{y}'],
  ['You logged food on {n} of 7 days', '7 天中有 {n} 天记录了饮食'], ['On days you finished, you ate about {n} calories on average', '在记录完整的日子里，平均每天摄入约 {n} 卡'], ['You\'ve logged {n} calories today, and your plan is about {m}', '你今天已记录 {n} 卡，计划约为 {m} 卡'],
  ['Ready, {name}', '{name}，准备好了'], ['{n} workouts a week, {m} minutes each', '每周 {n} 次训练，每次 {m} 分钟'], ['{n} workout a week, {m} minutes each', '每周 {n} 次训练，每次 {m} 分钟'], ['Remove {x}', '移除{x}'],
  // Form checks
  ['Learn the {x}', '学习{x}'], ['I\'ve left {x} movements out of your workouts', '我已把{x}类动作从你的训练中移除'], ['Changed at {n} seconds', '{n} 秒时发生变化'], ['Changed at the start', '一开始就发生变化'], ['Filmed from {x}', '拍摄角度：{x}'], ['{x}: film from {y}', '{x}：请从{y}拍摄'],
  ['{x} from the start', '{x}：从一开始'], ['{x} from about {n} seconds in', '{x}：从大约第 {n} 秒开始'], ['{x}: {n} of {m} reps', '{x}：{m} 次中有 {n} 次'], ['{x}: {n} of {m} rounds', '{x}：{m} 轮中有 {n} 轮'], ['{x}: {n} push-ups', '{x}：{n} 个俯卧撑'], ['{x}: {n} push-up', '{x}：{n} 个俯卧撑'],
  ['Next set, try this: {x}', '下一组试试这样：{x}'], ['No corrections in {x}', '{x}中没有需要纠正的地方'],
  ['{n}° above parallel', '高于水平 {n}°'], ['{n}° below parallel', '低于水平 {n}°'], ['Thighs {n}° below level', '大腿低于水平 {n}°'], ['Thighs {n}° above level', '大腿高于水平 {n}°'], ['{n}° forward', '前倾 {n}°'], ['{n}° bend', '弯曲 {n}°'], ['Torso moved {n}°', '躯干移动了 {n}°'], ['Elbows drifted about {n}°', '手肘偏移约 {n}°'], ['Elbows still bent about {n}°', '手肘仍弯曲约 {n}°'], ['Elbow still bent about {n}°', '手肘仍弯曲约 {n}°'], ['{n}° above your shoulders', '高于肩膀 {n}°'], ['{n}° below your shoulders', '低于肩膀 {n}°'], ['One arm {n}° higher', '一只手臂高出 {n}°'], ['Still leaning {n}°', '仍倾斜 {n}°'], ['Knees {n}% as wide as feet', '膝盖间距为双脚间距的 {n}%'],
  ['I couldn\'t see your {x}', '我看不到你的{x}'], ['Move the phone so your {x} stay in the picture the whole time', '移动手机，让你的{x}全程都在画面里'], ['This doesn\'t look like a {x}', '这看起来不像{x}'],
  ['Drawing of {x}', '示意图：{x}'], ['Picture of {x}', '图片：{x}'], ['Chart: hips level until about {n} seconds', '图表：髋部保持水平到大约第 {n} 秒'],
  // Lessons
  ['Step {n} of {m}, breathe in', '第 {n}/{m} 步，吸气'], ['Step {n} of {m}, breathe out', '第 {n}/{m} 步，呼气'], ['Step {n} of {m}', '第 {n}/{m} 步'], ['Show step {n}: {x}', '显示第 {n} 步：{x}'],
  // Progress and profile
  ['Was: {x}. Now: {y}', '之前：{x}。现在：{y}'], ['All {x} checks', '所有{x}检查'], ['{n} to work on', '{n} 处需要改进'], ['Bring back {x}', '恢复{x}'], ['Undo: {x} for {y}', '撤销：用{x}代替{y}'], ['{x} skin', '{x}皮肤'],
  ['{x}, you are here', '{x}（当前阶段）'], ['{x}, done', '{x}（已完成）'], ['Goal: {x}. Set it below', '目标：{x}。在下方设定'], ['Goal: {x}, in two workouts', '目标：两次训练都达到{x}'],
  // Reasons in the plan
  ['Stop at {n} seconds', '到 {n} 秒就停'], ['Staying here while you work on {x}', '在改进“{x}”期间，先保持现有强度'], ['An easier version while you work on {x}', '在改进“{x}”期间，先做简单一点的版本'],
  ['That felt easy last time, so {x}', '上次感觉轻松，所以{x}'], ['Two good sessions, so {x}', '连续两次完成得很好，所以{x}'], ['hold a little longer', '保持久一点'], ['go a little longer', '时间加长一点'], ['one more rep', '多做一次'],
  ['You reached {n} reps, so add {m} {x}, or use the next weight up', '你已经能做 {n} 次，所以加 {m} {x}，或使用下一档重量'], ['Pull-up plan, step {n} of 4', '引体向上计划，第 {n}/4 步'], ['Move up after two workouts at {x}', '两次训练都达到“{x}”后进入下一步'],
  // Coach chat
  ['{x} isn\'t in your next workout', '{x}不在你的下一次训练中'], ['Other ways to train it: {x}', '其他练法：{x}'], ['Your next workout has {x} for this', '你的下一次训练用{x}来练这个部位'], ['{x} is a good stand-in', '{x}是很好的替代动作'], ['Other options: {x}', '其他选择：{x}'],
  ['I don\'t have another option for {x} with your equipment and the movements you avoid', '按照你的器材和要避开的动作，没有其他可以替代{x}的选择'], ['Your pull-up plan has {n} sets of {x} next: {y}', '你的引体向上计划接下来是：{y}，{n} 组，{x}'], ['I can check: {x}', '我可以检查：{x}'],
  ['Next up is {x} for {n} minutes', '接下来是{x}，{n} 分钟'], ['Next up is {x}: {y}', '接下来是{x}：{y}'], ['I haven\'t checked your {x} yet', '我还没有检查过你的{x}'], ['Your last {x} check covered {y}', '你最近一次{x}检查分析了 {y}'], ['Work on: {x}', '需要改进：{x}'], ['You fixed {x} since the time before', '和上一次相比，你已经改进了：{x}'],
  ['Hi {name}', '{name}，你好'], ['Hi', '你好'], ['Here\'s my basic answer: {x}', '这是我的基本回答：{x}'],
  ['{x} ({y})', '{x}（{y}）'], ['{x}: {y}', '{x}：{y}'],
];

const clean = (t: string) => t.replace(/[’‘]/g, "'").toLowerCase();
const PHRASES = new Map(Object.entries(zh as Record<string, string>).map(([en, cn]) => [clean(en), cn]));
/** Phrases longer than this many sentences never occur, so longer runs are not tried. */
const MAX_RUN = 6;
type Rule = { test: RegExp; keys: string[]; out: string };
const RULES: Rule[] = TEMPLATES.map(([en, cn]) => {
  const keys: string[] = [];
  const source = clean(en).replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, (_, k: string) => { keys.push(k); return k === 'n' || k === 'm' ? '(-?\\d[\\d.,]*)' : '([\\s\\S]+?)'; });
  return { test: new RegExp(`^${source}$`, 'i'), keys, out: cn };
});

/** Two letters together, or the "s" in "30s". */
const english = /[A-Za-z]{2}|\d ?s\b/;
/** Words that stay as they are in Chinese. */
const KEEP = /iPhone|Safari|Anthropic|AI\b|Expo Go|iCloud|good-habits-backup/g;

function rule(t: string, loose: boolean): string | null {
  for (const { test, keys, out } of RULES) {
    const m = test.exec(t); if (!m) continue;
    // A value may hold whole sentences only when it closes the Chinese phrase too. Otherwise the rest would land after them.
    if (keys.some((k, i) => k !== 'name' && /[.!?](\s|$)/.test(m[i + 1]) && !(i === keys.length - 1 && out.endsWith(`{${k}}`)))) continue;
    const values: Record<string, string> = {}; let ok = true;
    keys.forEach((k, i) => { const v = m[i + 1]; const done = k === 'name' || k === 'n' || k === 'm' ? v : whole(v, false); if (done === null && !loose) ok = false; values[k] = (done ?? v).replace(/([\u4e00-\u9fff])\.$/, '$1。'); });
    // A name in the middle of a sentence must not swallow the sentences after it.
    if (ok && !(values.name && /[.!?]\s/.test(values.name))) return out.replace(/\{(\w+)\}/g, (_, k: string) => values[k]);
  }
  return null;
}
/** Joins neighboring pieces, longest first, so "push-up, deadlift, overhead combo" stays one exercise. */
function pieces(parts: string[], glue: string, join: string): string | null {
  const out: string[] = [];
  for (let i = 0; i < parts.length;) {
    let hit: string | null = null; let j = Math.min(parts.length, i + MAX_RUN);
    for (; j > i; j--) { hit = j - i === parts.length ? null : whole(parts.slice(i, j).join(glue), false, j - i > 1); if (hit !== null) break; }
    if (hit === null) return null;
    out.push(hit); i = j;
  }
  return out.join(join);
}
function one(t: string): string | null {
  if (!english.test(t.replace(KEEP, ''))) return t;
  const hit = PHRASES.get(clean(t)); if (hit) return hit;
  return rule(t, false);
}
/** Translates all of it, or returns null. `solid` means do not take it apart. */
function whole(t: string, loose: boolean, solid = false): string | null {
  const direct = one(t); if (direct !== null) return direct;
  const end = /^([\s\S]+)([.!])$/.exec(t);
  if (end) { const inner = one(end[1]); if (inner !== null) return inner + (/[。！？”]$/.test(inner) ? '' : end[2] === '.' ? '。' : '！'); }
  if (solid) return null;
  const sentences = t.split(/([.!?]["”)]?)\s+/); const list: string[] = [];
  for (let i = 0; i < sentences.length; i += 2) if (sentences[i]) list.push(sentences[i] + (sentences[i + 1] ?? ''));
  if (list.length > 1) { const r = pieces(list, ' ', ''); if (r !== null) return r; if (loose) return list.map((x) => whole(x, true) ?? x).join(''); }
  const body = end ? end[1] : t; const stop = end ? '。' : '';
  for (const [by, join] of [[', ', '、'], ['; ', '；'], [' and ', '和'], [' or ', '或']] as const) { const p = body.split(by); if (p.length > 1) { const r = pieces(p, by, join); if (r !== null) return r + stop; } }
  return loose ? rule(body, true) ?? null : null;
}

const cache = new Map<string, string | null>();
/** Chinese for an English phrase from the app, or null when there is none. */
export function toZh(text: string): string | null {
  const t = text.trim(); if (!t) return text;
  let r = cache.get(t);
  if (r === undefined) { if (cache.size > 4000) cache.clear(); r = whole(t, false); cache.set(t, r); }
  return r;
}
/** Text for the screen in the chosen language. Anything unknown, such as her own words, is shown as it is. */
export function tr(text: string): string {
  if (lang === 'en' || !text) return text;
  return toZh(text) ?? whole(text.trim(), true) ?? text;
}
