import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { amountText, byId, Exercise, LIBRARY } from '../coach/library';
import { allowed, routineSession, Session } from '../coach/planner';
import { READY, readySession } from '../coach/ready';
import { EQUIPS, Routine } from '../coach/state';
import { FormId } from '../engine/types';
import { tr } from '../i18n';
import { useStore } from '../store';
import { Btn, C, Card, FONT, font, Icon, IconBtn, Row, Scene, scrollToTop, Seg, T, Tint } from '../ui/kit';
import { Lesson } from './Lesson';
import { emptyRoutine, GROUPS } from './Routines';
import { Thumb } from './Today';

const TINTS: Tint[] = ['peach', 'mint', 'lilac', 'butter', 'sky'];
const VIEWS = { ready: 'Ready-made', own: 'My own', learn: 'Exercises' } as const;
type View3 = keyof typeof VIEWS;
/** Everything besides today's plan: short ready-made workouts, her own, and a lesson for every exercise. */
export function More({ start, edit, back, check }: { start: (n: Session) => void; edit: (r: Routine) => void; back: () => void; check: (f: FormId) => void }) {
  const s = useStore(); const [view, setView] = useState<View3>(s.routines.length ? 'own' : 'ready');
  useEffect(scrollToTop, [view]);
  return (
    <View style={{ gap: 16 }}>
      <Row style={{ justifyContent: 'flex-start' }}><IconBtn name="back" label="Back to today's workout" onPress={back} /><T s="title" style={{ flex: 1 }}>More workouts</T></Row>
      <Seg options={VIEWS} value={view} onChange={setView} />
      {view === 'ready' ? <ReadyList start={start} /> : view === 'own' ? <Own start={start} edit={edit} /> : <Library check={check} />}
    </View>
  );
}
function ReadyList({ start }: { start: (n: Session) => void }) {
  const s = useStore(); const [open, setOpen] = useState<string | null>(null);
  const list = READY.map((r) => ({ r, n: readySession(s, r) })); const fits = list.filter((x) => x.n); const hidden = list.length - fits.length;
  return (
    <>
      <T c={C.soft}>Short workouts for any day. Your plan waits and carries on where it left off.</T>
      {fits.map(({ r, n }, k) => { const on = open === r.id; return (
        <Card key={r.id}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} aria-expanded={on} accessibilityLabel={tr(r.title)} onPress={() => setOpen(on ? null : r.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Thumb id={n!.items[0].ex.id} tint={TINTS[k % 5]} size={64} /><View style={{ flex: 1, gap: 2 }}><T s="lead" b style={{ lineHeight: 23 }}>{r.title}</T><T s="small" c={C.soft}>{r.what}</T><T s="small" b>{n!.minutes} minutes</T></View><Icon name={on ? 'up' : 'down'} color={C.soft} />
          </Pressable>
          {on && <>{n!.items.map((i) => <Row key={i.ex.id}><T style={{ flex: 1 }}>{i.ex.name}</T><T s="small" c={C.soft}>{i.sets} {i.sets === 1 ? 'set' : 'sets'} of {amountText(i.ex, i.reps)}</T></Row>)}<Btn label={`Start ${r.title}`} onPress={() => start(n!)} /></>}
        </Card>); })}
      {hidden > 0 && <T s="small" c={C.soft}>Some workouts are hidden because they don't fit your equipment or movements to avoid. You can change both in Profile.</T>}
    </>
  );
}
function Own({ start, edit }: { start: (n: Session) => void; edit: (r: Routine) => void }) {
  const s = useStore();
  return (
    <>
      {!s.routines.length && <><Scene form="squat" tint="lilac" height={250} /><T s="lead">Have a routine you already like? Build it here and start it any time.</T></>}
      {s.routines.map((r, k) => {
        const own = routineSession(s, r);
        return (
          <Card key={r.id}>
            <Row><T raw={r.name !== 'My workout'} s="head" style={{ flex: 1 }}>{r.name}</T><Btn kind="text" label="Edit" onPress={() => edit(r)} /></Row>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{r.items.map((i, n) => <Thumb key={i.id} id={i.id} tint={TINTS[(n + k) % 5]} />)}</View>
            <T c={C.soft}>{r.items.map((i) => byId(i.id)?.name).filter(Boolean).join(', ')}</T>
            <Btn label={own.items.length ? `Start ${r.name}` : 'Nothing here fits right now'} disabled={!own.items.length} onPress={() => start(own)} />
          </Card>
        );
      })}
      <Btn kind={s.routines.length ? 'line' : 'main'} label="Build a workout" onPress={() => edit(emptyRoutine())} />
    </>
  );
}
/** Every exercise in the app, by body part or by name in either language. */
function Library({ check }: { check: (f: FormId) => void }) {
  const s = useStore(); const [q, setQ] = useState(''); const [group, setGroup] = useState(0); const [lesson, setLesson] = useState<string | null>(null);
  const words = q.trim().toLowerCase(); const list = LIBRARY.filter((e) => (words ? e.name.toLowerCase().includes(words) || tr(e.name).toLowerCase().includes(words) : GROUPS[group][1].includes(e.pattern)));
  const about = (e: Exercise) => [e.equip?.length ? e.equip.map((x) => EQUIPS[x]).join(', ') : 'No equipment', ...(e.form ? ['Form check'] : [])].join(', ');
  return (
    <>
      {lesson && <Lesson id={lesson} onClose={() => setLesson(null)} onCheck={check} />}
      <TextInput accessibilityLabel={tr('Find an exercise')} value={q} onChangeText={setQ} maxLength={40} placeholder={tr('Find an exercise')} placeholderTextColor={C.soft} autoCorrect={false} style={{ backgroundColor: C.card, borderRadius: 24, paddingHorizontal: 20, minHeight: 56, fontSize: 18, ...font(FONT.body), color: C.ink }} />
      {!words && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{GROUPS.map(([name], i) => <Pressable key={name} accessibilityRole="radio" accessibilityLabel={tr(name)} accessibilityState={{ checked: i === group }} aria-checked={i === group} onPress={() => setGroup(i)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22, backgroundColor: i === group ? C.sky : C.card }}><T b={i === group}>{name}</T></Pressable>)}</View>}
      <Card style={{ padding: 8, gap: 0 }}>
        {list.map((e, i) => (
          <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={tr(`Learn the ${e.name.toLowerCase()}`)} onPress={() => setLesson(e.id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 20, opacity: pressed ? 0.7 : 1 })}>
            <Thumb id={e.id} tint={TINTS[i % 5]} /><View style={{ flex: 1 }}><T b>{e.name}</T><T s="small" c={C.soft}>{about(e)}</T>{!!s.paused[e.id] && <T s="small" c={C.fix}>Paused because it hurt</T>}</View><Icon name="next" color={C.soft} />
          </Pressable>))}
        {!list.length && <T style={{ padding: 12 }}>Nothing with that name. Try a shorter word.</T>}
      </Card>
      {list.some((e) => !allowed(e, s)) && <T s="small" c={C.soft}>Your plan only uses exercises that fit your equipment. You can still learn the others here.</T>}
    </>
  );
}
