import { getLang, tr } from '../i18n';
import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, TextInput, View } from 'react-native';
import { FORM_LIST } from '../engine/forms';
import { FormId } from '../engine/types';
import { byId, Equip } from '../coach/library';
import { applePage, googleLink, spreadDays, Times } from '../coach/calendar';
import { ACTIVITIES, AVOIDS, EMPTY, EQUIPS, GOALS, Profile as P } from '../coach/state';
import { COACH_URL } from '../config';
import { canRemind, syncReminders } from '../reminders';
import { removeAllStills } from '../files';
import { android } from '../device';
import { Help } from './Help';
import { BackupHelp, RestoreBackup, Steps, SAVE_STEPS } from '../ui/Backup';
import { forgetCopies, getState, update, useStore } from '../store';
import { Btn, C, Card, Face, FONT, Icon, IconBtn, IconName, LangToggle, Tint, Pick, Row, Scene, scrollToTop, Step, T, Toggle, font } from '../ui/kit';
import { confirm, notify } from '../notify';
import { FIGURE_NAMES, FigureKind, look, Skin, SKIN_NAMES } from '../ui/theme';
import { Ask } from '../ui/Ask';
import { FoodLimits } from './MealPlan';
import { shortDate, weightText } from '../ui/inputs';
import { keepSuited } from '../coach/mealplan';
import { Body, dayKey, trendKg } from '../coach/body';
import { BodyFields, bodyReady, Draft, draftOf, emptyDraft, finished, GoalFields, minor, MoveFields } from './BodySetup';

const FORM_NAMES = Object.fromEntries(FORM_LIST.map((f) => [f.id, f.name])) as Record<FormId, string>;
/** Choosing an exercise also ticks the equipment it needs. */
const NEEDS: Partial<Record<FormId, Equip[]>> = { pullup: ['bar'], kneeRaise: ['station'], curl: ['dumbbells'], complex: ['dumbbells'], rdl: ['dumbbells'], 'db-press': ['dumbbells'], 'lateral-raise': ['dumbbells'], 'db-row': ['dumbbells'], 'hip-thrust': ['dumbbells', 'bench'] };
const START: P = { name: '', goal: 'fitness', level: 1, days: 3, minutes: 30, equip: [], avoid: [], enjoys: [], mains: [], tone: 'gentle', units: 'lb' };

const NameField = ({ p, set }: { p: P; set: (p: P) => void }) => <Ask q="What should I call you?"><TextInput accessibilityLabel={tr('Your name')} value={p.name} onChangeText={(name) => set({ ...p, name })} placeholder={tr('First name')} placeholderTextColor={C.soft} autoComplete="given-name" style={{ backgroundColor: C.card, borderRadius: 24, paddingHorizontal: 20, minHeight: 56, fontSize: 18, ...font(FONT.body), color: C.ink }} /></Ask>;
type Edit = { p: P; set: (p: P) => void };
const GoalPart = ({ p, set }: Edit) => <Ask q="What are you working toward?"><Pick options={GOALS} value={[p.goal]} onChange={([goal]) => set({ ...p, goal })} /></Ask>;
const MainsPart = ({ p, set }: Edit) => <Ask q="Which exercises do you do most?" help="These lead your workouts, and I'll add leg work if they leave it out."><Pick multi options={FORM_NAMES} value={p.mains} onChange={(mains) => set({ ...p, mains, equip: [...new Set([...p.equip, ...mains.filter((m) => !p.mains.includes(m)).flatMap((m) => NEEDS[m] ?? [])])] })} /></Ask>;
const TimePart = ({ p, set }: Edit) => <>
  <Ask q="How much training have you done?"><Pick options={{ '1': 'New to this', '2': 'Some experience', '3': 'Train regularly' }} value={[String(p.level) as '1' | '2' | '3']} onChange={([v]) => set({ ...p, level: Number(v) as 1 })} /></Ask>
  <Ask q="How often do you want to train?"><Step label="days" value={p.days} min={1} max={6} onChange={(days) => set({ ...p, days })} unit={p.days === 1 ? 'day' : 'days'} /></Ask>
  <Ask q="How long is a workout?"><Pick options={{ '20': '20 min', '30': '30 min', '45': '45 min', '60': '60 min' }} value={[String(p.minutes) as '20' | '30' | '45' | '60']} onChange={([m]) => set({ ...p, minutes: Number(m) })} /></Ask>
</>;
const LimitsPart = ({ p, set }: Edit) => <>
  <Ask q="What can you use?" help="Leave blank for bodyweight only."><Pick multi options={EQUIPS} value={p.equip} onChange={(equip) => set({ ...p, equip })} /></Ask>
  <Ask q="Should I leave anything out?" help="Workouts will skip these movements."><Pick multi options={AVOIDS} value={p.avoid} onChange={(avoid) => set({ ...p, avoid })} /></Ask>
</>;
const EnjoysPart = ({ p, set }: Edit) => <Ask q="What else do you enjoy?" help="These take the place of some workouts."><Pick multi options={ACTIVITIES} value={p.enjoys} onChange={(enjoys) => set({ ...p, enjoys })} /></Ask>;
const TonePart = ({ p, set }: Edit) => <Ask q="How should I coach you?"><Pick options={{ gentle: 'Gently', direct: 'Straight to the point', detailed: 'Explain why' }} value={[p.tone]} onChange={([tone]) => set({ ...p, tone })} /></Ask>;
const UnitsPart = ({ p, set }: Edit) => <Ask q="Weights in"><Pick options={{ lb: 'Pounds', kg: 'Kilograms' }} value={[p.units]} onChange={([units]) => set({ ...p, units })} /></Ask>;
/** Every training question, for setup. `units` is left out when the weight questions already asked. */
const Fields = ({ units = true, ...e }: Edit & { units?: boolean }) => <View style={{ gap: 28 }}><GoalPart {...e} /><MainsPart {...e} /><TimePart {...e} /><LimitsPart {...e} /><EnjoysPart {...e} /><TonePart {...e} />{units && <UnitsPart {...e} />}</View>;
type Page = 'start' | 'body' | 'goal' | 'train' | 'ready';
/** One topic a page. The two body pages appear only when she wants help with food and weight. */
export function Onboarding() {
  const [p, set] = useState(START); const [focus, setFocus] = useState<'train' | 'both' | null>(null); const [d, setD] = useState<Draft>(emptyDraft); const [at, setAt] = useState<Page>('start');
  // Under 18, or a yes to the health question, means workouts only.
  const plain = focus !== 'both' || minor(d) || d.care === 'yes'; const pages: Page[] = focus === 'both' ? (plain ? ['start', 'body', 'train', 'ready'] : ['start', 'body', 'goal', 'train', 'ready']) : ['start', 'train', 'ready'];
  const i = pages.indexOf(at); const body: Body | null = plain ? null : finished(d, p);
  const ok = at === 'start' ? focus !== null : at === 'body' ? plain || bodyReady(d) : at === 'goal' ? !!body : true;
  const go = (n: number) => { setAt(pages[i + n]); scrollToTop(); };
  const done = () => update((s) => ({ ...s, profile: { ...p, name: p.name.trim() }, body, weights: body ? [{ date: dayKey(new Date()), kg: body.startKg }] : [] }));
  return (
    <View style={{ gap: 28 }}>
      {at !== 'start' && <Row><Btn kind="text" label="Back" onPress={() => go(-1)} /><T c={C.soft}>Step {i + 1} of {pages.length}</T></Row>}
      {at === 'start' && <>
        <View style={{ gap: 12 }}><Scene form="squat" tint="peach" height={300} /><T s="title" style={{ fontSize: 40, lineHeight: 46 }}>A coach that sees your form</T><T s="lead" c={C.soft}>Learn each exercise, film a set and get clear fixes. A few questions first, so everything fits you.</T></View>
        <Ask q="What do you want help with?" help="You can change this later in Profile."><Pick options={{ train: 'Just workouts and form', both: 'Workouts, food and weight' }} value={focus ? [focus] : []} onChange={([f]) => setFocus(f)} /></Ask>
        {focus === 'both' && <Card tint="mint"><T>You'll set a weight goal and a date, get a timeline to reach it, and log what you eat each day.</T></Card>}
        <NameField p={p} set={set} /><LookPicker />
        <Ask q="Used Good Habits before?" help="Bring back your history from a backup instead of setting up again."><RestoreBackup /></Ask>
      </>}
      {at === 'body' && <><T s="title">About your body</T><BodyFields d={d} set={setD} p={p} setP={set} /></>}
      {at === 'goal' && <><T s="title">Your goal</T><GoalFields d={d} set={setD} p={p} /></>}
      {at === 'train' && <><T s="title">Your training</T><Fields p={p} set={set} units={focus !== 'both'} /></>}
      {at === 'ready' && <>
        <T s="title">{p.name.trim() ? `Ready, ${p.name.trim()}` : 'Ready'}</T>
        <Card tint="sky"><T>{p.days} {p.days === 1 ? 'workout' : 'workouts'} a week, {p.minutes} minutes each.</T>{body && <T>Your calorie target counts these workouts, so it may have changed a little.</T>}</Card>
        {!plain && !body && <Card tint="butter"><T b>Your new training days changed the plan. Go back to your goal to check it.</T></Card>}
        <Card tint="mint"><T b>Back up once a week</T><T>Your progress is saved only on this phone. I'll remind you on Today, and the steps are always in Profile.</T><Steps list={SAVE_STEPS} /></Card>
        <Card tint="butter"><T b>Before you start</T><T s="small">Good Habits gives general fitness guidance, not medical care. It can miss problems or get things wrong. Stop if something hurts. If you have a health condition or injury, or you're pregnant, check with your doctor first.</T>{body && <T s="small">Calorie numbers are estimates and can be off by a quarter or more.</T>}</Card>
      </>}
      {at === 'ready' ? <Btn big label="Create my plan" disabled={!plain && !body} onPress={done} /> : <Btn big label="Next" disabled={!ok} onPress={() => go(1)} />}
    </View>
  );
}
/** Turning food and weight on or off later, and changing the goal. */
function WeightPlan() {
  const s = useStore(); const p = s.profile!; const [d, setD] = useState<Draft | null>(null); const [page, setPage] = useState<1 | 2>(1);
  if (!d) return (
    <View style={{ gap: 12 }}><T c={C.soft}>{s.body ? 'You have a weight goal and a food log.' : 'Off. You only see workouts and form checks.'}</T>
      <Btn kind="line" label={s.body ? 'Change my weight goal' : 'Set up a weight goal'} onPress={() => { setD(s.body ? draftOf(s.body, Math.round(trendKg(s) * 10) / 10) : emptyDraft()); setPage(1); }} />
      {s.body && <Btn kind="text" label="Turn off food and weight" onPress={() => confirm('Turn off food and weight?', 'Your goal, weigh-ins and food log are deleted. Workouts and form checks stay.', 'Turn off', () => { update((o) => ({ ...o, body: null, weights: [], measures: [], meals: [], favorites: [], noFood: null, mealPlan: {}, bought: [], myFoods: [], closed: [] })); forgetCopies(); })} />}
    </View>);
  const plain = minor(d) || d.care === 'yes'; const body = plain ? null : finished(d, p);
  const save = () => { update((o) => ({ ...o, body: body!, weights: [...o.weights.filter((w) => w.date !== dayKey(new Date())), { date: dayKey(new Date()), kg: body!.startKg }] })); setD(null); };
  return (
    <View style={{ gap: 28 }}>
      {page === 1 ? <BodyFields d={d} set={setD} p={p} setP={(v) => update((o) => ({ ...o, profile: v }))} /> : <GoalFields d={d} set={setD} p={p} />}
      {page === 1 ? !plain && <Btn label="Next" disabled={!bodyReady(d)} onPress={() => setPage(2)} /> : <Btn label="Save my goal" disabled={!body} onPress={save} />}
      <Btn kind="text" label={page === 2 ? 'Back' : 'Cancel'} onPress={() => (page === 2 ? setPage(1) : setD(null))} />
    </View>
  );
}
export { confirm };
const fail = (title: string) => (e: unknown) => notify(title, e instanceof Error ? e.message : 'Please try again.');

type Part = 'backup' | 'plan' | 'exercises' | 'food' | 'reminders' | 'look' | 'help';
const PARTS: Record<Part, string> = { backup: 'Backup', plan: 'My plan', exercises: 'Exercises and equipment', food: 'Food and weight', reminders: 'Workout reminders', look: 'Appearance and coaching', help: 'Help and feedback' };
const LOOKS: Record<Part, [IconName, Tint]> = { backup: ['save', 'mint'], plan: ['calendar', 'sky'], exercises: ['today', 'peach'], food: ['food', 'butter'], reminders: ['bell', 'lilac'], look: ['brush', 'sky'], help: ['coach', 'mint'] };
/** A short menu, so each setting is one tap away instead of somewhere down a long page. */
export function Profile() {
  const s = useStore(); const p = s.profile!; const [part, setPart] = useState<Part | null>(null);
  const open = (to: Part | null) => { setPart(to); scrollToTop(); };
  if (part) return <View style={{ gap: 28 }}><Row style={{ justifyContent: 'flex-start' }}><IconBtn name="back" label="Back" onPress={() => open(null)} /><T s="title" style={{ flex: 1 }}>{PARTS[part]}</T></Row><PartView part={part} /></View>;
  const old = !s.lastBackup || Date.now() - Date.parse(s.lastBackup) > 7 * 86400000; const resting = Object.keys(s.paused).length;
  const about: Record<Part, string> = {
    backup: s.lastBackup ? `Last backup: ${shortDate(dayKey(s.lastBackup))}` : 'No backup yet.',
    plan: `${p.days} ${p.days === 1 ? 'workout' : 'workouts'} a week, ${p.minutes} minutes each.`,
    exercises: resting ? 'Some exercises are paused because they hurt.' : 'What you train, and what to leave out',
    food: s.body ? `Goal: ${weightText(s.body.goalKg, p.units)}` : 'Off. You only see workouts and form checks.',
    reminders: 'Get alerts from your calendar',
    look: 'Name, figure, dark mode, units and voice',
    help: 'Check this phone, or tell us what to fix',
  };
  return (
    <View style={{ gap: 12 }}>
      <Row style={{ justifyContent: 'flex-start', marginBottom: 8 }}><Face size={60} /><T s="title" style={{ flex: 1 }}>Profile</T><LangToggle /></Row>
      {(Object.keys(PARTS) as Part[]).map((k) => (
        <Pressable key={k} accessibilityRole="button" accessibilityLabel={tr(PARTS[k])} onPress={() => open(k)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 78, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 28, backgroundColor: k !== 'backup' ? C.card : old ? C.butter : C.mint, opacity: pressed ? 0.75 : 1 })}>
          <View style={{ width: 46, height: 46, borderRadius: 17, backgroundColor: k === 'backup' ? C.card : C[LOOKS[k][1]], alignItems: 'center', justifyContent: 'center' }}><Icon name={LOOKS[k][0]} color={C.ink} w={2} /></View>
          <View style={{ flex: 1, gap: 2 }}><T s="lead" b>{PARTS[k]}</T><T s="small" c={k === 'backup' ? C.ink : C.soft}>{about[k]}</T></View><Icon name="next" color={C.soft} />
        </Pressable>))}
      {Platform.OS !== 'web' && <Btn kind="text" label="iPhone settings" onPress={() => { void Linking.openSettings(); }} />}
    </View>
  );
}
function PartView({ part }: { part: Part }) {
  const s = useStore(); const e: Edit = { p: s.profile!, set: (profile) => update((o) => ({ ...o, profile })) }; const paused = Object.keys(s.paused);
  if (part === 'plan') return <><GoalPart {...e} /><TimePart {...e} /><EnjoysPart {...e} /></>;
  if (part === 'food') return <><WeightPlan />{s.body && <MoveFields move={s.body.move} steps={s.body.steps ?? null} set={(v) => update((o) => { if (!o.body) return o; const { steps, ...rest } = { ...o.body, ...v }; return { ...o, body: steps === null || steps === undefined ? rest : { ...rest, steps } }; })} />}{s.body && <FoodLimits value={s.noFood ?? []} onChange={(noFood) => update((o) => ({ ...o, noFood, mealPlan: keepSuited(o.mealPlan, noFood) }))} />}</>;
  if (part === 'reminders') return <Reminders />;
  if (part === 'help') return <Help />;
  if (part === 'exercises') return <>
    {paused.length > 0 && <Ask q="Paused because they hurt" help="Bring one back only when you feel ready.">{paused.map((id) => <Btn key={id} kind="line" label={`Bring back ${byId(id)?.name.toLowerCase()}`} onPress={() => update((o) => { const next = { ...o.paused }; delete next[id]; return { ...o, paused: next }; })} />)}</Ask>}
    <MainsPart {...e} /><LimitsPart {...e} />
    {Object.keys(s.swaps).length > 0 && <Ask q="Your swaps">{Object.entries(s.swaps).map(([a, b]) => <Btn key={a} kind="line" label={`Undo: ${byId(b)?.name} for ${byId(a)?.name.toLowerCase()}`} onPress={() => update((o) => { const next = { ...o.swaps }; delete next[a]; return { ...o, swaps: next }; })} />)}</Ask>}
  </>;
  if (part === 'look') return <>
    <NameField {...e} /><Appearance /><LookPicker /><UnitsPart {...e} /><TonePart {...e} />
    <Ask q="During workouts"><Card style={{ paddingVertical: 8 }}><Toggle label="Spoken cues" value={s.voice} onChange={(voice) => update((o) => ({ ...o, voice }))} /></Card></Ask>
    <OnlineCoach />
  </>;
  return <>
    <BackupHelp />
    <Ask q="Your data" help="Your videos, pictures and history are stored only on this phone.">
      <Btn kind="danger" label="Delete everything" onPress={() => confirm('Delete everything?', 'This removes your profile, workouts, form checks, food log, weight and pictures. It cannot be undone.', 'Delete', () => { try { removeAllStills(); } catch (e) { fail("The pictures weren't deleted")(e); return; } syncReminders(null).catch(fail("The reminders weren't cleared")); update((o) => ({ ...EMPTY, lang: o.lang })); forgetCopies(); })} />
    </Ask>
  </>;
}

const DAYS = { '0': 'Mon', '1': 'Tue', '2': 'Wed', '3': 'Thu', '4': 'Fri', '5': 'Sat', '6': 'Sun' } as const;
const time = (m: number) => new Date(2000, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString(getLang() === 'zh' ? 'zh-CN' : undefined, { hour: 'numeric', minute: '2-digit' });
function Reminders() {
  const s = useStore(); const r = s.reminders; const [denied, setDenied] = useState(false);
  const set = (reminders: typeof r) => {
    update((o) => ({ ...o, reminders }));
    syncReminders(reminders).then((x) => setDenied(x === 'denied')).catch(fail("The reminders weren't set"));
  };
  return (
    <View style={{ gap: 12 }}>
      {!canRemind ? null : <Pick multi options={DAYS} value={(r?.days ?? []).map((d) => String(d) as keyof typeof DAYS)} onChange={(v) => set(v.length ? { hour: r?.hour ?? 17, minute: r?.minute ?? 0, days: v.map(Number).sort() } : null)} />}
      {canRemind && r && <Step label="reminder time" by={15} min={0} max={1425} value={r.hour * 60 + r.minute} show={time} onChange={(m) => set({ ...r, hour: Math.floor(m / 60), minute: m % 60 })} />}
      {!canRemind && <CalendarReminders />}
      {denied && r && <T c={C.fix}>Notifications are off for Good Habits, so reminders can't appear. Turn them on in iPhone settings, then change a day here.</T>}
    </View>
  );
}
/** The web app can't send alerts itself, so the phone's calendar does it. */
function CalendarReminders() {
  const s = useStore(); const p = s.profile!; const r: Times = s.reminders ?? { days: spreadDays(p.days), hour: 17, minute: 30 }; const zh = getLang() === 'zh';
  const set = (reminders: Times) => update((o) => ({ ...o, reminders })); const none = !r.days.length; const apple = Platform.OS === 'web' ? new URL(applePage(r, p, getLang()), document.baseURI).href : '';
  // A Home Screen app can't hand a calendar file to the iPhone, but Safari can.
  const installed = Platform.OS === 'web' && (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const toApple = () => { update((o) => ({ ...o, reminders: r })); if (installed) window.location.href = `x-safari-${apple}`; else window.open(apple, '_blank', 'noopener'); };
  const toGoogle = () => { update((o) => ({ ...o, reminders: r })); window.open(googleLink(r, p, tr('Workout: Good Habits'), `${tr("Open Good Habits. Today's workout is ready.")}`, Intl.DateTimeFormat().resolvedOptions().timeZone), '_blank', 'noopener'); };
  const copyLink = () => { navigator.clipboard.writeText(apple).then(() => notify('Link copied', 'Open Safari and paste it in the address bar.'), fail("The link wasn't copied")); };
  return (
    <Card>
      <T>Pick your training days, then add them to your calendar. Your calendar sends the alerts.</T>
      <View style={{ backgroundColor: C.wash, borderRadius: 24, padding: 10 }}><Pick multi options={DAYS} value={r.days.map((d) => String(d) as keyof typeof DAYS)} onChange={(v) => set({ ...r, days: v.map(Number).sort() })} /></View>
      <Step label="reminder time" by={15} min={0} max={1425} value={r.hour * 60 + r.minute} show={time} onChange={(m) => set({ ...r, hour: Math.floor(m / 60), minute: m % 60 })} />
      {!android && <Btn label="Add to Apple Calendar" disabled={none} onPress={toApple} />}
      <Btn kind={android ? 'main' : 'line'} label="Add to Google Calendar" disabled={none} onPress={toGoogle} />
      {installed && <><T s="small" c={C.soft}>Apple Calendar opens in Safari. If Safari doesn't open, copy the link and paste it there.</T><Btn kind="text" label="Copy the link" disabled={none} onPress={copyLink} style={{ alignSelf: 'flex-start' }} /></>}
      <T s="small" c={C.soft}>{zh ? '谷歌日历会使用你账号里的默认提醒。在中国大陆打开它需要 VPN。' : 'Google Calendar uses the default alert set in your account.'}</T>
      <T s="small" c={C.soft}>If you change your days later, delete the old event in your calendar before adding the new one.</T>
    </Card>
  );
}
function OnlineCoach() {
  const s = useStore(); const set = (v: Partial<typeof s.online>) => update((o) => ({ ...o, online: { ...o.online, ...v } }));
  if (!COACH_URL) return null;
  return (
    <Ask q="Online coach" help="Gives fuller answers using AI. When it's on, your chat messages, goals, workout history and form results go to a server and to Anthropic, the company behind the AI. Your name, videos, pictures and notes don't. Leave it off to keep chat on this phone.">
      <TextInput accessibilityLabel={tr('Online coach code')} value={s.online.code} onChangeText={(code) => set(code.trim() ? { code } : { code, on: false })} placeholder={tr('Code you were given')} placeholderTextColor={C.soft} autoCapitalize="none" autoCorrect={false} style={{ backgroundColor: C.wash, borderRadius: 24, paddingHorizontal: 20, minHeight: 56, fontSize: 16, ...font(FONT.body), color: C.ink }} />
      <Toggle label="Use the online coach" value={s.online.on} onChange={(on) => set({ on: on && !!s.online.code.trim() })} />
    </Ask>
  );
}

function Appearance() {
  const s = useStore();
  return <Ask q="Light or dark"><Pick options={{ light: 'Light', dark: 'Dark', auto: 'Match my phone' }} value={[s.theme]} onChange={([theme]) => update((o) => ({ ...o, theme }))} /></Ask>;
}
function LookPicker() {
  const s = useStore();
  return (
    <Ask q="Your figure" help="It shows you every exercise.">
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 12 }}>{(Object.keys(FIGURE_NAMES) as FigureKind[]).map((k) => { const on = s.figure === k; return <Pressable key={k} accessibilityRole="radio" accessibilityLabel={tr(FIGURE_NAMES[k])} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => update((o) => ({ ...o, figure: k }))} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingLeft: 8, paddingRight: 20, borderRadius: 36, borderWidth: 3, borderColor: on ? C.primary : 'transparent', backgroundColor: C.card }}><Face size={52} figure={k} /><T b>{FIGURE_NAMES[k]}</T></Pressable>; })}</View>
      <View accessibilityRole="radiogroup" accessibilityLabel={tr('Skin tone')} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}><T b style={{ marginRight: 2 }}>Skin tone</T>{(Object.keys(SKIN_NAMES) as Skin[]).map((k) => <Pressable key={k} accessibilityRole="radio" accessibilityLabel={tr(`${SKIN_NAMES[k]} skin`)} accessibilityState={{ checked: s.skin === k }} aria-checked={s.skin === k} onPress={() => update((o) => ({ ...o, skin: k }))} style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 4, borderColor: s.skin === k ? C.primary : 'transparent', padding: 3 }}><View style={{ flex: 1, borderRadius: 20, backgroundColor: look(k).skin }} /></Pressable>)}</View>
    </Ask>
  );
}
