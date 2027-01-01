import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { addDays, Body, currentPlan, dayKey, daysBetween, Plan, targetFor, trendKg, week, Weigh } from '../coach/body';
import { tr } from '../i18n';
import { change, due, EVERY, fits, fromLength, hiddenProgress, lengthText, Measure, SAME, toLength } from '../coach/measure';
import { update, useStore } from '../store';
import { Btn, C, Card, Row, T, Trend } from '../ui/kit';
import { longDate, num, Num, shortDate, weightText } from '../ui/inputs';
import { PlanCard, Stages } from './BodySetup';
import { Care, WeighIn } from './Food';

/** Her readings as dots, the plan as a dashed line and the goal as a level line. */
function Chart({ b, plan, weights, width }: { b: Body; plan: Plan; weights: Weigh[]; width: number }) {
  const h = 170; const pad = 12; const all = [...weights].sort((a, c) => a.date.localeCompare(c.date)); const end = plan.points[plan.points.length - 1].date; const total = Math.max(14, daysBetween(b.startDate, end));
  const ys = [b.startKg, b.goalKg, ...all.map((w) => w.kg), ...plan.points.map((q) => q.kg)]; const lo = Math.min(...ys) - 0.5; const hi = Math.max(...ys) + 0.5;
  const x = (k: string) => pad + (Math.max(0, daysBetween(b.startDate, k)) / total) * (width - pad * 2); const y = (kg: number) => pad + ((hi - kg) / (hi - lo)) * (h - pad * 2);
  return (
    <View accessible accessibilityLabel={tr('Chart of your weight and plan')}><Svg width={width} height={h}>
      <Line x1={pad} x2={width - pad} y1={y(b.goalKg)} y2={y(b.goalKg)} stroke={C.good} strokeWidth={3} strokeDasharray="1 8" strokeLinecap="round" />
      <Path d={plan.points.map((q, i) => `${i ? 'L' : 'M'}${x(q.date).toFixed(1)} ${y(q.kg).toFixed(1)}`).join('')} stroke={C.sky2} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {all.length > 1 && <Path d={all.map((w, i) => `${i ? 'L' : 'M'}${x(w.date).toFixed(1)} ${y(w.kg).toFixed(1)}`).join('')} stroke={C.primary} strokeWidth={3} fill="none" />}
      {all.map((w) => <Circle key={w.date} cx={x(w.date)} cy={y(w.kg)} r={w === all[all.length - 1] ? 7 : 4} fill={w === all[all.length - 1] ? C.coral : C.primary} />)}
    </Svg></View>
  );
}
/** Waist and hips, every two weeks at most. A tape shows change that a scale hides. */
function Tape({ width }: { width: number }) {
  const s = useStore(); const units = s.profile!.units; const list = [...s.measures].sort((a, b) => a.date.localeCompare(b.date)); const last = list[list.length - 1]; const now = dayKey(new Date());
  const [open, setOpen] = useState(false); const [waist, setWaist] = useState<number | null>(null); const [hips, setHips] = useState<number | null>(null);
  const field = (label: string, v: number | null, set: (n: number | null) => void) => <Row><T b>{label}</T><Num bg={C.wash} label={label} unit={units === 'lb' ? 'inches' : 'centimeters'} value={v === null ? null : toLength(v, units)} onChange={(n) => set(n === null ? null : fromLength(n, units))} /></Row>;
  const ok = (waist !== null || hips !== null) && fits(waist) && fits(hips);
  const save = () => { const m: Measure = { date: now, waist, hips }; update((o) => ({ ...o, measures: [...o.measures.filter((x) => x.date !== now), m] })); setOpen(false); setWaist(null); setHips(null); };
  const waists = list.flatMap((m) => (m.waist === null ? [] : [toLength(m.waist, units)]));
  return (
    <Card>
      <T s="head">Waist and hips</T>
      {(['waist', 'hips'] as const).map((part) => { const c = change(s, part); const name = part === 'waist' ? 'Your waist' : 'Your hips'; return c && <T key={part}>{Math.abs(c.cm) < SAME ? `${name}: about the same since ${shortDate(c.from)}.` : `${name}: ${lengthText(Math.abs(c.cm), units)} ${c.cm < 0 ? 'smaller' : 'bigger'} since ${shortDate(c.from)}.`}</T>; })}
      {hiddenProgress(s) && <View style={{ backgroundColor: C.mint, borderRadius: 20, padding: 14 }}><T b>The scale barely moved, but your waist did.</T><T>That can mean less fat and more muscle, so keep going.</T></View>}
      {waists.length > 1 && <View accessible accessibilityLabel={tr('Chart of your waist')}><Trend points={waists} width={width - 36} minSpan={units === 'lb' ? 2 : 5} /></View>}
      {open ? <>
        {field('Waist size', waist, setWaist)}{field('Hip size', hips, setHips)}
        <T s="small" c={C.soft}>Waist: level with your belly button, after breathing out. Hips: around the widest part. Keep the tape snug, not tight.</T>
        {((waist !== null && !fits(waist)) || (hips !== null && !fits(hips))) && <T s="small" c={C.fix}>Check that number. It should be between {lengthText(40, units)} and {lengthText(220, units)}.</T>}
        <View style={{ flexDirection: 'row', gap: 10 }}><Btn label="Save" disabled={!ok} onPress={save} style={{ flex: 1 }} /><Btn kind="line" label="Cancel" onPress={() => setOpen(false)} style={{ flex: 1 }} /></View>
      </> : due(s) ? <><T c={C.soft}>{last ? 'It has been two weeks, so this is a good time to measure.' : 'Weight can stall while your shape changes. A tape measure every two weeks shows it.'}</T><Btn kind="line" label="Add measurements" onPress={() => setOpen(true)} /></>
        : <T s="small" c={C.soft}>Measure again around {shortDate(addDays(last!.date, EVERY))}. More often than that mostly shows noise.</T>}
      {[...list].reverse().slice(0, 4).map((m) => <Row key={m.date}><View style={{ flex: 1 }}><T b>{shortDate(m.date)}</T><T s="small">{[m.waist !== null ? `Waist ${lengthText(m.waist, units)}` : '', m.hips !== null ? `Hips ${lengthText(m.hips, units)}` : ''].filter(Boolean).join(', ')}</T></View><Btn kind="text" label="Delete" onPress={() => update((o) => ({ ...o, measures: o.measures.filter((x) => x.date !== m.date) }))} /></Row>)}
    </Card>
  );
}
export function WeightView({ width }: { width: number }) {
  const s = useStore(); const b = s.body!; const p = s.profile!; const plan = currentPlan(s); const { care } = targetFor(s); const kg = trendKg(s); const w = week(s); const [all, setAll] = useState(false);
  const list = [...s.weights].sort((a, c) => c.date.localeCompare(a.date)); const gone = Math.abs(b.startKg - kg); const right = b.goalKg < b.startKg ? kg < b.startKg : kg > b.startKg;
  return (
    <View style={{ gap: 16 }}>
      <Card>
        <Row><T s="head">{weightText(kg, p.units, 10)}</T><T c={C.soft}>Goal: {weightText(b.goalKg, p.units)}</T></Row>
        <T>{plan.reached ? 'You reached your goal. Now the job is to hold it.' : gone < 0.2 ? 'This is your starting point.' : right ? `${weightText(gone, p.units, 10)} closer since you started.` : `${weightText(gone, p.units, 10)} the other way since you started. That's common early on.`}</T>
        {plan.points.length > 1 && <><Chart b={b} plan={plan} weights={s.weights} width={width - 36} /><Row><T s="small" c={C.soft}>{shortDate(b.startDate)}</T><T s="small" c={C.soft}>{longDate(plan.finish)}</T></Row></>}
        <T s="small" c={C.soft}>The number is your average over the last week, because weight jumps around from day to day.</T>
      </Card>
      {care && <Care />}
      {!care && <PlanCard plan={plan} p={p} goalKg={b.goalKg} />}
      {!plan.onTime && !!plan.finish && <Card tint="butter"><T b>Your date has moved.</T><T>At a safe pace you'd now get there around {longDate(plan.finish)}, not {longDate(plan.asked)}.</T><Btn kind="line" label="Move my date" onPress={() => update((o) => ({ ...o, body: { ...o.body!, goalDate: plan.finish } }))} /></Card>}
      <Card><WeighIn units={p.units} /></Card>
      {!care && <Tape width={width} />}
      <Card><T s="head">Last 7 days</T><T>You logged food on {w.logged} of 7 days.</T><T c={C.soft}>{w.average === null ? "Mark a day as finished in your food log, and I'll show your average here." : `On days you finished, you ate about ${num(w.average)} calories on average.`}</T></Card>
      {plan.points.length > 1 && <Stages b={b} p={p} plan={plan} fold />}
      {list.length > 0 && <Card><T s="head">Weigh-ins</T>{list.slice(0, all ? undefined : 6).map((x) => <Row key={x.date}><T>{shortDate(x.date)}</T><T b style={{ flex: 1, textAlign: 'right' }}>{weightText(x.kg, p.units, 10)}</T><Btn kind="text" label="Delete" onPress={() => update((o) => ({ ...o, weights: o.weights.filter((y) => y.date !== x.date) }))} /></Row>)}{list.length > 6 && !all && <Btn kind="text" label="Show all" onPress={() => setAll(true)} />}</Card>}
    </View>
  );
}
