import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { addDays, dayKey, Meal, proteinGoal, targetFor, trendKg } from '../coach/body';
import { AHEAD, Buy, dayTotal, planAhead, planDay, PlannedMeal, room, shopping, SLOTS, swapMeal, withDay } from '../coach/mealplan';
import { foodName } from '../food';
import { Skip, SKIPS } from '../food/limits';
import { kcalOf, plate, proteinOf, recipeById, recipeName, stepsOf } from '../food/recipes';
import { getLang, tr } from '../i18n';
import { notify } from '../notify';
import { getState, newId, update, useStore } from '../store';
import { Ask } from '../ui/Ask';
import { num, shortDate } from '../ui/inputs';
import { Btn, C, Card, FoodPic, Icon, IconBtn, Pick, Row, scrollToTop, Seg, T, Tint } from '../ui/kit';

const set = (key: string, f: (key: string) => PlannedMeal[]) => update((o) => ({ ...o, mealPlan: withDay(o, key, f(key)) }));
/** Logs a planned meal as eaten, like any other meal. */
export function eatPlanned(key: string, at: number) {
  const m = getState().mealPlan[key]?.[at]; const r = m && recipeById(m.id); if (!m || !r || m.eaten) return;
  const meal: Meal = { id: newId(), date: new Date().toISOString(), items: plate(r, m.x) };
  update((o) => ({ ...o, meals: [...o.meals, meal], mealPlan: withDay(o, key, o.mealPlan[key].map((x, i) => (i === at ? { ...x, eaten: true as const } : x))) }));
}
const PLATE: Record<PlannedMeal['slot'], Tint> = { breakfast: 'butter', lunch: 'mint', dinner: 'sky', snack: 'peach' };
/** One planned meal. Tapping it opens the ingredients and steps. */
export function MealRow({ m, at, day, brief }: { m: PlannedMeal; at: number; day: string; brief?: boolean }) {
  const [open, setOpen] = useState(false); const r = recipeById(m.id); if (!r) return null; const items = plate(r, m.x); const today = day === dayKey(new Date());
  return (
    <View style={{ gap: 10 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityLabel={`${tr(SLOTS[m.slot])}: ${recipeName(r)}`} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
        <FoodPic ids={items.map((a) => a.id)} size={72} tint={PLATE[m.slot]} /><View style={{ flex: 1, gap: 2 }}><T s="small" b c={C.primary}>{SLOTS[m.slot]}</T><T raw s="lead" b style={{ lineHeight: 23 }}>{recipeName(r)}</T><T s="small" c={C.soft}>{num(kcalOf(items))} cal, {Math.round(proteinOf(items))} g protein</T></View>
        {m.eaten ? <Icon name="tick" color={C.good} w={3} /> : <Icon name={open ? 'up' : 'down'} color={C.soft} />}
      </Pressable>
      {open && <View style={{ gap: 12, backgroundColor: C.wash, borderRadius: 20, padding: 14 }}>
        <View style={{ gap: 4 }}><Row><T b>For one person</T><T s="small" c={C.soft}>{r.min} minutes</T></Row>{items.map((a) => <Row key={a.id}><T raw style={{ flex: 1 }}>{foodName(a)}</T><T raw>{getLang() === 'zh' ? `${a.g} 克` : `${a.g} g`}</T></Row>)}<T s="small" c={C.soft}>Weights are for cooked food.</T></View>
        <View style={{ gap: 6 }}>{stepsOf(r).map((x, i) => <View key={i} style={{ flexDirection: 'row', gap: 10 }}><T b c={C.primary}>{i + 1}</T><T raw style={{ flex: 1 }}>{x}</T></View>)}</View>
      </View>}
      {!m.eaten && <View style={{ flexDirection: 'row', gap: 22 }}>{today && <Btn kind="text" label="I ate this" onPress={() => eatPlanned(day, at)} />}{!brief && <Btn kind="text" label="Swap" onPress={() => { setOpen(false); set(day, () => swapMeal(getState(), day, at)); }} />}</View>}
    </View>
  );
}
/** What she leaves out. The first answer makes the plan possible. */
export function FoodLimits({ value, onChange }: { value: Skip[]; onChange: (v: Skip[]) => void }) {
  return <Ask q="What don't you eat?" help="Leave blank if you eat everything. Meal plans and ideas will skip these."><View style={{ backgroundColor: C.wash, borderRadius: 24, padding: 10 }}><Pick multi options={SKIPS} value={value} onChange={onChange} /></View><T s="small" c={C.soft}>If you have an allergy, check every label yourself. The app can't see what's in packaged food or sauces.</T></Ask>;
}
export function MealPlan({ back }: { back: () => void }) {
  const s = useStore(); const today = dayKey(new Date()); const [view, setView] = useState<'meals' | 'list'>('meals'); const [key, setKey] = useState(today); const [asking, setAsking] = useState(s.noFood === null); const [skip, setSkip] = useState<Skip[]>(s.noFood ?? []); const [turn, setTurn] = useState(1);
  useEffect(scrollToTop, [view, asking]);
  const days = Array.from({ length: AHEAD }, (_, i) => addDays(today, i)); const meals = s.mealPlan[key] ?? []; const total = dayTotal(meals); const { target } = targetFor(s); const goal = proteinGoal(s.body!, trendKg(s)); const left = room(s, key);
  const head = <Row style={{ justifyContent: 'flex-start' }}><IconBtn name="back" label="Back to your food log" onPress={back} /><T s="title" style={{ flex: 1 }}>Meal plan</T></Row>;
  if (asking) return (
    <View style={{ gap: 20 }}>{head}
      <Card><FoodLimits value={skip} onChange={setSkip} /></Card>
      <Btn big label={s.noFood === null ? 'Continue' : 'Save and plan again'} onPress={() => { update((o) => { const n = { ...o, noFood: skip, mealPlan: Object.fromEntries(Object.entries(o.mealPlan).map(([k, v]) => [k, v.filter((m) => m.eaten)]).filter(([, v]) => v.length)) }; return n; }); setAsking(false); }} />
      {s.noFood !== null && <Btn kind="text" label="Cancel" onPress={() => { setSkip(s.noFood ?? []); setAsking(false); }} />}
    </View>
  );
  const names = ['Today', 'Tomorrow']; const eaten = meals.some((m) => m.eaten); const short = !eaten && meals.length === 4 && total.protein < goal * 0.8;
  return (
    <View style={{ gap: 16 }}>{head}
      <Seg options={{ meals: 'Meals', list: 'Shopping list' }} value={view} onChange={setView} />
      {view === 'list' ? <Shopping /> : <>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {days.map((k, i) => <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: k === key }} aria-checked={k === key} onPress={() => { setKey(k); setTurn(1); }} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 24, backgroundColor: k === key ? C.sky : C.card }}>{i < 2 ? <T b={k === key}>{names[i]}</T> : <T raw b={k === key}>{shortDate(k)}</T>}</Pressable>)}
        </ScrollView>
        {meals.length ? <Card style={{ gap: 18 }}>
          <View><T s="head">{num(total.kcal)} cal, {Math.round(total.protein)} g protein</T><T s="small" c={C.soft}>Your daily target is about {num(target)} cal and {goal} g of protein.</T></View>
          {meals.map((m, i) => <MealRow key={`${m.slot}${m.id}${i}`} m={m} at={i} day={key} />)}
          {short && <T s="small">Protein is hard to reach with what you leave out. A protein powder that suits you, or more beans and lentils, would help.</T>}
          {!eaten && <Btn kind="line" label="Plan different meals" onPress={() => { set(key, () => planDay(getState(), key, turn)); setTurn(turn + 1); }} />}
          <Btn kind="text" label="Clear this day" onPress={() => set(key, () => [])} style={{ alignSelf: 'flex-start' }} />
        </Card> : key === today && left.kcal < 150 ? <Card tint="mint"><T b>You've reached today's target.</T><T>If you're still hungry, eat something. You can plan tomorrow now.</T></Card> : <Card>
          <T s="head">Nothing planned yet</T><T>Each day adds up to about your calorie target, with enough protein where possible. Swap any meal you don't like.</T>
          <Btn label="Plan this day" onPress={() => set(key, () => planDay(getState(), key))} />
          <Btn kind="line" label="Plan the next 3 days" onPress={() => update((o) => ({ ...o, mealPlan: planAhead(o, 3) }))} />
        </Card>}
        <Btn kind="text" label="Change what you don't eat" onPress={() => { setSkip(s.noFood ?? []); setAsking(true); }} />
        <T s="small" c={C.soft}>These are general meal ideas, not medical advice. If you have a health condition, are pregnant or are breastfeeding, ask a dietitian first.</T>
      </>}
    </View>
  );
}
const STATE = { dry: 'dry', raw: 'raw', drained: 'canned, drained', shelled: 'shelled' } as const;
function amountOf(b: Buy, lb: boolean): string {
  const zh = getLang() === 'zh'; if (b.pieces) return zh ? `${b.pieces} 个` : String(b.pieces);
  const g = zh ? `${num(b.g)} 克` : `${num(b.g)} g`; return lb ? (b.g >= 454 ? (zh ? `${g}（${(b.g / 453.6).toFixed(1)} 磅）` : `${g} (${(b.g / 453.6).toFixed(1)} lb)`) : zh ? `${g}（${Math.ceil(b.g / 28.35)} 盎司）` : `${g} (${Math.ceil(b.g / 28.35)} oz)`) : g;
}
function Shopping() {
  const s = useStore(); const { buy, pantry, days } = shopping(s); const lb = s.profile!.units === 'lb'; const name = (b: Buy) => `${foodName({ id: b.id, name: '' })}${b.state ? (getLang() === 'zh' ? `（${tr(STATE[b.state])}）` : ` (${STATE[b.state]})`) : ''}`;
  if (!buy.length) return <Card><T s="head">Nothing to buy yet</T><T>Plan some meals and everything you need shows up here.</T></Card>;
  const mark = (id: string) => update((o) => ({ ...o, bought: o.bought.includes(id) ? o.bought.filter((x) => x !== id) : [...o.bought, id] }));
  const list = [...buy].sort((a, b) => Number(s.bought.includes(a.id)) - Number(s.bought.includes(b.id)));
  const copy = () => { const text = buy.filter((b) => !s.bought.includes(b.id)).map((b) => `${name(b)}: ${amountOf(b, lb)}`).join('\n'); navigator.clipboard.writeText(text).then(() => notify('List copied', 'Paste it in Notes or a message.'), () => notify("The list wasn't copied", 'Please try again.')); };
  return (
    <>
      <Card style={{ gap: 2 }}>
        <T c={C.soft} style={{ marginBottom: 6 }}>For {days} {days === 1 ? 'day' : 'days'} of planned meals, for one person.</T>
        {list.map((b) => { const on = s.bought.includes(b.id); return (
          <Pressable key={b.id} accessibilityRole="checkbox" accessibilityLabel={`${name(b)}, ${amountOf(b, lb)}`} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => mark(b.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
            <View style={{ width: 28, height: 28, borderRadius: 10, borderWidth: on ? 0 : 2.5, borderColor: C.soft, backgroundColor: on ? C.good : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on && <Icon name="tick" color={C.onGood} size={18} w={3} />}</View>
            <T raw c={on ? C.soft : C.ink} style={{ flex: 1, ...(on ? { textDecorationLine: 'line-through' as const } : {}) }}>{name(b)}</T><T raw c={C.soft}>{amountOf(b, lb)}</T>
          </Pressable>); })}
      </Card>
      <Card tint="butter"><T b>Check you have these at home</T><T raw>{[...pantry.map((id) => foodName({ id, name: '' })), ...['Salt', 'Pepper', 'Garlic', 'Lemon or lime', 'Spices'].map(tr)].join(getLang() === 'zh' ? '、' : ', ')}</T></Card>
      {Platform.OS === 'web' && <Btn kind="line" label="Copy the list" onPress={copy} />}
      {s.bought.length > 0 && <Btn kind="text" label="Uncheck everything" onPress={() => update((o) => ({ ...o, bought: [] }))} />}
    </>
  );
}
