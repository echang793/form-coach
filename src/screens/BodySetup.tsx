import { android } from '../device';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { tr } from '../i18n';
import { addDays, Body, dayKey, goalRange, MIN_AGE, MOVES, Plan, planFor, problem, timeline } from '../coach/body';
import { Profile } from '../coach/state';
import { Btn, C, Card, Icon, Pick, Row, Rule, T, Toggle } from '../ui/kit';
import { DateField, HeightField, longDate, Num, num, WeightField, weightText } from '../ui/inputs';
import { Ask } from '../ui/Ask';

export type Draft = { sex: 'f' | 'm' | null; age: number | null; cm: number | null; kg: number | null; move: 1 | 2 | 3; steps: number | null; care: 'yes' | 'no' | null; goalKg: number | null; date: string; pledge: boolean };
export const emptyDraft = (): Draft => ({ sex: null, age: null, cm: null, kg: null, move: 1, steps: null, care: null, goalKg: null, date: '', pledge: false });
export const draftOf = (b: Body, kg: number): Draft => ({ sex: b.sex, age: new Date().getFullYear() - b.born, cm: b.cm, kg, move: b.move, steps: b.steps ?? null, care: null, goalKg: b.goalKg, date: b.goalDate, pledge: b.pledge });
export const minor = (d: Draft) => d.age !== null && d.age >= 5 && d.age < MIN_AGE;
export const stepsOk = (n: number | null) => n === null || (n >= 0 && n <= 60000);
/** The first page has everything it needs. */
export const bodyReady = (d: Draft) => !!d.sex && d.age !== null && d.age >= MIN_AGE && d.age <= 100 && d.cm !== null && d.cm >= 120 && d.cm <= 230 && d.kg !== null && d.kg >= 30 && d.kg <= 300 && stepsOk(d.steps) && d.care === 'no';
const bodyOf = (d: Draft, date = d.date): Body | null => (d.sex && d.age !== null && d.cm !== null && d.kg !== null && d.goalKg !== null ? { sex: d.sex, born: new Date().getFullYear() - d.age, cm: d.cm, startKg: d.kg, startDate: dayKey(new Date()), goalKg: d.goalKg, goalDate: date, move: d.move, pledge: d.pledge, ...(d.steps !== null ? { steps: d.steps } : {}) } : null);
/** The body to save, or null while something is missing. A date that is too soon is moved to the first safe one. */
export function finished(d: Draft, p: Profile): Body | null {
  const b = bodyOf(d); if (!b || !bodyReady(d) || problem(b) || !d.pledge) return null; const plan = planFor(b, p, b.startKg); if (!plan.finish) return null;
  return plan.onTime ? b : { ...b, goalDate: plan.finish };
}

/** How much she moves outside workouts. The step count is optional and more exact. */
export function MoveFields({ move, steps, set }: { move: 1 | 2 | 3; steps: number | null; set: (v: { move?: 1 | 2 | 3; steps?: number | null }) => void }) {
  return <>
    <Ask q="What is an ordinary day like?" help="Don't count workouts."><Pick options={MOVES as unknown as Record<'1' | '2' | '3', string>} value={[String(move) as '1']} onChange={([m]) => set({ move: Number(m) as 1 })} /></Ask>
    <Ask q="How many steps do you take on an average day?" help={android ? 'You can skip this, but it makes the numbers more exact. Your phone\'s health app, such as Google Fit or Samsung Health, can show your average.' : 'You can skip this, but it makes the numbers more exact. On iPhone, open the Health app and search for Steps to see your average.'}><Num label="Average steps a day" unit="steps" value={steps} digits={5} onChange={(v) => set({ steps: v })} />{!stepsOk(steps) && <T s="small" c={C.fix}>Check that number. It should be 60,000 or less.</T>}</Ask>
  </>;
}
/** Page one: what the calorie formula needs, and who it shouldn't be used for. */
export function BodyFields({ d, set, p, setP }: { d: Draft; set: (d: Draft) => void; p: Profile; setP: (p: Profile) => void }) {
  return (
    <View style={{ gap: 28 }}>
      <Ask q="Pounds or kilograms?"><Pick options={{ lb: 'Pounds', kg: 'Kilograms' }} value={[p.units]} onChange={([units]) => setP({ ...p, units })} /></Ask>
      <Ask q="Sex" help="The calorie formula has a version for each."><Pick options={{ f: 'Female', m: 'Male' }} value={d.sex ? [d.sex] : []} onChange={([sex]) => set({ ...d, sex })} /></Ask>
      <Ask q="How old are you?"><Num label="Age" unit="years old" value={d.age} digits={3} onChange={(age) => set({ ...d, age })} /></Ask>
      {minor(d) && <Card tint="butter"><T b>Weight plans are only for adults.</T><T>Bodies under 18 are still growing, so I won't set a calorie target. Workouts and form checks work the same.</T></Card>}
      <Ask q="How tall are you?"><HeightField key={p.units} cm={d.cm} units={p.units} onChange={(cm) => set({ ...d, cm })} /></Ask>
      <Ask q="What do you weigh now?"><WeightField label="Weight now" kg={d.kg} units={p.units} onChange={(kg) => set({ ...d, kg })} /></Ask>
      <MoveFields move={d.move} steps={d.steps} set={(v) => set({ ...d, ...v })} />
      <Ask q="Does any of this apply to you?" help="You're pregnant or breastfeeding. You have or had an eating disorder. You have a condition, or take medicine, that affects your weight or how you eat, such as diabetes. Your answer isn't saved.">
        <Pick options={{ no: 'None of these', yes: 'Yes, at least one' }} value={d.care ? [d.care] : []} onChange={([care]) => set({ ...d, care })} />
      </Ask>
      {d.care === 'yes' && <Card tint="butter"><T b>A calorie target from an app isn't right for you.</T><T>A doctor or registered dietitian can set one that fits. I'll leave food and weight out, and everything else works the same.</T></Card>}
    </View>
  );
}
const MESSAGE: Record<string, string> = { low: "That's below the healthy range for your height, so I can't plan for it.", high: "That's above what I can plan for.", date: 'Choose a date after today.' };

/** Page two: the goal, what it takes, and her promise to log. */
export function GoalFields({ d, set, p }: { d: Draft; set: (d: Draft) => void; p: Profile }) {
  const b = bodyOf(d); const wrong = b && problem(b); const plan = b && !wrong ? planFor(b, p, b.startKg) : null; const range = goalRange(d.cm!, d.kg!);
  const same = d.goalKg !== null && Math.abs(d.goalKg - d.kg!) < 0.25;
  return (
    <View style={{ gap: 28 }}>
      <Ask q="What weight would you like to reach?" help={`For your height, I can plan for ${Math.ceil(Number(weightText(range[0], p.units, 10).split(' ')[0]))} to ${weightText(range[1], p.units)}.`}><WeightField label="Goal weight" kg={d.goalKg} units={p.units} onChange={(goalKg) => set({ ...d, goalKg })} /></Ask>
      <Ask q="By when?" help="If it's too soon to be safe, I'll tell you the first date that works."><DateField label="Goal date" value={d.date} onChange={(date) => set({ ...d, date })} /></Ask>
      {wrong && MESSAGE[wrong] && !(wrong === 'date' && !d.date) && <Card tint="butter"><T b>{MESSAGE[wrong]}</T></Card>}
      {plan && !same && !plan.finish && <Card tint="butter"><T b>You already use very little energy in a day, so there isn't safe room to eat less.</T><T>Choose a goal closer to your weight now, or add training days.</T></Card>}
      {plan && plan.finish && <>
        {!plan.onTime && <Card tint="butter"><T b>{longDate(d.date)} is too soon to be safe.</T><T>At the fastest pace I'd recommend, you'd get there around {longDate(plan.finish)}. Losing or gaining faster mostly costs you muscle and makes it harder to keep.</T><Btn kind="line" label={`Use ${longDate(plan.finish)}`} onPress={() => set({ ...d, date: plan.finish })} /></Card>}
        <PlanCard plan={plan} p={p} goalKg={b!.goalKg} /><Stages b={{ ...b!, goalDate: plan.onTime ? b!.goalDate : plan.finish }} p={p} plan={plan} short />
        <Card tint="mint"><T b>This only works if you log.</T><T>Type what you ate in a few words, such as "a slice of pizza", and I'll estimate the calories. It takes about a minute a day.</T><Toggle label="I'll log what I eat each day" value={d.pledge} onChange={(pledge) => set({ ...d, pledge })} /></Card>
      </>}
    </View>
  );
}
export function PlanCard({ plan, p, goalKg }: { plan: Plan; p: Profile; goalKg: number }) {
  return (
    <Card tint="sky">
      <T s="head">{plan.kind === 'keep' ? 'Keep your weight steady' : 'Your plan'}</T>
      <T s="lead">Eat about {num(plan.target)} calories a day.</T>
      {plan.kind !== 'keep' && <T>{plan.kind === 'lose' ? `That's ${num(plan.use - plan.target)} less than you burn, which is around ${weightText(plan.pace, p.units, 10)} a week.` : `That's ${num(plan.target - plan.use)} more than you burn, which is around ${weightText(plan.pace, p.units, 10)} a week.`}</T>}
      {plan.kind !== 'keep' && <T>You'd reach {weightText(goalKg, p.units)} around {longDate(plan.finish)}.</T>}
      <View style={{ backgroundColor: C.card, borderRadius: 20, padding: 14, gap: 8 }}>
        <T b>Calories you burn on an average day</T>
        {([['Body at rest', plan.parts.rest], ['Daily movement and digestion', plan.parts.move], ['Planned workouts, spread over the week', plan.parts.train], ...(plan.parts.adj ? [['Adjusted from your own logs', plan.parts.adj]] : [])] as [string, number][]).map(([name, v]) => <Row key={name}><T s="small" style={{ flex: 1 }}>{name}</T><T raw s="small">{v < 0 ? `−${num(-v)}` : num(v)}</T></Row>)}
        <Rule /><Row><T b style={{ flex: 1 }}>Total burned</T><T raw b>{num(plan.use)}</T></Row>
      </View>
      <T s="small" c={C.soft}>Workouts are already counted, so you don't need to burn anything extra. These are estimates, and I work them out again each time you weigh in.</T>
    </Card>
  );
}
/** The stages from today to holding the goal. `fold` shows the current one and opens the others with a tap. */
export function Stages({ b, p, plan, short, fold }: { b: Body; p: Profile; plan: Plan; short?: boolean; fold?: boolean }) {
  const list = timeline(b, p, plan); const at = Math.max(0, list.findIndex((x) => x.now)); const [flipped, setFlipped] = useState<string[]>([]); if (!list.length) return null;
  return (
    <Card style={{ gap: 0 }}><T s="head" style={{ marginBottom: 12 }}>Your timeline</T>
      {list.map((x, i) => {
        const open = !fold || (i === at) !== flipped.includes(x.title); const dates = `${longDate(x.from)} – ${longDate(x.to)}`;
        const head = <><View style={{ flex: 1 }}><T b>{x.title}</T><T raw s="small" c={C.soft}>{dates}</T></View>{fold && <Icon name={open ? 'up' : 'down'} color={C.soft} size={20} />}</>;
        return (
          <View key={x.title} style={{ flexDirection: 'row', gap: 14 }}>
            <View style={{ alignItems: 'center' }}><View style={{ width: 22, height: 22, borderRadius: 11, marginTop: 2, backgroundColor: x.now ? C.card : x.to <= dayKey(new Date()) ? C.primary : C.sky2, borderWidth: x.now ? 6 : 0, borderColor: C.coral }} />{i < list.length - 1 && <View style={{ width: 3, flex: 1, minHeight: 14, backgroundColor: C.sky2 }} />}</View>
            <View style={{ flex: 1, paddingBottom: open ? 18 : 10, gap: 2 }}>
              {fold ? <Pressable accessibilityRole="button" accessibilityLabel={`${tr(x.title)}, ${dates}`} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => setFlipped(flipped.includes(x.title) ? flipped.filter((y) => y !== x.title) : [...flipped, x.title])} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 }}>{head}</Pressable> : head}
              {open && <T>{x.fromKg === x.toKg ? `Stay near ${weightText(x.toKg, p.units)}` : `${weightText(x.fromKg, p.units)} to ${weightText(x.toKg, p.units)}`}</T>}
              {open && <T>Eat about {num(x.kcal)} calories a day</T>}
              {open && (!short || x.now) && x.todo.map((t) => <T key={t} s="small" c={C.soft}>• {t}</T>)}
            </View>
          </View>);
      })}
      {!short && <T s="small" c={C.soft}>Train {p.days} {p.days === 1 ? 'day' : 'days'} a week, {p.minutes} minutes each, the whole way through. It protects your muscle while your weight changes.</T>}
    </Card>
  );
}
