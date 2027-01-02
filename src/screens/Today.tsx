import { tr } from '../i18n';
import { ReactNode, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { amountText, byId } from '../coach/library';
import { todaySession, Session } from '../coach/planner';
import { STEP_INFO } from '../coach/pullups';
import { recap } from '../coach/recap';
import { Best, newBests, showBest, thisWeek } from '../coach/records';
import { dayKey } from '../coach/body';
import { easierWeek, mondayOf } from '../coach/easier';
import { Mood, MOODS, Routine, Workout } from '../coach/state';
import { warmUp } from '../coach/warmup';
import { FormId } from '../engine/types';
import { newId, update, useStore } from '../store';
import { Btn, C, Card, Confetti, Figure, Icon, IconBtn, NavCard, NavRow, Pick, PopIn, Row, Scene, scrollToTop, T, Tint, font } from '../ui/kit';
import { Mode } from '../ui/theme';
import { ShareCard } from '../ui/Share';
import { Active } from './Active';
import { FoodCard } from './Food';
import { BackupCard } from '../ui/Backup';
import { emptyRoutine, RoutineEditor } from './Routines';
import { More } from './More';
import { isEasy } from '../coach/ready';

export const amountOf = (id: string, n: number) => amountText(byId(id), n);
export const Picture = ({ id, width, height }: { id: string; width: number; height: number }) => <Figure form={id} width={width} height={height} />;
/** A picture for days with no exercise list. */
const HERO = { run: 'fast-march', yoga: 'cat-cow', pilates: 'dead-bug' };
const TINTS: Tint[] = ['peach', 'mint', 'lilac', 'butter', 'sky'];
/** A small picture of the exercise, or its first letter when there is no figure for it. */
export function Thumb({ id, tint, size = 56 }: { id: string; tint: Tint; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size * 0.34, backgroundColor: C[tint], alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><Picture id={id} width={size - 6} height={size - 8} /></View>;
}
export const BestRow = ({ b, i, units }: { b: Best; i: number; units: 'lb' | 'kg' }) => <Row style={{ justifyContent: 'flex-start' }}><Thumb id={b.id} tint={TINTS[i % 5]} /><T b style={{ flex: 1 }}>{byId(b.id)!.name}</T><T>{showBest(b, units)}</T></Row>;

/** `pop` fills in today's circle a moment after the screen opens, for the end of a workout. */
function Week({ workouts, pop }: { workouts: Workout[]; pop?: boolean }) {
  const tick = <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.mint2 }}><Icon name="tick" color={C.good} size={19} w={3} /></View>;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {thisWeek(workouts).map((d) => (
        <View key={d.day} accessible accessibilityLabel={tr(`${d.day}: ${d.trained ? 'trained' : 'no workout'}`)} style={{ alignItems: 'center', gap: 6 }}>
          <View style={{ width: 36, height: 36 }}>
            {(!d.trained || (pop && d.today)) && <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: d.today ? C.card : 'transparent', borderWidth: d.today ? 2.5 : 2, borderColor: d.today ? C.primary : C.sky2 }} />}
            {d.trained && (pop && d.today ? <PopIn>{tick}</PopIn> : tick)}
          </View>
          <T s="small" b={d.today} c={d.today ? C.ink : C.soft}>{d.day}</T>
        </View>
      ))}
    </View>
  );
}
const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Morning' : h < 18 ? 'Afternoon' : 'Evening'; };

export function Today({ check, mode, food, coach }: { check: (f: FormId) => void; mode: Mode; food: () => void; coach: () => void }) {
  const s = useStore(); const [editing, setEditing] = useState<Routine | null>(null); const [mine, setMine] = useState(false); const [asking, setAsking] = useState(false);
  useEffect(scrollToTop, [mine]);
  if (s.draft) return <Active check={check} />;
  const done = s.workouts.find((w) => w.id === s.finished);
  if (editing) return <RoutineEditor start={editing} onClose={() => setEditing(null)} />;
  if (done) return <Summary w={done} onSave={setEditing} />;
  const n = todaySession(s); const p = s.profile!; const mood = s.today?.date === dayKey(new Date()) ? s.today.mood : []; const week = easierWeek(s);
  const setMood = (m: Mood[]) => update((o) => ({ ...o, today: m.length ? { date: dayKey(new Date()), mood: m } : null }));
  const start = (n: Session) => update((o) => ({
    ...o, draft: {
      id: newId(), date: new Date().toISOString(), title: n.title, kind: n.kind, slot: n.slot, minutes: n.kind === 'activity' ? n.minutes : undefined, startedAt: Date.now(), step: 0, ...(n.light ? { light: true as const } : {}),
      ...(n.items.length && !isEasy(n.title) ? { warm: { ids: warmUp(o, n.items.map((i) => i.ex), n.minutes > 0 && n.minutes <= 15), at: 0, from: null } } : {}),
      exercises: n.items.map((i) => ({ id: i.ex.id, effort: null, sets: Array.from({ length: i.sets }, () => ({ reps: i.reps, weight: i.weight, done: false })) })),
    },
  }));
  if (mine) return <More back={() => setMine(false)} edit={setEditing} check={check} start={(x) => { setMine(false); start(x); }} />;
  const feeling = asking || mood.length > 0; const whys = n.items.filter((i) => i.why);
  const hero = n.items[0]?.ex.id ?? HERO[n.activity ?? 'yoga'];
  return (
    <View style={{ gap: 16 }}>
      <Row><T s="title" style={{ flex: 1 }} numberOfLines={1} adjustsFontSizeToFit>{hello()}{p.name ? `, ${p.name}` : ''}</T><IconBtn name={mode === 'dark' ? 'sun' : 'moon'} label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onPress={() => update((o) => ({ ...o, theme: mode === 'dark' ? 'light' : 'dark' }))} /></Row>
      <Week workouts={s.workouts} />
      {new Date().getDay() === 1 && <LastWeek brief />}
      <Scene form={hero} tint="sky" height={350} side>
        <View style={{ position: 'absolute', left: 22, top: 26, width: '52%', gap: 6 }}><T style={{ fontSize: 32, lineHeight: 36, letterSpacing: -0.8, ...font('Roboto_900Black') }} accessibilityRole="header">{n.title}</T><T>{n.items.length ? `${n.items.length} exercises\n` : ''}{n.minutes} minutes</T></View>
        <View style={{ position: 'absolute', left: 18, bottom: 18 }}><Btn big label="Start" onPress={() => start(n)} style={{ paddingHorizontal: 40 }} /></View>
      </Scene>
      <T c={C.soft}>{n.note}</T>
      {week === 'on' && <Card tint="mint"><T s="head">This is an easier week</T><T>You've trained five weeks in a row. Fewer sets and lighter weights this week let your body catch up, and next week picks up where you left off.</T><Btn kind="text" label="Train as usual instead" onPress={() => update((o) => ({ ...o, easySkip: mondayOf(Date.now()) }))} style={{ alignSelf: 'flex-start' }} /></Card>}
      {week === 'skipped' && <Btn kind="text" label="Make this an easier week after all" onPress={() => update((o) => ({ ...o, easySkip: null }))} style={{ alignSelf: 'flex-start' }} />}
      {n.items.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
        {n.items.map((i, k) => (
          <View key={i.ex.id} style={{ width: 144, backgroundColor: C[TINTS[k % 5]], borderRadius: 28, padding: 14, gap: 8 }}>
            <View style={{ height: 104, alignItems: 'center', justifyContent: 'flex-end' }}><Picture id={i.ex.id} width={116} height={104} /></View>
            <T b style={{ lineHeight: 20 }}>{i.ex.name}</T><T s="small" c={C.soft}>{i.sets} sets of {amountOf(i.ex.id, i.reps)}{i.weight ? `, ${i.weight} ${p.units}` : ''}</T>
          </View>
        ))}
      </ScrollView>}
      {feeling && <Card>
        <T s="head">How is today?</T>
        <View style={{ backgroundColor: C.wash, borderRadius: 24, padding: 10 }}><Pick multi options={MOODS} value={mood} onChange={setMood} /></View>
        {n.changes?.map((c) => <T key={c}>{c}</T>)}
        {(mood.includes('legs') || mood.includes('arms')) && <T s="small" c={C.soft}>Sore muscles are fine to train around. Sharp pain isn't, so rest and see a doctor if it doesn't ease.</T>}
        <Btn kind="text" label={mood.length ? 'Back to the usual workout' : 'Close'} onPress={() => { setMood([]); setAsking(false); }} style={{ alignSelf: 'flex-start' }} />
      </Card>}
      <NavCard>
        {!feeling && <NavRow icon="rest" tint="peach" label="Not feeling this today?" onPress={() => setAsking(true)} />}
        <NavRow icon="today" tint="mint" label="More workouts and exercises" onPress={() => setMine(true)} />
        {s.body && <NavRow icon="coach" tint="lilac" label="Ask your coach" onPress={coach} />}
      </NavCard>
      <BackupCard />
      {s.body && <FoodCard open={food} />}
      {whys.length > 0 && <Card><T s="head">Why this workout</T>{whys.map((i) => <T key={i.ex.id} c={C.soft}><T b>{i.ex.name}. </T>{i.why}</T>)}</Card>}
    </View>
  );
}
/** A look back at last week. On Mondays Today shows one line of it, which opens. Progress always has the whole thing. */
export function LastWeek({ brief }: { brief?: boolean }) {
  const s = useStore(); const r = recap(s); const p = s.profile!; const [open, setOpen] = useState(!brief);
  if (!r || (brief && s.recapSeen === r.week)) return null;
  const sum = `${r.sessions} ${r.sessions === 1 ? 'workout' : 'workouts'}, ${r.sets} sets${r.minutes ? `, ${r.minutes} minutes` : ''}.`;
  return (
    <Card tint="butter">
      {brief ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityLabel={tr('Last week')} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ flex: 1 }}><T s="lead" b>Last week</T>{!open && <T s="small">{sum}</T>}</View><Icon name={open ? 'up' : 'down'} color={C.soft} /></Pressable> : <T s="head">Last week</T>}
      {open && <>
        <T s="lead">{sum} {r.sessions >= p.days ? 'You hit your weekly goal.' : `Your goal is ${p.days}. This week is a fresh start.`}</T>
        {r.bests.length > 0 && <View><T b>New bests</T>{r.bests.slice(0, 4).map((b) => <T key={b.id}>{byId(b.id)!.name}: {showBest(b, p.units)}</T>)}</View>}
        {r.fixed.length > 0 && <View><T b>Form you fixed</T>{r.fixed.map((f) => <T key={f}>{f}</T>)}</View>}
        {r.focus && <View><T b>This week, work on your {r.focus.name.toLowerCase()}</T><T>{r.focus.cue}</T></View>}
        <ShareCard label="Share my week" spec={{ title: 'My week', figure: 'goblet-squat', stats: [{ big: String(r.sessions), small: r.sessions === 1 ? 'workout' : 'workouts' }, { big: String(r.sets), small: r.sets === 1 ? 'set' : 'sets' }, ...(r.minutes ? [{ big: String(r.minutes), small: 'minutes' }] : [])], heading: r.fixed.length ? 'Form I fixed' : 'New bests', lines: r.fixed.length ? r.fixed : r.bests.map((b) => `${byId(b.id)!.name}: ${showBest(b, p.units)}`) }} />
        {brief && <Btn kind="text" label="Hide" onPress={() => update((o) => ({ ...o, recapSeen: r.week }))} style={{ alignSelf: 'flex-start' }} />}
      </>}
    </Card>
  );
}

const Stat = ({ v, l, tint }: { v: ReactNode; l: string; tint: Tint }) => <View style={{ flex: 1, backgroundColor: C[tint], borderRadius: 24, padding: 14, gap: 2 }}><T s="head" style={{ fontSize: 26, lineHeight: 30 }}>{v}</T><T s="small">{l}</T></View>;
function Summary({ w, onSave }: { w: Workout; onSave: (r: Routine) => void }) {
  const s = useStore(); const p = s.profile!;
  const [party, setParty] = useState(true); useEffect(() => { scrollToTop(); const id = setTimeout(() => setParty(false), 4000); return () => clearTimeout(id); }, []);
  const next = todaySession(s); const records = newBests(s.workouts, w);
  const sets = w.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0);
  const week = thisWeek(s.workouts).filter((d) => d.trained).length;
  return (
    <View style={{ gap: 16 }}>
      <View><Scene form="celebrate" tint="butter" height={280} moving={party} bare plant={false} /><Confetti height={280} /></View>
      <Card style={{ borderRadius: 36, padding: 22, gap: 16 }}>
        <T s="title">Nice work{p.name ? `, ${p.name}` : ''}</T>
        <View style={{ flexDirection: 'row', gap: 10 }}>{w.minutes !== undefined && <Stat v={w.minutes} l={w.minutes === 1 ? 'minute' : 'minutes'} tint="sky" />}{w.kind === 'strength' && <Stat v={sets} l={sets === 1 ? 'set' : 'sets'} tint="peach" />}<Stat v={`${week} of ${p.days}`} l="this week" tint="mint" /></View>
        <Week workouts={s.workouts} pop />
        {week >= p.days && <T b c={C.good}>That's your goal for the week.</T>}
        {s.pullup?.movedBy === w.id && <Card tint="sky"><T s="head">You moved up in your pull-up plan</T><T>Next step: {STEP_INFO[s.pullup.step].name.toLowerCase()}. {STEP_INFO[s.pullup.step].what}</T></Card>}
        {records.length > 0 && <View style={{ gap: 12 }}><T s="head">New bests</T>{records.map((b, i) => <BestRow key={b.id} b={b} i={i} units={p.units} />)}</View>}
        {w.exercises.some((e) => e.effort === 'hard') && <T>You marked something as too hard, so I'll make it a little easier next time.</T>}
        <View style={{ gap: 4 }}><T s="head">Next time</T><T c={C.soft}>{next.title}{next.items.length ? `: ${next.items.map((i) => i.ex.name.toLowerCase()).join(', ')}` : ` for ${next.minutes} minutes`}</T></View>
        <Btn label="Done" onPress={() => update((o) => ({ ...o, finished: null }))} />
        <ShareCard label="Share this workout" spec={{ title: 'Workout done', figure: w.exercises[0]?.id ?? 'goblet-squat', stats: [...(w.minutes !== undefined ? [{ big: String(w.minutes), small: w.minutes === 1 ? 'minute' : 'minutes' }] : []), ...(w.kind === 'strength' ? [{ big: String(sets), small: sets === 1 ? 'set' : 'sets' }] : []), { big: `${week} of ${p.days}`, small: 'this week' }], heading: records.length ? 'New bests' : undefined, lines: records.map((b) => `${byId(b.id)!.name}: ${showBest(b, p.units)}`) }} />
        {w.kind === 'strength' && !s.routines.some((r) => r.name === w.title) && <Btn kind="text" label="Save as my own workout" onPress={() => { update((o) => ({ ...o, finished: null })); onSave({ ...emptyRoutine(), name: '', items: w.exercises.map((e) => ({ id: e.id, sets: e.sets.length, reps: e.sets[0].reps })) }); }} />}
      </Card>
    </View>
  );
}
