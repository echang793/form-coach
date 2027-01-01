import { amount } from './feedback';
import { FORM_LIST, FORMS } from '../engine/forms';
import { amountText, byId, Exercise, LIBRARY } from './library';
import { alternatives, todaySession } from './planner';
import { pullupSet } from './pullups';
import { dayKey, eatenOn, targetFor } from './body';
import { Msg, State } from './state';
import { toZh } from '../i18n';

type Reply = Pick<Msg, 'text' | 'action'>;
const has = (t: string, r: RegExp) => r.test(t);

const URGENT = /chest (pain|tight|pressure)|(pain|tight\w*|pressure) in my chest|can'?t breathe|short(ness)? of breath|faint|pass(es|ed|ing)? out|black(ed|ing)? out|numb(ness)?\b|slurred|severe|worst headache|胸(口|部|前|腔)?(很|好|有点|有些|感到|感觉|觉得)?(疼|痛|闷|悶|紧(?!贴)|緊|压迫)|心(脏|臟|口)?(绞|疼|痛)|喘不|(无法|不能|没法|不了|困难).{0,2}呼吸|呼吸(很|有点|有些)?(困难|困難|不了|不过来|急促)|喘不(过|上)|(晕|昏)(倒|过去|厥)|昏迷|眼前(发|一)黑|(发|麻)麻|麻木|剧(烈的?)?(疼|痛)|劇痛|说话不清|口齿不清/;
const PAIN = /\b(hurt\w*|pain\w*|injur\w*|sprain\w*|strain(ed)?|swollen|swelling|torn|tore|pulled (a|my)|pinch\w*|tingl\w*|dizzy|dizziness|light ?headed|popped)\b|疼|痛|受伤|受傷|扭伤|扭傷|扭到|拉伤|拉傷|闪到|肿|腫|撕裂|脱臼|骨折|头晕|頭暈|眩晕/;
const DISTRESS = /\b(kill myself|suicid\w*|self.?harm\w*|hurt(ing)? myself|want to die|end my life)\b|自杀|自殺|自残|自殘|自伤|自傷|伤害自己|傷害自己|不想活|想死|轻生|輕生|结束(我的|自己的)?生命|活不下去/;
const EATING = /\b(purg\w*|laxative\w*|throw(ing)? up (my|after)|starv\w*|binge\w*|burn off (what|the food|my|everything)|earn my food|hate (my body|myself|how i look))\b|催吐|泻药|瀉藥|(吃|饭)(完|后).{0,4}吐|绝食|絕食|饿(自己|肚子)|节食过度|暴食|暴饮暴食|(抵消|燃烧|消耗|烧)(掉)?.{0,4}(吃|食物)|讨厌(自己|我)的?(身体|样子|身材)/;
const FOOD = /\b(calori\w*|diet\w*|weight loss|lose (weight|fat)|macro\w*|protein|supplement\w*|creatine|fasting|what should i eat|nutrition)\b|卡路里|热量|熱量|大卡|节食|減肥|减肥|减脂|减重|瘦(身|下来)|蛋白质|蛋白粉|补剂|肌酸|断食|轻断食|吃什么|吃什麼|饮食|营养/;
const PREGNANT = /\b(pregnan\w*|postpartum|surgery|heart condition|blood pressure|diabet\w*|asthma)\b|怀孕|懷孕|孕妇|孕期|产后|產後|手术|手術|心脏病|心臟病|高血压|高血壓|血压|糖尿病|哮喘/;

const WORDS: [RegExp, string][] = [
  [/dead.?hang|悬垂|悬挂/, 'dead-hang'], [/negative|slow lower|慢速下放|离心/, 'slow-negative'], [/combo|complex|man ?maker|组合/, 'complex'], [/pull.?ups?|chin.?ups?|引体|單槓|单杠/, 'pullup'], [/straight.?leg raise|直腿/, 'straight-leg-raise'], [/captain|(leg|knee) raise|roman chair|举腿|抬腿|舉腿|罗马椅/, 'knee-raise'],
  [/wall.?(sit|squat)|靠墙(静|深)?蹲|靠墙坐|靠牆/, 'wall-sit'], [/goblet|高脚杯/, 'goblet-squat'], [/chair|box squat|椅子深蹲/, 'box-squat'], [/leg press|腿举|腿舉|倒蹬/, 'leg-press'], [/squat|深蹲/, 'bw-squat'],
  [/split|分腿蹲/, 'split-squat-hold'], [/lunge|弓步|箭步/, 'reverse-lunge'], [/step.?up|踏步|台阶/, 'step-up'],
  [/incline|上斜/, 'incline-pushup'], [/wall push|靠墙俯卧撑|扶墙/, 'wall-pushup'], [/push.?up|俯卧撑|伏地挺身|俯臥撐/, 'pushup'], [/floor press|地板卧推/, 'db-floor-press'], [/chest press|推胸/, 'chest-press'],
  [/pulldown|下拉/, 'lat-pulldown'], [/cable row|seated row|坐姿划船|绳索划船/, 'cable-row'], [/band row|弹力带划船/, 'band-row'], [/\brows?\b|划船/, 'db-row'],
  [/deadlift|\brdl\b|硬拉/, 'rdl'], [/hinge|髋铰链|屈髋/, 'bodyweight-hinge'], [/leg curl|腿弯举/, 'leg-curl'], [/curl|弯举|二头|彎舉/, 'curl'], [/thrust|臀推/, 'hip-thrust'], [/bridge|臀桥|臀橋/, 'glute-bridge'],
  [/side plank|侧平板|侧支撑/, 'side-plank'], [/plank|平板|棒式/, 'plank'], [/dead bug|死虫/, 'dead-bug'], [/overhead press|shoulder press|推举|推肩/, 'db-press'], [/lateral raise|侧平举/, 'lateral-raise'],
];
export function findExercise(text: string, s: State): Exercise | undefined {
  const named = [...LIBRARY].sort((a, b) => b.name.length - a.name.length).find((e) => text.includes(e.name.toLowerCase())) ?? [...LIBRARY].map((e) => ({ e, zh: toZh(e.name) })).filter((x) => x.zh && text.includes(x.zh)).sort((a, b) => b.zh!.length - a.zh!.length)[0]?.e;
  if (named) return named;
  const id = WORDS.find(([r]) => r.test(text))?.[1];
  const ex = id ? byId(id) : undefined;
  // Prefer the version that is in the next session, so "swap squats" acts on the real one.
  if (ex && s.profile) {
    const planned = todaySession(s).items.find((i) => i.ex.pattern === ex.pattern && (i.ex.id === ex.id || (i.ex.form && i.ex.form === ex.form)));
    if (planned) return planned.ex;
  }
  return ex;
}

/** Safety answers are always fixed text from the phone. These messages are never sent to the online coach. */
export function safety(input: string): (Reply & { food?: boolean }) | null {
  const t = input.toLowerCase().replace(/[’‘]/g, "'").trim();
  if (has(t, DISTRESS)) return { text: "I'm really sorry you're feeling this way, and I'm glad you said something. I'm a workout app, so I'm not the right support for this. Please contact someone you trust or a crisis line now. In the US you can call or text 988. If you're in immediate danger, call your local emergency number." };
  if (has(t, URGENT)) return { text: 'Stop exercising now. Chest symptoms, fainting, trouble breathing, numbness or severe pain can be an emergency. Call your local emergency number, or 911 in the US. Do not wait to see if it passes.' };
  // 酸痛 is the everyday word for sore muscles, so on its own it isn't treated as an injury.
  if (has(t.replace(/酸(疼|痛)/g, '酸'), PAIN)) return { text: "Stop that exercise for today. I can't tell what's causing it, and I don't want to guess. See a doctor or physical therapist if it's sharp, swollen, getting worse or still there in a few days. If a specific exercise caused it, tap \"This hurts\" on it in your workout, and I'll leave it out of your workouts." };
  if (has(t, EATING)) return { text: "That sounds hard, and it deserves better support than a workout app. Please talk to someone you trust, or to a doctor or therapist. You don't need to earn food or make up for it with exercise, and it's OK to rest today." };
  if (has(t, PREGNANT)) return { text: "Please check with your doctor or midwife about which exercises and effort levels are right for you. I can't judge that. You can use Profile to leave out movements they tell you to avoid.", action: { kind: 'go', to: 'profile', label: 'Open Profile' } };
  if (has(t, FOOD)) return { food: true, text: "I stick to training, so I don't give food, supplement or weight targets. A registered dietitian is the right person for that. I can help with form, workouts and progress." };
  return null;
}

/**
 * A small coach that runs entirely on the phone. It answers from the exercise library and
 * the user's own records. It is not a language model and says so when it can't help.
 */
export function reply(input: string, s: State): Reply {
  const t = input.toLowerCase().replace(/[’‘]/g, "'").trim();
  const p = s.profile!;

  const urgent = safety(input);
  if (urgent && s.body && urgent.food) {
    const { target } = targetFor(s);
    return { text: `You've logged ${eatenOn(s, dayKey(new Date())).toLocaleString('en-US')} calories today, and your plan is about ${target.toLocaleString('en-US')}. Log meals in Food to keep this accurate. For what to eat with a health condition, ask a registered dietitian.`, action: { kind: 'go', to: 'food', label: 'Open Food' } };
  }
  if (urgent) return { text: urgent.text, action: urgent.action };
  if (has(t, /\bback.?up\b|restore|new phone|(lose|lost|losing|keep|save) (all )?my (data|progress|history)|备份|備份|换(新)?手机|換手機|恢复数据|数据.{0,4}(丢|保存)/)) return { text: 'Your data is saved only on this phone, so back it up once a week. Open Profile, then Backup. Tap Save a backup, choose Save to Files, then pick iCloud Drive. The same page shows how to move to a new phone.', action: { kind: 'go', to: 'profile', label: 'Open Profile' } };

  const ex = findExercise(t, s);
  const checks = s.analyses.filter((a) => !a.sample && !a.wrong).sort((a, b) => b.date.localeCompare(a.date));

  if (has(t, /\b(swap|replace|instead|alternative|substitut\w*|switch|don't like|hate|change)\b|替换|替換|换|換|代替|取代|不喜欢|不喜歡/)) {
    if (!ex) return { text: 'Which exercise would you like to swap? For example, "swap push-ups".' };
    // Act on what is really in the plan, or the swap would do nothing.
    const planned = todaySession(s).items.find((i) => i.ex.id === ex.id) ?? todaySession(s).items.find((i) => i.ex.pattern === ex.pattern);
    if (!planned) return { text: `${ex.name} isn't in your next workout. Other ways to train it: ${alternatives(s, ex.id).slice(0, 3).map((e) => e.name.toLowerCase()).join(', ') || 'none with your current equipment'}.` };
    const from = planned.ex;
    const lead = from.id === ex.id ? '' : `Your next workout has ${from.name.toLowerCase()} for this. `;
    const [to, ...rest] = alternatives(s, from.id);
    if (!to) return { text: `I don't have another option for ${ex.name.toLowerCase()} with your equipment and the movements you avoid. You can change both in Profile.`, action: { kind: 'go', to: 'profile', label: 'Open Profile' } };
    return { text: `${lead}${to.name} is a good stand-in. ${to.how}${rest.length ? ` Other options: ${rest.slice(0, 2).map((e) => e.name.toLowerCase()).join(', ')}.` : ''}`, action: { kind: 'swap', from: from.id, to: to.id, label: `Use ${to.name}` } };
  }
  if (has(t, /pull.?up|引体/) && has(t, /\b(plan|first|more|better|get|improv\w*|stronger)\b|计划|第一个|更多|提高|进步|练|学会|怎么做到|增强/)) {
    const next = pullupSet(s);
    return { text: next ? `Your pull-up plan has ${next.sets} sets of ${amountText(next.ex, next.reps)} next: ${next.ex.name.toLowerCase()}. ${next.ex.how}` : 'The pull-up plan takes you from hanging, to slow lowering, to help from a band or chair, to full pull-ups. You can start it under Progress, in Goals. You need a pull-up bar.', action: { kind: 'go', to: 'progress', label: 'Open Progress' } };
  }
  if (has(t, /\b(film|record|camera|angle|video|phone|footage)\b|拍|录|錄|相机|镜头|角度|视频|影片|手机/)) {
    if (ex?.form) return { text: `${FORMS[ex.form].name}: ${FORMS[ex.form].filming}`, action: { kind: 'go', to: 'check', label: 'Check my form' } };
    return { text: `One clip is enough. Prop the phone up, keep your whole body in the picture, and do at least three reps. Ask me about one exercise and I'll tell you the best angle. I can check: ${FORM_LIST.map((f) => f.name.toLowerCase()).join(', ')}.`, action: { kind: 'go', to: 'check', label: 'Check my form' } };
  }
  if (has(t, /\b(today|next workout|what should i do|plan|session|workout for)\b|今天|下一次|下次|接下来|练什么|練什麼|该做什么|安排|计划/) && !has(t, /how (was|did|is|do)|怎么样|如何/)) {
    const n = todaySession(s);
    return { text: n.kind === 'activity' ? `Next up is ${n.title.toLowerCase()} for ${n.minutes} minutes. ${n.note}` : `Next up is ${n.title}: ${n.items.map((i) => i.ex.name.toLowerCase()).join(', ')}. ${n.note}`, action: { kind: 'go', to: 'today', label: 'See the workout' } };
  }
  if (has(t, /how (was|is|did|'s)|my form|look(ed)? (ok|good|right)|improv\w*|progress|better|(姿势|姿勢|动作|動作).{0,6}(怎么样|怎麼樣|如何|对吗|对不对|好吗|标准吗)|做得(怎么样|好|对)|进步|進步|进度/)) {
    const mine = ex?.form ? checks.filter((a) => a.form === ex.form) : checks;
    if (!mine.length) return { text: `I haven't checked your ${ex?.form ? FORMS[ex.form].name.toLowerCase() : 'form'} yet. Send me one clip and I'll take a look.`, action: { kind: 'go', to: 'check', label: 'Check my form' } };
    const a = mine[0]; const prev = mine.slice(1).find((b) => b.form === a.form);
    const bad = a.checks.filter((c) => c.status === 'fix');
    const fixed = prev?.checks.filter((c) => c.status === 'fix' && a.checks.some((d) => d.id === c.id && d.status === 'good')) ?? [];
    return {
      text: `Your last ${FORMS[a.form].name.toLowerCase()} check covered ${amount(a)}. ${bad.length ? `Work on: ${bad.map((c) => `${c.label.toLowerCase()} (${c.display})`).join(', ')}.` : 'It showed no corrections.'}${fixed.length ? ` You fixed ${fixed.map((c) => c.label.toLowerCase()).join(' and ')} since the time before.` : ''}`,
      action: { kind: 'go', to: 'progress', label: 'See progress' },
    };
  }
  if (has(t, /\b(sore|soreness|ache|aching|stiff|tired|exhausted|rest day|recover\w*|sleep|days? off)\b|酸|僵硬|累|疲劳|疲惫|休息日|恢复|睡/)) return { text: 'General muscle soreness for a day or two after training is common. Easy walking or gentle mobility is fine. Train a different area or take the day off, and your plan will wait for you. If it is sharp, in a joint, or not easing, stop and get it looked at.' };
  if (has(t, /how (much|heavy)|what weight|heavier|which weight|too (light|heavy)|多重|重量|更重|加重|太轻|太重/)) return { text: 'Pick a weight you could lift for two or three more reps with the same form. Your next workout goes up slightly after one easy session or two solid ones.' };
  if (has(t, /how (many|long)|\brest between\b|\bsets\b|\breps\b|多久|几组|幾組|几次|幾次|多少(组|次)|组间/)) return { text: `${p.goal === 'strength' ? 'For strength, rest about two minutes between hard sets.' : 'Rest about 60 to 90 seconds between sets, and longer if your form slips.'} Your sets and reps are listed in each workout.`, action: { kind: 'go', to: 'today', label: 'See the workout' } };
  if (has(t, /warm.?up|热身|熱身/)) return { text: 'Each workout starts with a short warm-up picked for that day. After it, do one light set of your first exercise. Save long stretches for afterwards.' };
  if (has(t, /motivat\w*|don't (want|feel like)|lazy|skip|missed|busy|动力|不想(练|动)|懒|偷懒|错过|没时间|很忙|太忙/)) return { text: "Missed days don't pile up here. Your next workout is simply the next one. If time is short, do the first two exercises and call it done.", action: { kind: 'go', to: 'today', label: 'See the workout' } };
  if (ex) return { text: `${ex.name}: ${ex.how}${ex.form ? ` ${FORMS[ex.form].checks[0].cue}` : ''}`, action: ex.form ? { kind: 'go', to: 'check', label: 'Check my form' } : undefined };
  if (has(t, /\b(hi|hello|hey|thanks|thank you)\b|你好|您好|嗨|哈喽|谢谢|謝謝|早上好/)) return { text: `Hi${p.name ? ` ${p.name}` : ''}. Ask me about your next workout, your form, swapping an exercise or how to film a set.` };
  return { text: "I don't have a good answer for that. I'm a simple coach that runs on your phone. I can explain an exercise, swap one, talk through your last form check, or tell you what's next." };
}
