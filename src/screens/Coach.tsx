import { tr } from '../i18n';
import { useState, useSyncExternalStore } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { reply, safety } from '../coach/chat';
import { askOnline, buildAsk } from '../coach/online';
import { addSwap } from '../coach/planner';
import { Action, Msg } from '../coach/state';
import { getState, newId, update, useStore } from '../store';
import { COACH_URL } from '../config';
import { Btn, C, Face, FONT, IconBtn, Row, T, font } from '../ui/kit';

const IDEAS = ["What's my next workout?", 'How was my form?', 'Swap push-ups', 'How should I film a squat?'];
let waiting = false; const watchers = new Set<() => void>();
const setWaiting = (v: boolean) => { waiting = v; watchers.forEach((w) => w()); };
const useWaiting = () => useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, () => waiting, () => waiting);

async function sendOnline(t: string) {
  const s = getState(); const basic = reply(t, s); const id = newId();
  update((o) => ({ ...o, chat: [...o.chat, { id, from: 'you' as const, text: t, online: true }].slice(-200) }));
  setWaiting(true);
  const r = await askOnline(COACH_URL, buildAsk(t, basic.text, s));
  setWaiting(false);
  // If she cleared everything meanwhile, there is no question left to answer.
  if (!getState().chat.some((m) => m.id === id)) return;
  const answer: Msg = r.ok ? { id: newId(), from: 'coach', text: r.text, action: basic.action, online: true } : { id: newId(), from: 'coach', text: `${r.why} Here's my basic answer: ${basic.text}`, action: basic.action };
  update((o) => ({ ...o, chat: [...o.chat, answer].slice(-200) }));
}
export function send(text: string) {
  const t = text.trim();
  if (!t || waiting) return;
  const { online } = getState();
  if (COACH_URL && online.on && online.code && !safety(t)) { void sendOnline(t); return; }
  const r = reply(t, getState());
  update((s) => ({ ...s, chat: [...s.chat, { id: newId(), from: 'you' as const, text: t }, { id: newId(), from: 'coach' as const, ...r }].slice(-200) }));
}
/** `onBack` is there when Coach was opened from Today instead of from its own tab. */
export function Coach({ go, onBack }: { go: (t: Extract<Action, { kind: 'go' }>['to']) => void; onBack?: () => void }) {
  const s = useStore(); const busy = useWaiting(); const live = !!COACH_URL && s.online.on && !!s.online.code;
  const act = (m: Msg) => {
    const a = m.action!;
    if (a.kind === 'go') { go(a.to); return; }
    update((o) => ({ ...o, swaps: addSwap(o.swaps, a.from, a.to), chat: o.chat.map((x) => (x.id === m.id ? { ...x, action: { ...a, used: true } } : x)) }));
  };
  return (
    <View style={{ gap: 14 }}>
      <Row style={{ justifyContent: 'flex-start' }}>{onBack && <IconBtn name="back" label="Back" onPress={onBack} />}<T s="title">Coach</T></Row>
      {live ? <T s="small" c={C.soft}>Online coach is on. It uses AI and can be wrong. Messages about pain or emergencies are answered on this phone and not sent.</T>
        : !s.chat.length && <T c={C.soft}>Ask about your workouts, form or exercises. I'm a simple coach that runs on this phone, so I work offline, and I'll say when I don't know.</T>}
      {s.chat.map((m) => (m.from === 'you'
        ? <View key={m.id} style={{ alignSelf: 'flex-end', maxWidth: '84%', backgroundColor: C.primary, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 26, borderBottomRightRadius: 8 }}><T raw c={C.onPrimary}>{m.text}</T></View>
        : <View key={m.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end', maxWidth: '94%' }}><Face />
            <View style={{ flexShrink: 1, backgroundColor: C.card, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 26, borderBottomLeftRadius: 8, gap: 12 }}><T>{m.text}</T>
              {m.action && <Btn kind="line" style={{ alignSelf: 'flex-start', minHeight: 46, paddingVertical: 8 }} disabled={m.action.kind === 'swap' && m.action.used} label={m.action.kind === 'swap' && m.action.used ? 'Swapped' : m.action.label} onPress={() => act(m)} />}</View></View>
      ))}
      {busy && <T c={C.soft} accessibilityLiveRegion="polite">Thinking…</T>}
      {!s.chat.length && <View style={{ alignItems: 'flex-start', gap: 10, marginTop: 6 }}>{IDEAS.map((q) => <Pressable key={q} accessibilityRole="button" onPress={() => send(tr(q))} style={{ minHeight: 48, justifyContent: 'center', backgroundColor: C.card, borderRadius: 24, paddingHorizontal: 20 }}><T b>{q}</T></Pressable>)}</View>}
    </View>
  );
}
export function Composer() {
  const [text, setText] = useState(''); const busy = useWaiting();
  const go = () => { if (busy) return; send(text); setText(''); };
  return (
    <View style={{ flexDirection: 'row', gap: 8, padding: 10, backgroundColor: C.bg }}>
      <TextInput accessibilityLabel={tr('Message to coach')} value={text} onChangeText={setText} onSubmitEditing={go} returnKeyType="send" submitBehavior="submit" maxLength={500} placeholder={tr('Ask your coach')} placeholderTextColor={C.soft} style={{ flex: 1, minWidth: 0, backgroundColor: C.card, borderRadius: 28, paddingHorizontal: 20, minHeight: 56, fontSize: 17, ...font(FONT.body), color: C.ink }} />
      <Btn label="Send" onPress={go} disabled={busy || !text.trim()} />
    </View>
  );
}
