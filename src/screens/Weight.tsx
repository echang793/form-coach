import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { Body, currentPlan, daysBetween, Plan, targetFor, trendKg, week, Weigh } from '../coach/body';
import { tr } from '../i18n';
import { update, useStore } from '../store';
import { Btn, C, Card, Row, T } from '../ui/kit';
import { longDate, num, shortDate, weightText } from '../ui/inputs';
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
      <Card><T s="head">Last 7 days</T><T>You logged food on {w.logged} of 7 days.</T><T c={C.soft}>{w.average === null ? "Mark a day as finished in your food log, and I'll show your average here." : `On days you finished, you ate about ${num(w.average)} calories on average.`}</T></Card>
      {plan.points.length > 1 && <Stages b={b} p={p} plan={plan} />}
      {list.length > 0 && <Card><T s="head">Weigh-ins</T>{list.slice(0, all ? undefined : 6).map((x) => <Row key={x.date}><T>{shortDate(x.date)}</T><T b style={{ flex: 1, textAlign: 'right' }}>{weightText(x.kg, p.units, 10)}</T><Btn kind="text" label="Delete" onPress={() => update((o) => ({ ...o, weights: o.weights.filter((y) => y.date !== x.date) }))} /></Row>)}{list.length > 6 && !all && <Btn kind="text" label="Show all" onPress={() => setAll(true)} />}</Card>}
    </View>
  );
}
