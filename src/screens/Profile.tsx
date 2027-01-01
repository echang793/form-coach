import { getLang, tr } from '../i18n';
import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, TextInput, View } from 'react-native';
import { FORM_LIST } from '../engine/forms';
import { FormId } from '../engine/types';
import { byId, Equip } from '../coach/library';
import { ACTIVITIES, AVOIDS, EMPTY, EQUIPS, GOALS, parseState, Profile as P } from '../coach/state';
import { COACH_URL } from '../config';
import { canRemind, syncReminders } from '../reminders';
import { exportBackup, pickBackup, removeAllStills } from '../files';
import { getState, update, useStore } from '../store';
import { Btn, C, Card, Face, FONT, Pick, Row, Scene, Step, T, Toggle, font } from '../ui/kit';
import { notify } from '../notify';
import { look, Skin, SKIN_NAMES } from '../ui/theme';
import { ReactNode } from 'react';

const FORM_NAMES = Object.fromEntries(FORM_LIST.map((f) => [f.id, f.name])) as Record<FormId, string>;
/** Choosing an exercise also ticks the equipment it needs. */
const NEEDS: Partial<Record<FormId, Equip[]>> = { pullup: ['bar'], kneeRaise: ['station'], curl: ['dumbbells'], complex: ['dumbbells'], rdl: ['dumbbells'] };
const START: P = { name: '', goal: 'fitness', level: 1, days: 3, minutes: 30, equip: [], avoid: [], enjoys: [], mains: [], tone: 'gentle', units: 'lb' };
const Ask = ({ q, help, children }: { q: string; help?: string; children: ReactNode }) => <View style={{ gap: 12 }}><T s="lead" b>{q}</T>{help && <T s="small" c={C.soft} style={{ marginTop: -6 }}>{help}</T>}{children}</View>;

function Fields({ p, set }: { p: P; set: (p: P) => void }) {
  return (
    <View style={{ gap: 28 }}>
      <Ask q="What should I call you?"><TextInput accessibilityLabel={tr('Your name')} value={p.name} onChangeText={(name) => set({ ...p, name })} placeholder={tr('First name')} placeholderTextColor={C.soft} autoComplete="given-name" style={{ backgroundColor: C.card, borderRadius: 24, paddingHorizontal: 20, minHeight: 56, fontSize: 18, ...font(FONT.body), color: C.ink }} /></Ask>
      <Ask q="What are you working toward?"><Pick options={GOALS} value={[p.goal]} onChange={([goal]) => set({ ...p, goal })} /></Ask>
      <Ask q="Which exercises do you do most?" help="These lead your workouts, and I'll add leg work if they leave it out."><Pick multi options={FORM_NAMES} value={p.mains} onChange={(mains) => set({ ...p, mains, equip: [...new Set([...p.equip, ...mains.filter((m) => !p.mains.includes(m)).flatMap((m) => NEEDS[m] ?? [])])] })} /></Ask>
      <Ask q="How much training have you done?"><Pick options={{ '1': 'New to this', '2': 'Some experience', '3': 'Train regularly' }} value={[String(p.level) as '1' | '2' | '3']} onChange={([v]) => set({ ...p, level: Number(v) as 1 })} /></Ask>
      <Ask q="How often do you want to train?"><Step label="days" value={p.days} min={1} max={6} onChange={(days) => set({ ...p, days })} unit={p.days === 1 ? 'day' : 'days'} /></Ask>
      <Ask q="How long is a workout?"><Pick options={{ '20': '20 min', '30': '30 min', '45': '45 min', '60': '60 min' }} value={[String(p.minutes) as '20' | '30' | '45' | '60']} onChange={([m]) => set({ ...p, minutes: Number(m) })} /></Ask>
      <Ask q="What can you use?" help="Leave blank for bodyweight only."><Pick multi options={EQUIPS} value={p.equip} onChange={(equip) => set({ ...p, equip })} /></Ask>
      <Ask q="Should I leave anything out?" help="Workouts will skip these movements."><Pick multi options={AVOIDS} value={p.avoid} onChange={(avoid) => set({ ...p, avoid })} /></Ask>
      <Ask q="What else do you enjoy?" help="These take the place of some workouts."><Pick multi options={ACTIVITIES} value={p.enjoys} onChange={(enjoys) => set({ ...p, enjoys })} /></Ask>
      <Ask q="How should I coach you?"><Pick options={{ gentle: 'Gently', direct: 'Straight to the point', detailed: 'Explain why' }} value={[p.tone]} onChange={([tone]) => set({ ...p, tone })} /></Ask>
      <Ask q="Weights in"><Pick options={{ lb: 'Pounds', kg: 'Kilograms' }} value={[p.units]} onChange={([units]) => set({ ...p, units })} /></Ask>
    </View>
  );
}
export function Onboarding() {
  const [p, set] = useState(START);
  return (
    <View style={{ gap: 28 }}>
      <View style={{ gap: 12 }}><Scene form="squat" tint="peach" height={330} /><T s="title" style={{ fontSize: 40, lineHeight: 44 }}>A coach that sees your form</T><T s="lead" c={C.soft}>Film one set and get one or two clear things to fix. First, a few questions, so your workouts fit you.</T></View>
      <LookPicker />
      <Fields p={p} set={set} />
      <Card tint="butter"><T b>Before you start</T><T s="small">Form Coach gives general fitness guidance, not medical care. It can miss problems or get things wrong. Stop if something hurts. If you have a health condition or injury, or you're pregnant, check with your doctor first.</T></Card>
      <Btn big label="Create my plan" onPress={() => update((s) => ({ ...s, profile: { ...p, name: p.name.trim() } }))} />
    </View>
  );
}
export const confirm = (title: string, body: string, yes: string, go: () => void) =>
  Platform.OS === 'web' ? window.confirm(`${tr(title)}\n\n${tr(body)}`) && go() : Alert.alert(tr(title), tr(body), [{ text: tr('Cancel'), style: 'cancel' }, { text: tr(yes), style: 'destructive', onPress: go }]);
const fail = (title: string) => (e: unknown) => notify(title, e instanceof Error ? e.message : 'Please try again.');

export function Profile() {
  const s = useStore();
  const paused = Object.keys(s.paused);
  return (
    <View style={{ gap: 28 }}>
      <Row style={{ justifyContent: 'flex-start' }}><Face size={64} /><T s="title">Profile</T></Row>
      <Card><Appearance /><LookPicker /></Card>
      <Fields p={s.profile!} set={(profile) => update((o) => ({ ...o, profile }))} />
      {paused.length > 0 && <Ask q="Paused because they hurt" help="Bring one back only when you feel ready.">{paused.map((id) => <Btn key={id} kind="line" label={`Bring back ${byId(id)?.name.toLowerCase()}`} onPress={() => update((o) => { const next = { ...o.paused }; delete next[id]; return { ...o, paused: next }; })} />)}</Ask>}
      {Object.keys(s.swaps).length > 0 && <Ask q="Your swaps">{Object.entries(s.swaps).map(([a, b]) => <Btn key={a} kind="line" label={`Undo: ${byId(b)?.name} for ${byId(a)?.name.toLowerCase()}`} onPress={() => update((o) => { const next = { ...o.swaps }; delete next[a]; return { ...o, swaps: next }; })} />)}</Ask>}
      <Ask q="During workouts"><Card style={{ paddingVertical: 8 }}><Toggle label="Spoken cues" value={s.voice} onChange={(voice) => update((o) => ({ ...o, voice }))} /></Card></Ask>
      <Reminders />
      <OnlineCoach />
      <Ask q="Your data" help="Your videos, pictures and history are stored only on this phone. Deleting the app deletes it, so save a backup now and then. Backups don't include pictures.">
        <Btn kind="line" label="Save a backup" onPress={() => { exportBackup(JSON.stringify({ ...getState(), online: EMPTY.online })).catch(fail("The backup wasn't saved")); }} />
        <Btn kind="line" label="Restore a backup" onPress={() => { pickBackup().then((t) => { if (!t) return; const next = parseState(t); confirm('Replace your current data?', 'Everything in the app now will be replaced by this backup.', 'Replace', () => { update(() => next); syncReminders(next.reminders).catch(fail("The reminders weren't set")); }); }).catch(fail("The backup wasn't restored")); }} />
        <Btn kind="danger" label="Delete everything" onPress={() => confirm('Delete everything?', 'This removes your profile, workouts, form checks and pictures. It cannot be undone.', 'Delete', () => { try { removeAllStills(); } catch (e) { fail("The pictures weren't deleted")(e); return; } syncReminders(null).catch(fail("The reminders weren't cleared")); update((o) => ({ ...EMPTY, lang: o.lang })); })} />
      </Ask>
      {Platform.OS !== 'web' && <Btn kind="text" label="iPhone settings" onPress={() => { void Linking.openSettings(); }} />}
    </View>
  );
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
    <Ask q="Workout reminders" help={canRemind ? undefined : "Reminders don't work in the web app. Set a repeating alarm in the Clock app instead."}>
      {!canRemind ? null : <Pick multi options={DAYS} value={(r?.days ?? []).map((d) => String(d) as keyof typeof DAYS)} onChange={(v) => set(v.length ? { hour: r?.hour ?? 17, minute: r?.minute ?? 0, days: v.map(Number).sort() } : null)} />}
      {canRemind && r && <Step label="reminder time" by={15} min={0} max={1425} value={r.hour * 60 + r.minute} show={time} onChange={(m) => set({ ...r, hour: Math.floor(m / 60), minute: m % 60 })} />}
      {denied && r && <T c={C.fix}>Notifications are off for Form Coach, so reminders can't appear. Turn them on in iPhone settings, then change a day here.</T>}
    </Ask>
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
  return <Ask q="Light or dark"><Pick options={{ light: 'Light', dark: 'Dark', auto: 'Match iPhone' }} value={[s.theme]} onChange={([theme]) => update((o) => ({ ...o, theme }))} /></Ask>;
}
function LookPicker() {
  const s = useStore();
  return (
    <Ask q="Your figure">
      <View style={{ flexDirection: 'row', gap: 10 }}>{(Object.keys(SKIN_NAMES) as Skin[]).map((k) => <Pressable key={k} accessibilityRole="radio" accessibilityLabel={tr(`${SKIN_NAMES[k]} skin`)} accessibilityState={{ checked: s.skin === k }} aria-checked={s.skin === k} onPress={() => update((o) => ({ ...o, skin: k }))} style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 4, borderColor: s.skin === k ? C.primary : 'transparent', padding: 3 }}><View style={{ flex: 1, borderRadius: 20, backgroundColor: look(k).skin }} /></Pressable>)}</View>
    </Ask>
  );
}
