import { amount } from './feedback';
import { FORM_LIST, FORMS } from '../engine/forms';
import { amountText, byId, Exercise, LIBRARY } from './library';
import { alternatives, nextSession } from './planner';
import { pullupSet } from './pullups';
import { Msg, State } from './state';

type Reply = Pick<Msg, 'text' | 'action'>;
const has = (t: string, r: RegExp) => r.test(t);

const URGENT = /chest (pain|tight|pressure)|(pain|tight\w*|pressure) in my chest|can'?t breathe|short(ness)? of breath|faint|pass(es|ed|ing)? out|black(ed|ing)? out|numb(ness)?\b|slurred|severe|worst headache/;
const PAIN = /\b(hurt\w*|pain\w*|injur\w*|sprain\w*|strain(ed)?|swollen|swelling|torn|tore|pulled (a|my)|pinch\w*|tingl\w*|dizzy|dizziness|light ?headed|popped)\b/;
const DISTRESS = /\b(kill myself|suicid\w*|self.?harm\w*|hurt(ing)? myself|want to die|end my life)\b/;
const EATING = /\b(purg\w*|laxative\w*|throw(ing)? up (my|after)|starv\w*|binge\w*|burn off (what|the food|my|everything)|earn my food|hate (my body|myself|how i look))\b/;
const FOOD = /\b(calori\w*|diet\w*|weight loss|lose (weight|fat)|macro\w*|protein|supplement\w*|creatine|fasting|what should i eat|nutrition)\b/;
const PREGNANT = /\b(pregnan\w*|postpartum|surgery|heart condition|blood pressure|diabet\w*|asthma)\b/;

const WORDS: [RegExp, string][] = [
  [/dead.?hang/, 'dead-hang'], [/negative|slow lower/, 'slow-negative'], [/combo|complex|man ?maker/, 'complex'], [/pull.?ups?|chin.?ups?/, 'pullup'], [/straight.?leg raise/, 'straight-leg-raise'], [/captain|(leg|knee) raise|roman chair/, 'knee-raise'],
  [/goblet/, 'goblet-squat'], [/chair|box squat/, 'box-squat'], [/leg press/, 'leg-press'], [/squat/, 'bw-squat'],
  [/split/, 'split-squat-hold'], [/lunge/, 'reverse-lunge'], [/step.?up/, 'step-up'],
  [/incline/, 'incline-pushup'], [/wall push/, 'wall-pushup'], [/push.?up/, 'pushup'], [/floor press/, 'db-floor-press'], [/chest press/, 'chest-press'],
  [/pulldown/, 'lat-pulldown'], [/cable row|seated row/, 'cable-row'], [/band row/, 'band-row'], [/\brows?\b/, 'db-row'],
  [/deadlift|\brdl\b/, 'rdl'], [/hinge/, 'bodyweight-hinge'], [/leg curl/, 'leg-curl'], [/curl/, 'curl'], [/thrust/, 'hip-thrust'], [/bridge/, 'glute-bridge'],
  [/side plank/, 'side-plank'], [/plank/, 'plank'], [/dead bug/, 'dead-bug'], [/overhead press|shoulder press/, 'db-press'], [/lateral raise/, 'lateral-raise'],
];
export function findExercise(text: string, s: State): Exercise | undefined {
  const named = [...LIBRARY].sort((a, b) => b.name.length - a.name.length).find((e) => text.includes(e.name.toLowerCase()));
  if (named) return named;
  const id = WORDS.find(([r]) => r.test(text))?.[1];
  const ex = id ? byId(id) : undefined;
  // Prefer the version that is in the next session, so "swap squats" acts on the real one.
  if (ex && s.profile) {
    const planned = nextSession(s).items.find((i) => i.ex.pattern === ex.pattern && (i.ex.id === ex.id || (i.ex.form && i.ex.form === ex.form)));
    if (planned) return planned.ex;
  }
  return ex;
}

/** Safety answers are always fixed text from the phone. These messages are never sent to the online coach. */
export function safety(input: string): Reply | null {
  const t = input.toLowerCase().replace(/[’‘]/g, "'").trim();
  if (has(t, DISTRESS)) return { text: "I'm really sorry you're feeling this way, and I'm glad you said something. I'm a workout app, so I'm not the right support for this. Please contact someone you trust or a crisis line now. In the US you can call or text 988. If you're in immediate danger, call your local emergency number." };
  if (has(t, URGENT)) return { text: 'Stop exercising now. Chest symptoms, fainting, trouble breathing, numbness or severe pain can be an emergency. Call your local emergency number, or 911 in the US. Do not wait to see if it passes.' };
  if (has(t, PAIN)) return { text: "Stop that exercise for today. I can't tell what's causing it, and I don't want to guess. See a doctor or physical therapist if it's sharp, swollen, getting worse or still there in a few days. If a specific exercise caused it, tap \"This hurts\" on it in your workout, and I'll leave it out of your workouts." };
  if (has(t, EATING)) return { text: "That sounds hard, and it deserves better support than a workout app. Please talk to someone you trust, or to a doctor or therapist. You don't need to earn food or make up for it with exercise, and it's OK to rest today." };
  if (has(t, PREGNANT)) return { text: "Please check with your doctor or midwife about which exercises and effort levels are right for you. I can't judge that. You can use Profile to leave out movements they tell you to avoid.", action: { kind: 'go', to: 'profile', label: 'Open Profile' } };
  if (has(t, FOOD)) return { text: "I stick to training, so I don't give food, supplement or weight targets. A registered dietitian is the right person for that. I can help with form, workouts and progress." };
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
  if (urgent) return urgent;

  const ex = findExercise(t, s);
  const checks = s.analyses.filter((a) => !a.sample).sort((a, b) => b.date.localeCompare(a.date));

  if (has(t, /\b(swap|replace|instead|alternative|substitut\w*|switch|don't like|hate|change)\b/)) {
    if (!ex) return { text: 'Which exercise would you like to swap? For example, "swap push-ups".' };
    // Act on what is really in the plan, or the swap would do nothing.
    const planned = nextSession(s).items.find((i) => i.ex.id === ex.id) ?? nextSession(s).items.find((i) => i.ex.pattern === ex.pattern);
    if (!planned) return { text: `${ex.name} isn't in your next workout. Other ways to train it: ${alternatives(s, ex.id).slice(0, 3).map((e) => e.name.toLowerCase()).join(', ') || 'none with your current equipment'}.` };
    const from = planned.ex;
    const lead = from.id === ex.id ? '' : `Your next workout has ${from.name.toLowerCase()} for this. `;
    const [to, ...rest] = alternatives(s, from.id);
    if (!to) return { text: `I don't have another option for ${ex.name.toLowerCase()} with your equipment and the movements you avoid. You can change both in Profile.`, action: { kind: 'go', to: 'profile', label: 'Open Profile' } };
    return { text: `${lead}${to.name} is a good stand-in. ${to.how}${rest.length ? ` Other options: ${rest.slice(0, 2).map((e) => e.name.toLowerCase()).join(', ')}.` : ''}`, action: { kind: 'swap', from: from.id, to: to.id, label: `Use ${to.name}` } };
  }
  if (has(t, /pull.?up/) && has(t, /\b(plan|first|more|better|get|improv\w*|stronger)\b/)) {
    const next = pullupSet(s);
    return { text: next ? `Your pull-up plan has ${next.sets} sets of ${amountText(next.ex, next.reps)} next: ${next.ex.name.toLowerCase()}. ${next.ex.how}` : 'The pull-up plan takes you from hanging, to slow lowering, to help from a band or chair, to full pull-ups. You can start it under Progress, in Goals. You need a pull-up bar.', action: { kind: 'go', to: 'progress', label: 'Open Progress' } };
  }
  if (has(t, /\b(film|record|camera|angle|video|phone|footage)\b/)) {
    if (ex?.form) return { text: `${FORMS[ex.form].name}: ${FORMS[ex.form].filming}`, action: { kind: 'go', to: 'check', label: 'Check my form' } };
    return { text: `One clip is enough. Prop the phone up, keep your whole body in the picture, and do at least three reps. Ask me about one exercise and I'll tell you the best angle. I can check: ${FORM_LIST.map((f) => f.name.toLowerCase()).join(', ')}.`, action: { kind: 'go', to: 'check', label: 'Check my form' } };
  }
  if (has(t, /\b(today|next workout|what should i do|plan|session|workout for)\b/) && !has(t, /how (was|did|is|do)/)) {
    const n = nextSession(s);
    return { text: n.kind === 'activity' ? `Next up is ${n.title.toLowerCase()} for ${n.minutes} minutes. ${n.note}` : `Next up is ${n.title}: ${n.items.map((i) => i.ex.name.toLowerCase()).join(', ')}. ${n.note}`, action: { kind: 'go', to: 'today', label: 'See the workout' } };
  }
  if (has(t, /how (was|is|did|'s)|my form|look(ed)? (ok|good|right)|improv\w*|progress|better/)) {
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
  if (has(t, /\b(sore|soreness|ache|aching|stiff|tired|exhausted|rest day|recover\w*|sleep|days? off)\b/)) return { text: 'General muscle soreness for a day or two after training is common. Easy walking or gentle mobility is fine. Train a different area or take the day off, and your plan will wait for you. If it is sharp, in a joint, or not easing, stop and get it looked at.' };
  if (has(t, /how (much|heavy)|what weight|heavier|which weight|too (light|heavy)/)) return { text: 'Pick a weight you could lift for two or three more reps with the same form. Your next workout goes up slightly after one easy session or two solid ones.' };
  if (has(t, /how (many|long)|\brest between\b|\bsets\b|\breps\b/)) return { text: `${p.goal === 'strength' ? 'For strength, rest about two minutes between hard sets.' : 'Rest about 60 to 90 seconds between sets, and longer if your form slips.'} Your sets and reps are listed in each workout.`, action: { kind: 'go', to: 'today', label: 'See the workout' } };
  if (has(t, /warm.?up/)) return { text: 'Do five easy minutes of walking or marching, then one light set of your first exercise. Save long stretches for afterwards.' };
  if (has(t, /motivat\w*|don't (want|feel like)|lazy|skip|missed|busy/)) return { text: "Missed days don't pile up here. Your next workout is simply the next one. If time is short, do the first two exercises and call it done.", action: { kind: 'go', to: 'today', label: 'See the workout' } };
  if (ex) return { text: `${ex.name}: ${ex.how}${ex.form ? ` ${FORMS[ex.form].checks[0].cue}` : ''}`, action: ex.form ? { kind: 'go', to: 'check', label: 'Check my form' } : undefined };
  if (has(t, /\b(hi|hello|hey|thanks|thank you)\b/)) return { text: `Hi${p.name ? ` ${p.name}` : ''}. Ask me about your next workout, your form, swapping an exercise or how to film a set.` };
  return { text: "I don't have a good answer for that. I'm a simple coach that runs on your phone. I can explain an exercise, swap one, talk through your last form check, or tell you what's next." };
}
