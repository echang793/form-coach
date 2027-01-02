import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { amount } from '../coach/feedback';
import { byId } from '../coach/library';
import { ENGINE_VERSION } from '../engine/analyze';
import { FORMS } from '../engine/forms';
import { Analysis, FormId } from '../engine/types';
import { update, useStore } from '../store';
import { Btn, C, Card, EditBtn, Fit, Meter, Pick, Row, Rule, Scene, scrollToTop, Seg, Step, StillView, T, Tint, Trend, when } from '../ui/kit';
import { LYING } from '../ui/moves';
import { ShareCard } from '../ui/Share';
import { BestRow, LastWeek, Thumb } from './Today';
import { removeAnalysis, Result } from './Check';
import { confirm } from './Profile';
import { PullupPlan } from './PullupPlan';
import { WeightView } from './Weight';
import { Workout } from '../coach/state';
import { bests, showBest } from '../coach/records';

export function Progress({ goCheck }: { goCheck: () => void }) {
  const s = useStore();
  const mine = [...s.analyses].sort((a, b) => a.date.localeCompare(b.date));
  const forms = [...new Set(mine.map((a) => a.form))];
  const [picked, setPicked] = useState<FormId | null>(null);
  const [view, setView] = useState<'weight' | 'goals' | 'form' | 'workouts'>(s.body ? 'weight' : mine.length ? 'form' : 'goals');
  const [open, setOpen] = useState<Analysis | null>(null); const [editing, setEditing] = useState(false);
  useEffect(scrollToTop, [open]);
  if (open) return <Result a={s.analyses.find((a) => a.id === open.id) ?? open} onDone={() => setOpen(null)} />;
  const form = picked && forms.includes(picked) ? picked : forms[forms.length - 1];
  const list = mine.filter((a) => a.form === form);
  const now = list[list.length - 1]; const start = list[0];
  // Only what a check says is good now and was wrong the first time, from checks she hasn't marked as wrong.
  const sure = list.filter((a) => !a.wrong && a.engine === ENGINE_VERSION); const better = sure.length > 1 ? sure[sure.length - 1].checks.filter((c) => c.status === 'good' && sure[0].checks.some((d) => d.id === c.id && d.status === 'fix')) : [];
  const lifts = [...new Set(s.workouts.flatMap((x) => x.exercises.map((e) => e.id)))].flatMap((id) => {
    const tops = [...s.workouts].sort((a, b) => a.date.localeCompare(b.date)).flatMap((x) => x.exercises.filter((e) => e.id === id).map((e) => Math.max(0, ...e.sets.filter((y) => y.done).map((y) => y.weight)))).filter((v) => v > 0);
    return tops.length > 1 ? [{ id, tops }] : [];
  });
  return (
    <View style={{ gap: 16 }}>
      <T s="title">Progress</T>
      <Seg options={(s.body ? { weight: 'Weight', goals: 'Goals', form: 'Form', workouts: 'Workouts' } : { goals: 'Goals', form: 'Form', workouts: 'Workouts' }) as Record<typeof view, string>} value={view} onChange={setView} />
      {view === 'weight' && s.body && <WeightView />}
      {view === 'goals' && <><PullupPlan /><Goals /></>}
      {view === 'workouts' && <><LastWeek /><History /></>}
      {view === 'form' && (!now ? <View style={{ gap: 16 }}><Scene form="plank" tint="peach" height={200} /><T s="lead">Your first form check will show up here. After two, you can compare them side by side.</T><Btn label="Check my form" onPress={goCheck} /></View> : <>
        {forms.length > 1 && <Pick options={Object.fromEntries(forms.map((f) => [f, FORMS[f].name])) as Record<FormId, string>} value={[form]} onChange={([f]) => setPicked(f)} />}
        {list.length > 1 && start.stills[0] && now.stills[0] && <Card>
          <T s="head">First and latest</T>
          <Fit>{(w) => <View style={{ flexDirection: 'row', gap: 10 }}>{[start, now].map((a, i) => <View key={a.id} style={{ gap: 6 }}><StillView still={a.stills[0]} form={a.form} width={(w - 10) / 2} height={(w - 10) * (LYING.includes(a.form) ? 0.34 : 0.6)} tint={i ? 'mint' : 'peach'} /><T s="small" c={C.soft}>{when(a.date)}</T></View>)}</View>}</Fit>
        </Card>}
        {better.length > 0 && <Card tint="mint"><T s="head">You fixed this</T>{better.map((c) => <T key={c.id}>{c.label}: {c.display}</T>)}<ShareCard label="Share this progress" spec={{ title: 'Better form', figure: form, stats: [{ big: String(sure.length), small: 'form checks' }], heading: FORMS[form].name, lines: better.map((c) => `${c.label}: ${c.display}`) }} /></Card>}
        {list.filter((a) => a.hold).length > 1 && <Card><T s="head">Time held</T><T c={C.soft}>Was: {list[0].hold} seconds. Now: {now.hold} seconds.</T><Trend points={list.map((a) => a.hold ?? 0)} minSpan={20} /></Card>}
        {FORMS[form].checks.map((c) => {
          const rows = list.filter((a) => a.engine === ENGINE_VERSION).flatMap((a) => a.checks.filter((x) => x.id === c.id));
          if (!rows.length) return null;
          const a = rows[0]; const b = rows[rows.length - 1];
          return (
            <Card key={c.id}>
              <T s="lead" b>{c.label}</T>
              <T c={C.soft}>{rows.length > 1 ? `Was: ${a.display}. Now: ${b.display}.` : b.display}</T>
              {rows.length > 2 && <Trend points={rows.map((r) => r.value)} minSpan={c.id === 'tempo' || c.id === 'hold' ? 1.5 : Math.abs(rows[0].value) > 3 || Math.abs(b.value) > 3 ? 25 : 0.4} />}
            </Card>
          );
        })}
        <Card><Row><T s="head" style={{ flex: 1 }}>All {FORMS[form].name.toLowerCase()} checks</T><EditBtn on={editing} set={setEditing} what="form checks" /></Row>
        {[...list].reverse().map((a) => { const n = a.checks.filter((c) => c.status === 'fix').length; return (
          <Row key={a.id}><View style={{ flex: 1 }}><T b>{when(a.date)}</T><T s="small" c={C.soft}>{amount(a)}, {n ? `${n} to work on` : 'no corrections'}</T></View>{editing ? <Btn kind="text" label="Delete" onPress={() => confirm('Delete this form check?', 'Its pictures are deleted too.', 'Delete', () => removeAnalysis(a))} /> : <Btn kind="text" label="Open" onPress={() => setOpen(a)} />}</Row>); })}</Card>
      </>)}
      {view === 'workouts' && lifts.length > 0 && <Card><T s="head">Weights</T>{lifts.map((l) => <View key={l.id} style={{ gap: 6 }}><Row><T b>{byId(l.id)?.name}</T><T>{l.tops[0]} to {l.tops[l.tops.length - 1]} {s.profile!.units}</T></Row><Trend points={l.tops} height={60} minSpan={10} /></View>)}</Card>}
    </View>
  );
}

/** The library exercise that stands for each main exercise when setting a goal. */
const GOAL_FOR: Record<FormId, string> = { plank: 'plank', pullup: 'pullup', kneeRaise: 'knee-raise', pushup: 'pushup', squat: 'bw-squat', lunge: 'reverse-lunge', bridge: 'glute-bridge', curl: 'curl', complex: 'complex', rdl: 'rdl', 'db-press': 'db-press', 'lateral-raise': 'lateral-raise', 'side-plank': 'side-plank', 'hip-thrust': 'hip-thrust', 'db-row': 'db-row', 'wall-sit': 'wall-sit' };
function Goals() {
  const s = useStore(); const p = s.profile!; const best = bests(s.workouts);
  const ids = p.mains.map((m) => GOAL_FOR[m]); const others = Object.values(best).filter((b) => !ids.includes(b.id));
  const set = (id: string, v: number | null) => update((o) => { const targets = { ...o.targets }; if (v === null) delete targets[id]; else targets[id] = v; return { ...o, targets }; });
  if (!ids.length && !others.length) return <T s="lead">Choose your main exercises in Profile, and you can set a goal for each one here.</T>;
  const look: [Tint, string][] = [['mint', C.good], ['peach', C.fix], ['lilac', C.violet], ['sky', C.primary]];
  return (
    <View style={{ gap: 12 }}>
      <T s="head">Goals</T>
      {ids.map((id, i) => {
        const ex = byId(id)!; const b = best[id]; const target = s.targets[id]; const unit = ex.timed ? 'seconds' : ex.weighted ? (p.units === 'lb' ? 'pounds' : 'kilograms') : 'reps'; const by = ex.timed ? 5 : ex.weighted ? 2.5 : 1; const [tint, color] = look[i % 4];
        return (
          <Card key={id} style={{ padding: 14 }}>
            <Row><Thumb id={id} tint={tint} size={66} />
              <View style={{ flex: 1, gap: 7 }}><T s="lead" b style={{ lineHeight: 22 }}>{ex.name}</T><T s="small" c={C.soft}>{b ? `Best: ${showBest(b, p.units)}` : 'No sets logged yet'}</T>
                {target !== undefined && <Meter value={b?.value ?? 0} of={target} label={`${ex.name} goal`} tint={tint} color={color} />}</View></Row>
            {target !== undefined ? <Row><View><T b c={b && b.value >= target ? C.good : C.ink}>{b && b.value >= target ? 'Goal reached' : 'Goal'}</T><Btn kind="text" label="Remove" onPress={() => set(id, null)} style={{ alignSelf: 'flex-start', paddingVertical: 4 }} /></View><Step label="goal" value={target} by={by} min={by} unit={unit} onChange={(v) => set(id, v)} /></Row>
              : <Btn kind="line" label="Set a goal" onPress={() => set(id, (b?.value ?? (ex.timed ? 25 : ex.weighted ? 10 : 4)) + by)} />}
          </Card>
        );
      })}
      {others.length > 0 && <Card><T s="head">Other bests</T>{others.map((b, i) => <BestRow key={b.id} b={b} i={i} units={p.units} />)}</Card>}
    </View>
  );
}
function History() {
  const s = useStore(); const [open, setOpen] = useState<string | null>(null); const [count, setCount] = useState(20);
  const list = [...s.workouts].sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) return <T s="lead">Finished workouts will show up here.</T>;
  const line = (w: Workout) => w.exercises.flatMap((e) => { const done = e.sets.filter((x) => x.done); return done.length ? [`${byId(e.id)?.name}: ${done.map((x) => `${x.reps}${byId(e.id)?.timed ? 's' : ''}${x.weight ? ` × ${x.weight} ${s.profile!.units}` : ''}`).join(', ')}`] : []; });
  return (
    <Card style={{ gap: 12 }}>
      {list.slice(0, count).map((w, i) => (
        <View key={w.id} style={{ gap: 8 }}>{i > 0 && <Rule />}
          <Row><View style={{ flex: 1 }}><T b>{w.title}</T><T s="small" c={C.soft}>{when(w.date)}{w.minutes ? `, ${w.minutes} minutes` : ''}</T></View><Btn kind="text" label={open === w.id ? 'Hide' : 'Details'} onPress={() => setOpen(open === w.id ? null : w.id)} /></Row>
          {open === w.id && <View style={{ gap: 6 }}>{line(w).map((l) => <T key={l}>{l}</T>)}{w.notes ? <T raw>{w.notes}</T> : null}<Btn kind="text" label="Delete workout" onPress={() => confirm('Delete this workout?', 'Your bests and next workout will be worked out again without it.', 'Delete', () => update((o) => ({ ...o, workouts: o.workouts.filter((x) => x.id !== w.id) })))} style={{ alignSelf: 'flex-start' }} /></View>}
        </View>
      ))}
      {list.length > count && <Btn kind="line" label="Show older workouts" onPress={() => setCount(count + 20)} />}
    </Card>
  );
}
