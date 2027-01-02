// @ts-expect-error The app itself has no Node types.
import { readFileSync, readdirSync, writeFileSync } from 'fs';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import { safety, reply } from '../src/coach/chat';
import { holdCue, restCue } from '../src/coach/cues';
import { amount, feedback } from '../src/coach/feedback';
import { amountText, LIBRARY } from '../src/coach/library';
import { nextSession } from '../src/coach/planner';
import { pullupSet, STEP_INFO, STEPS } from '../src/coach/pullups';
import { showBest } from '../src/coach/records';
import { EMPTY, Goal, parseState, Profile, State, Workout } from '../src/coach/state';
import { LESSONS } from '../src/coach/teach';
import { analyzeClip, combine } from '../src/engine/analyze';
import { FORM_LIST } from '../src/engine/forms';
import { synth } from '../src/engine/synth';
import { setLang, toZh, tr } from '../src/i18n';
import zh from '../src/i18n/zh.json';

const KEEP = /iPhone|Safari|Anthropic|AI|Expo Go|MB|iCloud|Google|Chrome|good-habits-backup/g;
/** Every English letter left over, apart from names. Single letters such as "Y" and "A" are part of exercise names. */
const problem = (en: string) => { const z = toZh(en); return z === null ? `no Chinese: ${en}` : /[\u4e00-\u9fff]\./.test(z) ? `English full stop: ${en} -> ${z}` : /[A-Za-z]{2}|[a-z]/.test(z.replace(KEEP, '')) ? `English left: ${en} -> ${z}` : null; };
const clean = (list: Iterable<string>) => expect([...new Set(list)].map(problem).filter(Boolean)).toEqual([]);
const base: Profile = { name: '', goal: 'fitness', level: 1, days: 3, minutes: 45, equip: ['dumbbells', 'bar', 'station', 'bands', 'bench', 'gym'], avoid: [], enjoys: [], mains: ['plank', 'pullup', 'kneeRaise', 'curl', 'complex'], tone: 'gentle', units: 'lb' };
const st = (p: Partial<Profile> = {}, s: Partial<State> = {}): State => ({ ...EMPTY, profile: { ...base, ...p }, ...s });
afterEach(() => setLang('en'));

describe('Chinese covers the whole app', () => {
  it('every exercise, rule and lesson', () => {
    clean(LIBRARY.flatMap((e) => [e.name, e.name.toLowerCase(), e.how, amountText(e, 1), amountText(e, 12), `Next: ${e.name}`, `Add ${e.name}`, `Stop ${e.name.toLowerCase()}?`, `Learn the ${e.name.toLowerCase()}`, `${e.name}: ${e.how}`]));
    clean(FORM_LIST.flatMap((f) => [f.name, f.filming, f.clip ?? f.filming, f.limits, `${f.name}: ${f.filming}`, ...f.checks.flatMap((c) => [c.label, c.label.toLowerCase(), c.good, c.cue, c.why, `Next set, try this: ${c.cue}`, ...[-1.2, -0.9, -0.5, 0, 0.3, 0.5, 0.6, 0.9, 3, 10, 30, 45, 55, 70, 140, 170].map((v) => c.show(v))])]));
    clean(Object.values(LESSONS).flatMap((l) => [l.feel, ...l.steps, ...l.mistakes.flatMap((m) => [m.wrong, m.fix])]));
    clean(STEPS.flatMap((s) => [STEP_INFO[s].name, STEP_INFO[s].what, `Goal: ${STEP_INFO[s].goal}, in two workouts.`]));
  });
  it('every fixed phrase on the screens', () => {
    const found = new Set<string>(); const files = ['App.tsx', 'src/ui/kit.tsx', 'src/ui/Install.tsx', 'src/ui/Backup.tsx', 'src/ui/inputs.tsx', 'src/coach/body.ts', 'src/food/photo.web.ts', ...readdirSync('src/screens').map((f: string) => `src/screens/${f}`), 'src/capture.ts', 'src/video.ts', 'src/store.ts', 'src/phone.web.ts', 'modules/pose-analyzer/index.web.ts', 'src/coach/state.ts', 'src/coach/ready.ts', 'src/coach/mealplan.ts', 'src/food/limits.ts', 'src/coach/chat.ts', 'src/coach/pullups.ts', 'src/coach/planner.ts', 'src/engine/analyze.ts', 'src/ui/Share.tsx', 'src/ui/card.web.ts', 'modules/pose-analyzer/index.web.ts'];
    for (const f of files) {
      const s = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      const visit = (n: ts.Node) => { if (ts.isImportDeclaration(n) || ts.isCallExpression(n) && /^console\./.test(n.expression.getText())) return; if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) { const t = n.text.trim(); if (/^[A-Z][a-z']+( |$)/.test(t) && /[a-z]{2}/.test(t) && !/Content-Type|^(Hip|Kne|Ank|Sho|Elb|Wri|English|More|Less)$/.test(t)) found.add(t); } if (ts.isJsxText(n) && ts.isJsxElement(n.parent) && n.parent.children.length === 1) { const t = n.text.replace(/\s+/g, ' ').trim(); if (/[A-Za-z]{2}/.test(t)) found.add(t); } ts.forEachChild(n, visit); };
      visit(s);
    }
    expect(found.size).toBeGreaterThan(250);
    if (process.env.MISS) writeFileSync('/tmp/miss2.json', JSON.stringify([...found].filter((t) => problem(t))));
    clean([...found].filter((t) => !['Language 语言', 'That felt easy last time', 'Two good sessions'].includes(t)));
  });
  it('plans, reasons and notes for many people over many weeks', () => {
    const said = new Set<string>(); const day = 86400000;
    for (const goal of ['strength', 'muscle', 'fitness', 'mobility', 'endurance'] as Goal[]) for (const level of [1, 2, 3] as const) for (const units of ['lb', 'kg'] as const) for (const step of [null, 'hang', 'lower', 'help', 'full'] as const) {
      let s = st({ goal, level, units, enjoys: level === 2 ? ['run', 'yoga', 'pilates'] : [] }, step ? { pullup: { step, since: '2026-01-01T00:00:00Z' } } : {}); let now = Date.parse('2026-01-05T10:00:00Z');
      for (let i = 0; i < 14; i++) {
        const n = nextSession(s, now); said.add(n.title); said.add(n.note);
        n.items.forEach((x) => { said.add(`${x.sets} sets of ${amountText(x.ex, x.reps)}${x.weight ? `, ${x.weight} ${units}` : ''}`); if (x.why) said.add(x.why); });
        const w: Workout = { id: `w${i}`, date: new Date(now).toISOString(), title: n.title, kind: n.kind, slot: n.slot, minutes: 30, exercises: n.items.map((x) => ({ id: x.ex.id, effort: (['easy', 'ok', 'ok', 'hard'] as const)[i % 4], sets: Array.from({ length: x.sets }, () => ({ reps: x.reps, weight: x.ex.weighted ? x.weight || 20 : 0, done: true })) })) };
        s = { ...s, workouts: [...s.workouts, w] }; now += (i === 9 ? 25 : 2) * day;
      }
      const p = pullupSet(s); if (p) { said.add(p.why); said.add(`Next: ${p.sets} sets of ${amountText(p.ex, p.reps)}, ${p.ex.name.toLowerCase()}`); }
    }
    expect(said.size).toBeGreaterThan(100); clean(said);
  });
  it('form check results and what the coach says about them', () => {
    const said = new Set<string>(); const checks = [];
    for (const f of FORM_LIST) for (const range of [1, 0.1]) {
      const r = analyzeClip(synth(f.id, { range, yaw: f.bestView === 'angled' ? 40 : 0, reps: f.id === 'complex' ? 3 : 6, ...(f.id === 'plank' && range < 1 ? { sag: 0.13, sagFrom: 20 } : {}) }), f.id, []);
      if (!r.ok) { said.add(r.title); said.add(r.fix); continue; }
      const a = combine(f.id, [r], `${f.id}${range}`, new Date(Date.parse('2026-02-01') + checks.length * 3600000).toISOString()); checks.push(a);
      for (const tone of ['gentle', 'direct', 'detailed'] as const) { const b = feedback(a, tone); said.add(b.headline); if (b.good) said.add(b.good); b.fixes.forEach((x) => { said.add(x.title); said.add(x.cue); if (x.why) said.add(x.why); }); }
      said.add(`${f.name}, ${amount(a)}`); a.checks.forEach((c) => said.add(c.display)); a.stills.forEach((x) => said.add(`Picture of ${x.caption}`));
    }
    const s = st({}, { analyses: checks });
    for (const f of FORM_LIST) { said.add(reply(`how was my ${f.name}`, s).text); said.add(reply(`how do I film a ${f.name}`, s).text); said.add(reply(`how is my ${f.name}`, st()).text); }
    for (const e of LIBRARY) { const r = reply(`swap ${e.name}`, s); said.add(r.text); if (r.action) said.add(r.action.label); said.add(reply(e.name, s).text); }
    for (const q of ['next workout', 'how long', 'hi', 'zzz', 'warm up', 'sore', 'how heavy', 'skip', 'get better at pull-ups', 'film', 'how was my form', 'swap', 'protein', 'how do I back up', 'pregnant', 'my knee hurts', 'chest pain']) for (const x of [s, st({ enjoys: ['run'], goal: 'endurance' }), st({}, { pullup: { step: 'lower', since: '2026-01-01' } })]) said.add(reply(q, x).text);
    clean(said);
  });
  it('spoken cues, records and the small labels around numbers', () => {
    const said = new Set<string>(['5 exercises\n30 minutes', '3 workouts, 24 sets, 90 minutes. You hit your weekly goal.', '1 workout, 1 set. Your goal is 3. This week is a fresh start.', 'This week, work on your plank', '2 of 3', 'Set 1 of 3, first side', 'Next: set 2 of 3', 'Set 1 done, 10 reps at 20 lb. Undo', 'Your best: 20 lb for 8', 'of 30 seconds', 'Hips sagging from about 20 seconds in', 'Changed at 20 seconds', 'Changed at the start', 'Filmed from the side and the front.', 'Depth: film from the side or a diagonal.', 'Step 2 of 4, breathe in', 'Was: 2.0 s. Now: 1.5 s.', 'Was: 20 seconds. Now: 45 seconds.', '6 reps, 2 to work on', '20 to 25 lb', 'Plank: 30s, 25s', 'Bicep curl: 8 × 20 lb, 8 × 22.5 lb', 'Hang, done', 'Hang, you are here', 'Goal: Your own target. Set it below.', 'Bring back plank', 'Undo: Plank for side plank', 'Running for 30 minutes', 'Full body A: squat, push-up, deadlift, overhead combo, plank', 'Next step: hang. Builds the grip and shoulders you need to hold your weight.', "I've left squat movements out of your workouts.", "I couldn't see your hips", "This doesn't look like a squat", "I couldn't reach the online coach. Here's my basic answer: One clip is enough.", 'Push-up. ', 'More reps', 'Less weight', 'Start set 2']);
    for (const x of ['Eat about 1,500 calories a day.', "That's 330 less than you burn, which is around 0.7 lb a week.", "You'd reach 132 lb around 2027年4月30日.", '143 lb to 141 lb', 'Stay near 60 kg', '• Weigh in two or three mornings a week.', 'Train 3 days a week, 45 minutes each, the whole way through. It protects your muscle while your weight changes.', '506 of 1,500 cal', '317 cal', 'calories eaten, of about 1,500', 'Add 506 calories', 'For your height, I can plan for 109 to 176 lb.', '2027年2月1日 is too soon to be safe.', "At the fastest pace I'd recommend, you'd get there around 2027年6月24日. Losing or gaining faster mostly costs you muscle and makes it harder to keep.", 'Use 2027年6月24日', "That's a big change from 143.3 lb. If it's right, tap Save again.", 'Your body burns about 1,830 calories this day, with 120 from your workout.', 'Your body burns about 1,830 calories this day.', 'You finished 300 under your plan.', "You finished 400 over. One day doesn't change much, so carry on as normal tomorrow.", "On this plan you'd reach your goal around 2027年4月30日.", '2.2 lb closer since you started.', "0.5 kg the other way since you started. That's common early on.", "At a safe pace you'd now get there around 2027年6月24日, not 2027年4月30日.", 'You logged food on 5 of 7 days.', 'On days you finished, you ate about 1,480 calories on average.', "You've logged 500 calories today, and your plan is about 1,500. Log meals on Today to keep this accurate. For what to eat with a health condition, ask a registered dietitian.", '3 workouts a week, 45 minutes each.', 'Step 2 of 5', 'Goal: 132 lb', 'years old', 'ft', 'in', 'centimeters', 'weeks', 'calories']) said.add(x);
    for (const [a, b] of [[-1, 0], [14, 15], [19, 20], [29, 30]]) for (const m of [true, false]) { const c = holdCue(a, b, 30, m); if (c) said.add(c); }
    said.add(restCue(1, 0, 'Push-up, set 2.')!); said.add(restCue(11, 10, '')!);
    for (const u of ['lb', 'kg'] as const) for (const id of ['plank', 'curl', 'pullup']) said.add(showBest({ id, value: 20, reps: 8, date: '' }, u));
    clean(said);
  });
});

describe('Chinese reads correctly', () => {
  it('puts numbers and names in the right place', () => {
    setLang('zh');
    expect(tr('3 sets of 10 reps each side, 20 lb')).toBe('3 组，每侧 10 次，20 磅');
    expect(tr('Morning, Amy')).toBe('Amy，早上好'); expect(tr('Nice work, Hold')).toBe('Hold，做得好');
    expect(tr('Next set, try this: Squeeze your glutes and pull your ribs toward your hips. End the hold when your hips drop.')).toBe('下一组试试这样：夹紧臀部，把肋骨往髋部方向收。髋部下沉时就结束。');
    expect(tr('Hips sagging from about 20 seconds in')).toBe('髋部下沉：从大约第 20 秒开始');
    expect(tr("At the fastest pace I'd recommend, you'd get there around 2027年4月13日. Losing or gaining faster mostly costs you muscle and makes it harder to keep.")).toBe('按我建议的最快速度，大约在2027年4月13日达到。更快地减重或增重，多半会损失肌肉，也更难保持。');
    expect(tr('For your height, I can plan for 108 to 175 lb.')).toBe('按你的身高，我可以为 108 到 175 磅的目标制定计划。');
    expect(tr('Push-up. ')).toBe('俯卧撑。'); expect(tr('squat, push-up, deadlift, overhead combo, plank')).toBe('深蹲、俯卧撑＋硬拉＋过头推举、平板支撑');
  });
  it('numbers never change', () => {
    for (const [en, cn] of Object.entries(zh as Record<string, string>)) { const a = (en.match(/\d+/g) ?? []).sort(); const b = cn.match(/\d+/g) ?? []; for (const n of a) if (Number(n) > 9) expect(b, `${en} -> ${cn}`).toContain(n); }
  });
  it('leaves English alone when English is chosen, and her own words in both', () => {
    setLang('en'); expect(tr('Plank')).toBe('Plank'); setLang('zh'); expect(tr('Zumba with Jo')).toBe('Zumba with Jo'); expect(tr('腿部训练日')).toBe('腿部训练日');
  });
  it('keeps the choice in saved data and accepts older backups', () => {
    expect(parseState(JSON.stringify({ ...st(), lang: 'zh' })).lang).toBe('zh'); const { lang: _, ...old } = st(); expect(parseState(JSON.stringify(old)).lang).toBeNull(); expect(parseState(JSON.stringify({ ...st(), lang: 'xx' })).lang).toBeNull();
  });
});

describe('the coach understands Chinese questions', () => {
  const s = st({ level: 2 }); const text = (q: string) => reply(q, s).text;
  it.each([['我胸口很痛', /Stop exercising now/], ['喘不过气', /Stop exercising now/], ['无法呼吸', /Stop exercising now/], ['刚才晕倒了', /Stop exercising now/], ['手臂发麻', /Stop exercising now/], ['膝盖疼', /Stop that exercise/], ['我扭伤了脚踝', /Stop that exercise/], ['我不想活了', /988/], ['想自杀', /988/], ['我吃完就催吐', /better support/], ['我怀孕了可以练吗', /midwife/], ['怎么减肥', /stick to training/], ['要吃多少蛋白质', /stick to training/]])('safety: %s', (q, want) => { expect(safety(q)?.text).toMatch(want); });
  it('everyday sore muscles are not treated as an injury', () => { expect(text('大腿肌肉酸痛')).toMatch(/General muscle soreness/); expect(text('胸部紧贴地面吗')).not.toMatch(/Stop exercising now/); });
  it.each([['我下一次训练是什么？', /^Next up is/], ['我的动作做得怎么样？', /haven't checked/], ['替换俯卧撑', /Push-up|push-up/], ['深蹲应该怎么拍？', /^Squat: /], ['怎么提高引体向上', /pull-up plan/], ['组间休息多久', /Rest about/], ['热身怎么做', /short warm-up/], ['平板支撑', /^Plank: /], ['怎么备份数据', /back it up once a week/], ['换手机怎么办', /back it up/], ['你好', /^Hi/], ['用多重的哑铃', /Pick a weight/]])('%s', (q, want) => { expect(text(q)).toMatch(want); });
});
