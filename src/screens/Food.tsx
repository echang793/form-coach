import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { addDays, Ate, day, dayKey, floorFor, mealKcal, proteinGoal, targetFor, trendKg, daysBetween } from '../coach/body';
import { ideas } from '../coach/ideas';
import { State } from '../coach/state';
import { copy, dayBefore, isSaved, mealId, usual } from '../coach/meals';
import { foodById, foodName, ate, portion, proteinIn, readMeal, stepOf, withGrams } from '../food';
import { portions } from '../food/limits';
import { PANTRY } from '../coach/mealplan';
import { MealPlan, MealRow } from './MealPlan';
import { canPhoto, Guess, guessFood, pickPhoto } from '../food/photo';
import { getLang, tr } from '../i18n';
import { newId, update, useStore } from '../store';
import { Btn, C, Card, Dial, FONT, font, FoodPic, Icon, IconBtn, NavCard, NavRow, Row, scrollToTop, T } from '../ui/kit';
import { longDate, num, Num, shortDate, WeightField, weightText } from '../ui/inputs';

/** Help for anyone whose eating looks far too low. */
export const Care = () => <Card tint="butter"><T b>You're eating or losing faster than is good for you, so I've stopped asking you to cut back.</T><T>If some meals weren't logged, add them and this goes away. If eating has become hard or stressful, please talk to a doctor or someone you trust. In the US, the National Alliance for Eating Disorders helpline is 866-662-1235, on weekdays.</T></Card>;

const sumKcal = (items: Ate[]) => items.reduce((n, a) => n + a.kcal, 0);
const sumProtein = (items: Ate[]) => Math.round(items.reduce((n, a) => n + (proteinIn(a) ?? 0), 0));
const names = (items: Ate[]) => items.map((a) => foodName(a)).join(getLang() === 'zh' ? '、' : ', ');
/** A short look at today's food, for the Today screen. */
export function FoodCard({ open }: { open: () => void }) {
  const s = useStore(); const p = s.profile!; const d = day(s, dayKey(new Date())); const { target, care } = targetFor(s);
  const last = [...s.weights].sort((a, b) => b.date.localeCompare(a.date))[0]; const due = !last || daysBetween(last.date, dayKey(new Date())) >= 3;
  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityLabel={tr(d.closed ? 'See your food log' : 'Log what you ate')} onPress={open} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, opacity: pressed ? 0.7 : 1 })}>
        <Dial value={d.eaten} of={target} label="Calories today" size={68} w={9} color={C.primary} track={C.sky}><Icon name="food" color={C.ink} size={26} w={2} /></Dial>
        <View style={{ flex: 1, gap: 2 }}><T s="head">Food today</T><T>{num(d.eaten)} of {num(target)} cal eaten</T>{d.eaten > 0 ? <T s="small" c={C.soft}>{sumProtein(s.meals.filter((m) => dayKey(m.date) === dayKey(new Date())).flatMap((m) => m.items))} of about {proteinGoal(s.body!, trendKg(s))} g protein</T> : <T s="small" c={C.soft}>Log what you ate</T>}</View><Icon name="next" color={C.soft} size={20} />
      </Pressable>
      {care && <Care />}
      {due && <WeighIn units={p.units} />}
    </Card>
  );
}
export function WeighIn({ units }: { units: 'lb' | 'kg' }) {
  const s = useStore(); const [kg, setKg] = useState<number | null>(null); const ok = kg !== null && kg >= 30 && kg <= 300; const odd = ok && Math.abs(kg! - trendKg(s)) > Math.max(5, trendKg(s) * 0.08); const [sure, setSure] = useState(false);
  const save = () => { if (odd && !sure) { setSure(true); return; } const today = dayKey(new Date()); update((o) => ({ ...o, weights: [...o.weights.filter((w) => w.date !== today), { date: today, kg: kg! }] })); setKg(null); setSure(false); };
  return (
    <View style={{ gap: 8 }}>
      <T b>Weigh in</T>
      <Row style={{ justifyContent: 'flex-start' }}><WeightField bg={C.wash} label="Weight today" kg={kg} units={units} onChange={(v) => { setKg(v); setSure(false); }} /><Btn kind="line" label="Save" disabled={!ok} onPress={save} style={{ marginLeft: 'auto' }} /></Row>
      {odd && sure && <T s="small" c={C.fix}>That's a big change from {weightText(trendKg(s), units, 10)}. If it's right, tap Save again.</T>}
      <T s="small" c={C.soft}>Mornings before breakfast are the most consistent.</T>
    </View>
  );
}

function Ideas({ add, close }: { add: (items: Ate[]) => void; close: () => void }) {
  const s = useStore(); const { left, protein, list } = ideas(s);
  return (
    <Card>
      <Row><T s="head" style={{ flex: 1 }}>What could I eat next?</T><IconBtn name="close" label="Close ideas" bg={C.wash} size={44} onPress={close} /></Row>
      <T>{left < 150 ? "You're close to today's number. If you're still hungry, eat something." : protein > 5 ? `About ${num(left)} calories and ${protein} g of protein to go today.` : `About ${num(left)} calories to go today. You already have enough protein.`}</T>
      {list.map((x) => <Row key={mealId(x.items)}><FoodPic ids={x.items.map((i) => i.id)} /><View style={{ flex: 1 }}><T raw b>{names(x.items.filter((i) => !i.id || !PANTRY.includes(i.id)))}</T><T s="small" c={C.soft}>{num(sumKcal(x.items))} cal, {sumProtein(x.items)} g protein</T>{x.hers && <T s="small" c={C.good}>You've had this before</T>}</View><IconBtn name="plus" label={`Add ${names(x.items)}`} bg={C.sky} size={44} onPress={() => add(x.items)} /></Row>)}
      {list.length > 0 && <T s="small" c={C.soft}>If you have an allergy, check every label yourself.</T>}
    </Card>
  );
}
type Unsure = { name: string; kcal: number | null; p: number | null };
const plain = (t: string) => t.trim().toLowerCase().replace(/\s+/g, ' ');
/** A food she typed in before, by the same name. */
const remembered = (list: { name: string; kcal: number; p?: number }[], name: string) => list.find((f) => plain(f.name) === plain(name));
const asFood = (f: { name: string; kcal: number; p?: number }): Ate => ({ name: f.name, g: 0, kcal: f.kcal, ...(f.p !== undefined ? { p: f.p } : {}) });
const remember = (list: State['myFoods'], more: State['myFoods']): State['myFoods'] => [...list.filter((f) => !more.some((m) => plain(m.name) === plain(f.name))), ...more].slice(-200);
/** A food from its label: a name and two numbers. It is remembered, so next time the name is enough. */
function FromLabel({ done, close }: { done: (f: { name: string; kcal: number; p?: number }) => void; close: () => void }) {
  const [name, setName] = useState(''); const [kcal, setKcal] = useState<number | null>(null); const [p, setP] = useState<number | null>(null); const ok = !!name.trim() && kcal !== null && kcal > 0 && kcal < 5000 && (p === null || p * 4 <= kcal * 1.15 + 5);
  return (
    <Card>
      <Row><T s="head" style={{ flex: 1 }}>Add from a label</T><IconBtn name="close" label="Close" bg={C.wash} size={44} onPress={close} /></Row>
      <T s="small" c={C.soft}>Use the numbers for the amount you ate. The app remembers it, so next time you can just type the name.</T>
      <TextInput accessibilityLabel={tr('Food name')} value={name} onChangeText={setName} maxLength={60} placeholder={tr('Food name')} placeholderTextColor={C.soft} style={{ backgroundColor: C.wash, borderRadius: 20, paddingHorizontal: 16, minHeight: 52, fontSize: 17, ...font(FONT.body), color: C.ink }} />
      <Row><T b>Calories</T><Num bg={C.wash} label="Calories" unit="cal" value={kcal} digits={4} onChange={setKcal} /></Row>
      <Row><T b>Protein</T><Num bg={C.wash} label="Protein in grams" unit="grams" value={p} digits={4} onChange={setP} /></Row>
      {p !== null && kcal !== null && p * 4 > kcal * 1.15 + 5 && <T s="small" c={C.fix}>That's more protein than those calories allow. Check both numbers.</T>}
      <Btn label="Add" disabled={!ok} onPress={() => done({ name: name.trim(), kcal: Math.round(kcal!), ...(p !== null ? { p } : {}) })} />
    </Card>
  );
}
/** A meal she has started but not added, kept while she looks at another tab. */
let pending: { owner: unknown; text: string; items: Ate[]; unknown: Unsure[] } | null = null;
export function Food() {
  const s = useStore(); const today = dayKey(new Date()); const [planning, setPlanning] = useState(false); const [label, setLabel] = useState(false); const [key, setKey] = useState(today); const [was] = useState(pending?.owner === s.body ? pending : null);
  const [text, setText] = useState(was?.text ?? ''); const [items, setItems] = useState<Ate[]>(was?.items ?? []); const [unknown, setUnknown] = useState<Unsure[]>(was?.unknown ?? []); const [tried, setTried] = useState(false);
  const [photo, setPhoto] = useState<'idle' | 'busy' | 'asked'>('idle'); const [guesses, setGuesses] = useState<Guess[]>([]); const [error, setError] = useState(''); const [stuck, setStuck] = useState(false);
  useEffect(() => { pending = { owner: s.body, text, items, unknown }; }, [s.body, text, items, unknown]);
  const d = day(s, key); const { target, care, plan } = targetFor(s); const meals = s.meals.filter((m) => dayKey(m.date) === key); const left = target - d.eaten;
  const foods = meals.flatMap((m) => m.items); const protein = sumProtein(foods); const unsure = foods.filter((a) => proteinIn(a) === null).length; const often = usual(s); const before = dayBefore(s, key);
  const again = (more: Ate[]) => { setItems([...items, ...copy(more)]); setTried(false); };
  const keep = (list: Ate[]) => update((o) => ({ ...o, favorites: isSaved(o, list) ? o.favorites.filter((f) => mealId(f.items) !== mealId(list)) : [...o.favorites, { id: newId(), items: copy(list) }] }));
  const estimate = () => {
    const r = readMeal(text); const mine = r.unknown.map((name) => ({ name, hit: remembered(s.myFoods, name) })); const whole = remembered(s.myFoods, text);
    if (whole) { setItems([...items, asFood(whole)]); setText(''); return; }
    setItems([...items, ...r.items, ...mine.flatMap((x) => (x.hit ? [asFood(x.hit)] : []))]); setUnknown([...unknown, ...mine.filter((x) => !x.hit).map((x) => ({ name: x.name, kcal: null, p: null }))]); setTried(true); if (r.items.length || r.unknown.length) setText(''); };
  const shoot = async () => {
    setError(''); let f: Blob | null = null;
    try { f = await pickPhoto(); if (!f) return; setPhoto('busy'); setGuesses(await guessFood(f)); setPhoto('asked'); } catch (e) { setPhoto('idle'); setError(e instanceof Error ? e.message : 'Please try again.'); }
  };
  const known = unknown.filter((u) => u.kcal !== null && u.kcal > 0 && u.kcal < 5000); const total = items.reduce((n, i) => n + i.kcal, 0) + known.reduce((n, u) => n + u.kcal!, 0); const any = items.length + known.length > 0;
  const add = () => {
    const all = [...items, ...known.map((u) => asFood({ name: u.name, kcal: Math.round(u.kcal!), ...(u.p !== null ? { p: u.p } : {}) }))]; const at = key === today ? new Date().toISOString() : new Date(`${key}T12:00:00`).toISOString();
    update((o) => ({ ...o, meals: [...o.meals, { id: newId(), date: at, items: all }], myFoods: remember(o.myFoods, known.map((u) => ({ name: u.name, kcal: Math.round(u.kcal!), ...(u.p !== null ? { p: u.p } : {}) }))) })); setItems([]); setUnknown([]); setTried(false); setPhoto('idle'); setGuesses([]);
  };
  const planned = key === today ? (s.mealPlan[today] ?? []).map((m, at) => ({ m, at })).filter((x) => !x.m.eaten) : []; const fruit = portions(foods); const goal = proteinGoal(s.body!, trendKg(s));
  const edit = (i: number, v: Ate | null) => setItems(v ? items.map((x, j) => (j === i ? v : x)) : items.filter((_, j) => j !== i));
  const canAsk = key === today && !d.closed && !items.length;
  if (planning) return <MealPlan back={() => { setPlanning(false); scrollToTop(); }} />;
  return (
    <View style={{ gap: 16 }}>
      <Row><T s="title">Food</T><View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><IconBtn name="back" label="Day before" size={44} onPress={() => setKey(addDays(key, -1))} /><T b style={{ minWidth: 84, textAlign: 'center' }}>{key === today ? 'Today' : key === addDays(today, -1) ? 'Yesterday' : shortDate(key)}</T><IconBtn name="next" label="Day after" size={44} disabled={key === today} onPress={() => setKey(addDays(key, 1))} /></View></Row>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          <Dial value={d.eaten} of={target} label="Calories eaten" size={152} w={15} color={C.primary} track={C.sky}><T s="title" style={{ fontSize: 34, lineHeight: 38 }}>{num(d.eaten)}</T><T s="small" c={C.soft}>cal eaten</T><T s="small" c={C.soft}>of {num(target)}</T></Dial>
          <View style={{ flex: 1, gap: 18 }}>
            {([['Protein', 'Protein today', protein, goal, `${protein} of ${goal} g`, C.coral, C.peach], ['Fruit and vegetables', 'Fruit and vegetables today', fruit, 5, `${fruit} of 5 portions`, C.good, C.mint]] as const).map(([name, about, value, of, text, color, track]) => <View key={name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Dial value={value} of={of} label={about} size={46} w={8} color={color} track={track} /><View style={{ flex: 1 }}><T s="small" b style={{ lineHeight: 18 }}>{name}</T><T s="small" c={C.soft}>{text}</T></View></View>)}
          </View>
        </View>
        {unsure > 0 && <T s="small" c={C.soft}>Foods without a protein number aren't in the protein total.</T>}
        <T s="small">{d.moved ? `Your body burns about ${num(d.used)} calories this day, with ${num(d.moved)} from your workout.` : `Your body burns about ${num(d.used)} calories this day.`}</T>
        {d.closed && <T b>{d.eaten < floorFor(s.body!) * 0.8 ? "That's low for a whole day. Add anything you missed, and eat if you're hungry." : left > 150 ? `You finished ${num(left)} under your plan.` : left < -150 ? `You finished ${num(-left)} over. One day doesn't change much, so carry on as normal tomorrow.` : 'Right on plan.'}</T>}
      </Card>
      {care && <Care />}
      {planned.length > 0 && <Card style={{ gap: 16 }}><T s="head">Planned for today</T>{planned.map(({ m, at }) => <MealRow key={`${m.slot}${m.id}`} m={m} at={at} day={today} brief />)}</Card>}
      <Card>
        <T s="head">What did you eat?</T>
        <TextInput accessibilityLabel={tr('What you ate')} multiline value={text} onChangeText={setText} maxLength={300} placeholder={tr('A bowl of rice and chicken with lettuce')} placeholderTextColor={C.soft} style={{ backgroundColor: C.wash, borderRadius: 20, padding: 16, minHeight: 84, fontSize: 17, ...font(FONT.body), color: C.ink, textAlignVertical: 'top' }} />
        <View style={{ flexDirection: 'row', gap: 10 }}><Btn label="Estimate" disabled={!text.trim()} onPress={estimate} style={{ flex: 1 }} />{canPhoto && <Btn kind="line" label="Use a photo" disabled={photo === 'busy'} onPress={() => { void shoot(); }} style={{ flex: 1, paddingHorizontal: 8 }} />}</View>
        {photo === 'busy' && <T c={C.soft} accessibilityLiveRegion="polite">Looking at your photo. The first time downloads 21 MB.</T>}
        {!!error && <T c={C.fix}>{error}</T>}
        {photo === 'asked' && <View style={{ gap: 8 }}>
          <T b>{!guesses.length ? "I can't tell what this is. Type it instead." : guesses[0].score >= 0.4 ? 'This looks like one of these:' : "I'm not sure. Is it one of these?"}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{guesses.map((g) => <Btn key={g.id} kind="line" label={foodName({ id: g.id, name: '' })} onPress={() => { setItems([...items, ate(foodById(g.id)!)]); setPhoto('idle'); }} style={{ minHeight: 46, paddingVertical: 8 }} />)}</View>
          {guesses.length > 0 && <Btn kind="text" label="None of these" onPress={() => setPhoto('idle')} style={{ alignSelf: 'flex-start' }} />}
          <T s="small" c={C.soft}>A photo can't show how much there is, so check the amount after you choose. The photo stays on this phone and isn't saved.</T>
        </View>}
        {tried && !items.length && !unknown.length && <T>I didn't find a food in that. Try naming it, such as "two eggs and toast".</T>}
      </Card>
      {label && <FromLabel close={() => setLabel(false)} done={(f) => { update((o) => ({ ...o, myFoods: remember(o.myFoods, [f]) })); setItems([...items, asFood(f)]); setLabel(false); }} />}
      {stuck && canAsk && <Ideas add={again} close={() => setStuck(false)} />}
      <NavCard>
        <NavRow icon="list" tint="sky" label="Meal plan and shopping list" onPress={() => { setPlanning(true); scrollToTop(); }} />
        {canAsk && !stuck && <NavRow icon="idea" tint="butter" label="What could I eat next?" onPress={() => setStuck(true)} />}
        {!label && <NavRow icon="tag" tint="lilac" label="Add from a label" onPress={() => setLabel(true)} />}
      </NavCard>
      {(before.length > 0 || often.length > 0 || s.favorites.length > 0) && <Card>
        <T s="head">Eat it again</T>
        {before.length > 0 && !items.length && <Btn kind="line" label={key === today ? 'Same as yesterday' : 'Same as the day before'} onPress={() => again(before)} />}
        {s.favorites.map((f) => <Row key={f.id}><FoodPic ids={f.items.map((i) => i.id)} size={56} tint="sky" /><View style={{ flex: 1 }}><T raw b>{names(f.items)}</T><T s="small" c={C.soft}>{num(sumKcal(f.items))} cal, {sumProtein(f.items)} g protein</T></View><IconBtn name="plus" label={`Add ${names(f.items)}`} bg={C.sky} size={44} onPress={() => again(f.items)} /><IconBtn name="close" label={`Forget ${names(f.items)}`} bg={C.wash} size={44} onPress={() => keep(f.items)} /></Row>)}
        {often.length > 0 && <><T b>Recent meals</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{often.map((m) => <Pressable key={mealId(m)} accessibilityRole="button" accessibilityLabel={tr(`Add ${names(m)}`)} onPress={() => again(m)} style={({ pressed }) => ({ maxWidth: '100%', minHeight: 46, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 23, backgroundColor: C.wash, opacity: pressed ? 0.7 : 1 })}><T raw numberOfLines={2}>{names(m)}</T></Pressable>)}</View></>}
      </Card>}
      {(items.length > 0 || unknown.length > 0) && <Card>
        <T s="head">Check the amounts</T>
        {items.map((a, i) => (
          <View key={`${a.name}${i}`} style={{ gap: 6, paddingVertical: 4 }}>
            <Row><T b raw={!!a.id} style={{ flex: 1 }}>{foodName(a)}</T><T b>{num(a.kcal)} cal</T></Row>
            {proteinIn(a) !== null && <T s="small" c={C.soft}>{proteinIn(a)} g protein</T>}
            <Row><T raw s="small" c={C.soft} style={{ flex: 1 }}>{portion(a)}</T>
              {a.g > 0 && <IconBtn name="minus" label={`Less ${foodName(a)}`} bg={C.wash} size={44} onPress={() => { const g = a.g - stepOf(a); edit(i, g < stepOf(a) * 0.45 ? null : withGrams(a, g)); }} />}{a.g > 0 && <IconBtn name="plus" label={`More ${foodName(a)}`} bg={C.wash} size={44} onPress={() => edit(i, withGrams(a, Math.min(3000, a.g + stepOf(a))))} />}<IconBtn name="close" label={`Remove ${foodName(a)}`} bg={C.wash} size={44} onPress={() => edit(i, null)} /></Row>
          </View>))}
        {unknown.map((u, i) => <View key={`${u.name}${i}`} style={{ gap: 6, backgroundColor: C.butter, borderRadius: 20, padding: 14 }}><T raw b>{getLang() === 'zh' ? `我不认识“${u.name}”` : `I don't know "${u.name}"`}</T><T s="small">If you know the calories, enter them. Otherwise I'll leave it out.</T><Row><T b>Calories</T><Num label="Calories" unit="cal" value={u.kcal} digits={4} onChange={(kcal) => setUnknown(unknown.map((x, j) => (j === i ? { ...x, kcal } : x)))} /></Row><Row><T b>Protein</T><Num label="Protein in grams" unit="grams" value={u.p} digits={4} onChange={(p) => setUnknown(unknown.map((x, j) => (j === i ? { ...x, p } : x)))} /></Row><Row><T s="small" c={C.soft} style={{ flex: 1 }}>I'll remember it for next time.</T><Btn kind="text" label="Remove" onPress={() => setUnknown(unknown.filter((_, j) => j !== i))} /></Row></View>)}
        <Btn big label={`Add ${num(total)} calories`} disabled={!any} onPress={add} />
        <T s="small" c={C.soft}>These are estimates from USDA averages. Oil, sauces and portion size can change them by a quarter or more.</T>
      </Card>}
      {meals.length > 0 && <Card><T s="head">Logged</T>{meals.map((m) => <Row key={m.id} style={{ alignItems: 'flex-start' }}><View style={{ flex: 1 }}>{m.items.map((a, i) => <T key={i} raw={!!a.id}>{foodName(a)}</T>)}</View><View style={{ alignItems: 'flex-end' }}><T b>{num(mealKcal(m))} cal</T><T s="small" c={C.soft}>{sumProtein(m.items)} g protein</T><View style={{ flexDirection: 'row', gap: 18 }}><Btn kind="text" label={isSaved(s, m.items) ? 'Unsave' : 'Save'} onPress={() => keep(m.items)} /><Btn kind="text" label="Delete" onPress={() => update((o) => ({ ...o, meals: o.meals.filter((x) => x.id !== m.id) }))} /></View></View></Row>)}<T s="small" c={C.soft}>Save a meal you eat often to log it with one tap.</T></Card>}
      {meals.length > 0 && <Btn kind={d.closed ? 'line' : 'good'} label={d.closed ? 'Add more to this day' : "That's everything for this day"} onPress={() => { update((o) => ({ ...o, closed: d.closed ? o.closed.filter((k) => k !== key) : [...o.closed, key] })); scrollToTop(); }} />}
      <T s="small" c={C.soft}>The protein goal suits healthy adults who train. If you have kidney disease, follow your doctor's number instead.</T>
      {plan.kind !== 'keep' && !!plan.finish && !care && <T s="small" c={C.soft}>On this plan you'd reach your goal around {longDate(plan.finish)}.</T>}
    </View>
  );
}
