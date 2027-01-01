import { tr } from '../i18n';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, useWindowDimensions, Vibration, View } from 'react-native';
import { amountText, byId, Exercise, hurtBy } from '../coach/library';
import { holdCue, restCue } from '../coach/cues';
import { alternatives } from '../coach/planner';
import { advance } from '../coach/pullups';
import { bests, clock, focusFor, restSeconds, showBest } from '../coach/records';
import { Effort, LoggedExercise, SetLog, Workout } from '../coach/state';
import { FormId } from '../engine/types';
import { getState, update, useStore } from '../store';
import { hush, say } from '../voice';
import { Btn, C, Card, Icon, IconBtn, Ring, Row, Scene, sceneHeight, scrollToTop, Step, T, useNow, useStill, font } from '../ui/kit';
import { Lesson } from './Lesson';
import { WarmUp } from './WarmUp';
import { confirm } from './Profile';

const setDraft = (f: (d: Workout) => Workout) => update((s) => (s.draft ? { ...s, draft: f(s.draft) } : s));

/** One exercise at a time, so there is never more than one decision on screen. */
export function Active({ check }: { check: (f: FormId) => void }) {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const s = useStore(); const d = s.draft!;
  const step = Math.min(d.step ?? 0, Math.max(0, d.exercises.length - 1));
  useEffect(scrollToTop, [step, d.restUntil !== undefined]);
  const any = d.kind === 'activity' || d.exercises.some((e) => e.sets.some((x) => x.done));
  const last = d.kind === 'activity' || step >= d.exercises.length - 1;
  const go = (to: number) => setDraft((o) => ({ ...o, step: to }));
  const finish = () => {
    const { startedAt, step: _, restUntil: __, warm: ___, ...rest } = getState().draft!;
    // Left open overnight, the clock says nothing useful, so no time is recorded.
    const took = startedAt ? Math.round((Date.now() - startedAt) / 60000) : 0;
    const minutes = d.kind === 'activity' ? d.minutes : took > 0 && took < 240 ? took : undefined;
    const now = new Date().toISOString();
    hush();
    update((o) => advance({ ...o, draft: null, today: null, finished: d.id, workouts: [...o.workouts, { ...rest, minutes, date: now }] }, d.id, now));
  };
  const leave = () => confirm('Leave this workout?', "It won't be saved.", 'Leave', () => { hush(); update((o) => ({ ...o, draft: null })); });
  const e = d.exercises[step]; const resting = d.restUntil !== undefined;
  const [barOn, barOff] = resting ? [C.violet, C.lilac2] : [C.good, C.mint2];
  if (d.warm?.ids.length && byId(d.warm.ids[d.warm.at])) return <WarmUp d={d} onLeave={leave} />;
  return (
    <View style={{ gap: 16 }}>
      <Row>
        <IconBtn name="close" label="Leave workout" bg={barOff} onPress={leave} />
        <View style={{ flex: 1, flexDirection: 'row', gap: 6 }}>
          {d.exercises.length > 1 && d.exercises.map((x, i) => {
            const full = x.sets.every((y) => y.done);
            return <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={tr(`${byId(x.id)!.name}${full ? ', done' : ''}`)} accessibilityState={{ selected: i === step }} onPress={() => go(i)} style={{ flex: 1, height: 48, justifyContent: 'center' }}><View style={{ height: i === step ? 14 : 9, borderRadius: 7, backgroundColor: full || i === step ? barOn : barOff }} /></Pressable>;
          })}
        </View>
        <IconBtn name={s.voice ? 'voice' : 'mute'} label={s.voice ? 'Turn spoken cues off' : 'Turn spoken cues on'} bg={barOff} onPress={() => { if (s.voice) hush(); update((o) => ({ ...o, voice: !o.voice })); }} />
      </Row>
      {d.kind === 'activity' ? <ActivityLog d={d} /> : e && (resting ? <Rest key={d.restUntil} until={d.restUntil!} e={e} /> : <One key={e.id} e={e} check={check} />)}
      {!resting && (last ? <Btn big label="Finish workout" disabled={!any} onPress={finish} kind={any && (d.kind === 'activity' || e?.sets.every((x) => x.done)) ? 'good' : 'line'} /> : <Btn label={`Next: ${byId(d.exercises[step + 1].id)!.name}`} kind={e?.sets.every((x) => x.done) ? 'good' : 'line'} onPress={() => go(step + 1)} />)}
      {!last && any && !resting && <Btn kind="text" label="Finish early" onPress={finish} />}
      {last && !any && <T s="small" style={{ textAlign: 'center' }}>Mark at least one set as done to finish.</T>}
    </View>
  );
}

function ActivityLog({ d }: { d: Workout }) {
  return (
    <View style={{ gap: 16 }}>
      <T s="title">{d.title}</T>
      <Scene form={d.title === 'Running' ? 'fast-march' : d.title === 'Yoga' ? 'cat-cow' : 'dead-bug'} tint="mint" height={d.title === 'Running' ? 270 : 190} bare />
      <Card>
        <Row><T s="lead" b>Time</T><Step label="minutes" value={d.minutes ?? 30} by={5} min={5} max={300} unit="minutes" onChange={(minutes) => setDraft((o) => ({ ...o, minutes }))} /></Row>
        <TextInput accessibilityLabel={tr('Notes')} multiline value={d.notes ?? ''} onChangeText={(notes) => setDraft((o) => ({ ...o, notes }))} placeholder={tr('How did it feel?')} placeholderTextColor={C.soft} style={{ backgroundColor: C.wash, borderRadius: 20, padding: 14, minHeight: 90, fontSize: 16, ...font('Roboto_400Regular'), color: C.ink, textAlignVertical: 'top' }} />
        <T s="small" c={C.soft}>Good Habits records this activity but doesn't check its form yet.</T>
      </Card>
    </View>
  );
}
const load = (x: SetLog, ex: Exercise, units: string) => `${amountText(ex, x.reps)}${x.weight ? ` at ${x.weight} ${units}` : ''}`;

function One({ e, check }: { e: LoggedExercise; check: (f: FormId) => void }) {
  const s = useStore(); const d = s.draft!; const p = s.profile!; const ex = byId(e.id)!;
  // Shorter phones get a smaller figure, so the button for a finished set stays on screen.
  const { height: tall } = useWindowDimensions(); const room = Math.max(150, Math.min(300, 300 - (896 - tall) * 1.2));
  const [swap, setSwap] = useState(false); const [learn, setLearn] = useState(false);
  const isNew = !s.workouts.some((w) => w.exercises.some((y) => y.id === e.id && y.sets.some((z) => z.done)));
  const [holdFrom, setHoldFrom] = useState<number | null>(null);
  /** Seconds held on the first side, while the second one is still to come. */
  const [first, setFirst] = useState<number | null>(null);
  const edit = (f: (e: LoggedExercise) => LoggedExercise) => setDraft((o) => ({ ...o, exercises: o.exercises.map((x) => (x.id === e.id ? f(x) : x)) }));
  // Changing one set also changes the ones still to come.
  const change = (i: number, v: Partial<SetLog>) => edit((o) => ({ ...o, sets: o.sets.map((y, j) => (j === i || (j > i && !y.done) ? { ...y, ...v } : y)) }));
  const mark = (i: number, done: boolean, reps?: number) => {
    edit((o) => ({ ...o, sets: o.sets.map((y, j) => (j === i ? { ...y, done, reps: reps ?? y.reps } : y)) }));
    const rest = restSeconds(ex, p.goal);
    const more = e.sets.some((y, j) => j !== i && !y.done);
    setDraft((o) => ({ ...o, restUntil: done && more && rest ? Date.now() + rest * 1000 : undefined }));
  };
  const now = e.sets.findIndex((x) => !x.done); const started = e.sets.some((x) => x.done); const x = now >= 0 ? e.sets[now] : null;
  const focus = focusFor(s, ex); const best = bests(s.workouts)[e.id]; const options = alternatives(s, e.id).filter((a) => !d.exercises.some((o) => o.id === a.id)).slice(0, 3);
  const stopHold = (n: number) => {
    if (n && ex.sides && first === null) { setFirst(n); setHoldFrom(Date.now()); say('Switch sides'); return; }
    setHoldFrom(null); setFirst(null);
    // The shorter side counts.
    if (n) mark(now, true, first === null ? n : Math.min(first, n));
  };
  const hurts = () => confirm(`Stop ${ex.name.toLowerCase()}?`, "I'll take it and close variations out of your workouts until you bring them back in Profile. If the pain is sharp, swollen or not easing, see a doctor or physical therapist.", 'Take it out', () => {
    const ids = hurtBy(e.id); const t = new Date().toISOString(); hush();
    // Sets already done stay in the log. The rest of this movement goes.
    update((o) => { const left = o.draft!.exercises.flatMap((y) => (!ids.includes(y.id) ? [y] : y.sets.some((z) => z.done) ? [{ ...y, effort: 'hard' as const, sets: y.sets.filter((z) => z.done) }] : [])); return { ...o, paused: { ...o.paused, ...Object.fromEntries(ids.map((i) => [i, t])) }, draft: left.length ? { ...o.draft!, exercises: left, step: Math.min(o.draft!.step ?? 0, left.length - 1), restUntil: undefined } : null }; });
  });
  if (holdFrom !== null && x) return <Hold key={first === null ? 'first' : 'second'} start={holdFrom} target={x.reps} name={ex.name} moving={ex.pattern === 'cardio'} set={`Set ${now + 1} of ${e.sets.length}${ex.sides ? (first === null ? ', first side' : ', second side') : ''}`} form={ex.id} next={!!ex.sides && first === null} onStop={stopHold} />;
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 6 }}><T s="title" style={{ fontSize: 36, lineHeight: 40 }}>{ex.name}</T><T>{ex.how}</T></View>
      <Btn kind={isNew && !started ? 'main' : 'line'} label={isNew && !started ? 'New to you: learn it first' : 'Show me how'} onPress={() => setLearn(true)} />
      {learn && <Lesson id={ex.id} onClose={() => setLearn(false)} onCheck={check} />}
      <Scene form={ex.id} tint="mint" height={sceneHeight(ex.id, room, Math.min(190, room))} bare />
      {focus && <Card tint="butter" style={{ gap: 4 }}><T b>Focus on this today</T><T>{focus.cue}</T></Card>}
      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {e.sets.map((y, i) => (
            <Pressable key={i} disabled={!y.done} accessibilityRole="button" accessibilityLabel={tr(y.done ? `Set ${i + 1} done, ${load(y, ex, p.units)}. Undo` : `Set ${i + 1}`)} onPress={() => mark(i, false)} style={{ flexGrow: 1, minWidth: 62, height: 46, borderRadius: 23, paddingHorizontal: 8, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: y.done ? C.mint : i === now ? C.ink : C.wash }}>
              {y.done && <Icon name="tick" color={C.good} size={18} w={3} />}<T b c={y.done ? C.good : i === now ? C.card : C.soft}>{y.done ? `${y.reps}${ex.timed ? 's' : ''}` : `Set ${i + 1}`}</T>
            </Pressable>
          ))}
        </View>
        {x ? <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Step wide label={ex.timed ? 'seconds' : 'reps'} value={x.reps} by={ex.timed ? 5 : 1} min={1} unit={ex.sides ? (ex.timed ? 'sec each side' : 'each side') : ex.timed ? 'seconds' : 'reps'} onChange={(reps) => change(now, { reps })} />
            {ex.weighted && <Step wide label="weight to lift" value={x.weight} by={p.units === 'lb' ? 2.5 : 1} unit={ex.equip?.includes('dumbbells') ? `${p.units} each` : p.units === 'lb' ? 'pounds' : 'kilograms'} onChange={(weight) => change(now, { weight })} />}
          </View>
          {ex.timed ? <><Btn big label="Start timer" onPress={() => { setDraft((o) => ({ ...o, restUntil: undefined })); setHoldFrom(Date.now()); say('Get into position'); }} /><Btn kind="text" label="I did it without the timer" onPress={() => mark(now, true)} /></> : <Btn big label="Set done" onPress={() => mark(now, true)} />}
        </> : <T s="lead" b c={C.good}>All sets done.</T>}
        {started && <Effortful value={e.effort} onChange={(effort) => edit((o) => ({ ...o, effort }))} />}
        {started && <T s="small" c={C.soft}>Tap a finished set to undo it.</T>}
        {best && <T s="small" c={C.soft}>Your best: {showBest(best, p.units)}</T>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22 }}>
          {ex.form && <Btn kind="text" label="Check my form" onPress={() => check(ex.form!)} />}
          {!started && <Btn kind="text" label="Swap" onPress={() => setSwap(!swap)} />}
          <Btn kind="text" label="This hurts" onPress={hurts} />
          <Btn kind="text" label="Add a set" onPress={() => edit((o) => ({ ...o, sets: [...o.sets, { ...o.sets[o.sets.length - 1], done: false }] }))} />
        </View>
        {swap && !started && (options.length ? options.map((a) => (
          <Btn key={a.id} kind="line" label={a.name} onPress={() => edit((o) => ({ ...o, id: a.id, sets: o.sets.map((y) => ({ ...y, weight: 0, reps: !!a.timed === !!ex.timed ? y.reps : a.timed ? 20 : 8 })) }))} />
        )) : <T c={C.soft}>Nothing else fits your equipment and the movements you avoid.</T>)}
      </Card>
    </View>
  );
}
function Effortful({ value, onChange }: { value: Effort | null; onChange: (e: Effort) => void }) {
  const names: Record<Effort, string> = { easy: 'Easy', ok: 'About right', hard: 'Too hard' };
  return (
    <View style={{ gap: 8 }}><T b>How did that feel?</T>
      <View style={{ flexDirection: 'row', gap: 6 }}>{(Object.keys(names) as Effort[]).map((k) => <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: value === k }} aria-checked={value === k} onPress={() => onChange(k)} style={{ flexGrow: 1, minHeight: 46, paddingHorizontal: 10, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: value === k ? C.primary : C.wash }}><T b c={value === k ? C.onPrimary : C.ink}>{names[k]}</T></Pressable>)}</View>
    </View>
  );
}

const LEAD = 5;
/** Five seconds to get into position, then it counts up and buzzes at the target. */
function Hold({ start, target, name, set, form, moving, next, onStop }: { start: number; target: number; name: string; set: string; form: string; moving: boolean; next: boolean; onStop: (seconds: number) => void }) {
  const still = useStill(); const { width } = useWindowDimensions();
  const now = useNow(still ? 500 : 100); const held = Math.max(-LEAD, (now - start) / 1000 - LEAD);
  const hit = held >= target; const on = held >= 0; const before = useRef(-LEAD);
  useEffect(() => { const cue = holdCue(before.current, held, target, moving); before.current = held; if (cue) say(cue); }, [held, target, moving]);
  useEffect(() => { scrollToTop(); return hush; }, []);
  useEffect(() => { if (on) Vibration.vibrate(); }, [on]);
  useEffect(() => { if (hit) Vibration.vibrate(); }, [hit]);
  return (
    <View style={{ gap: 14 }}>
      <Row><T s="title" style={{ fontSize: 36, lineHeight: 40, flex: 1 }}>{name}</T><T b>{set}</T></Row>
      <Ring size={Math.min(290, width - 60)} part={on ? held / target : 0}>
        <T accessibilityLiveRegion="none" style={{ fontSize: 84, lineHeight: 92, letterSpacing: -3, ...font('Roboto_900Black'), fontVariant: ['tabular-nums'] }}>{!on ? Math.ceil(-held) : held < 60 ? Math.floor(held) : clock(held)}</T>
        <T b>{!on ? 'Get into position' : `of ${target} seconds`}</T>
      </Ring>
      <View style={{ alignSelf: 'center', backgroundColor: C.butter, borderRadius: 24, paddingHorizontal: 20, paddingVertical: 10 }}><T b style={{ textAlign: 'center' }}>{hit ? (moving ? 'Target reached' : 'Target reached. Stop when your form slips.') : moving ? 'Keep a steady pace' : 'Breathe, and hold steady'}</T></View>
      <Scene form={form} tint="mint" height={sceneHeight(form, 230, 170)} bare moving={on} />
      <Btn big kind="good" label={held < 1 ? 'Cancel' : next ? 'Switch sides' : 'Stop and save'} onPress={() => { hush(); onStop(held >= 1 ? Math.floor(held) : 0); }} />
    </View>
  );
}

/** Fills the screen between sets, so the time and the next set can be read from across the room. */
function Rest({ until, e }: { until: number; e: LoggedExercise }) {
  const s = useStore(); const p = s.profile!; const ex = byId(e.id)!; const total = restSeconds(ex, p.goal);
  const now = useNow(250); const left = Math.ceil((until - now) / 1000); const over = left <= 0;
  const [live] = useState(!over); const n = e.sets.findIndex((x) => !x.done); const next = n >= 0 ? e.sets[n] : null; const before = useRef(left);
  useEffect(() => { const cue = restCue(before.current, left, n >= 0 ? `${ex.name}, set ${n + 1}.` : ''); before.current = left; if (cue) say(cue); }, [left, n, ex.name]);
  useEffect(() => { if (over && live) Vibration.vibrate(); }, [over, live]);
  useEffect(scrollToTop, []);
  const move = (restUntil?: number) => setDraft((o) => ({ ...o, restUntil }));
  return (
    <View style={{ gap: 14 }}>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <T s="lead" b>{over ? 'Ready when you are' : 'Rest'}</T>
        <T style={{ fontSize: 100, lineHeight: 108, letterSpacing: -4, ...font('Roboto_900Black'), fontVariant: ['tabular-nums'] }}>{clock(Math.max(0, left))}</T>
        <View style={{ width: 240, height: 12, borderRadius: 6, backgroundColor: C.lilac2, overflow: 'hidden' }}><View style={{ width: `${Math.max(0, Math.min(100, (left / total) * 100))}%`, height: 12, borderRadius: 6, backgroundColor: C.violet }} /></View>
      </View>
      <Scene form={ex.id} tint="lilac" height={sceneHeight(ex.id, 250, 180)} bare />
      <Card style={{ gap: 14 }}>
        {next && <View><T s="head">Next: set {n + 1} of {e.sets.length}</T><T c={C.soft}>{ex.name}, {load(next, ex, p.units)}</T></View>}
        <Effortful value={e.effort} onChange={(effort) => setDraft((o) => ({ ...o, exercises: o.exercises.map((x) => (x.id === e.id ? { ...x, effort } : x)) }))} />
        {over ? <Btn big label={`Start set ${n + 1}`} onPress={() => move()} /> : <View style={{ flexDirection: 'row', gap: 10 }}><Btn kind="line" label="Add 30 sec" onPress={() => move(until + 30000)} style={{ flex: 1, paddingHorizontal: 8 }} /><Btn label="Skip rest" onPress={() => { hush(); move(); }} style={{ flex: 1, paddingHorizontal: 8 }} /></View>}
      </Card>
    </View>
  );
}
