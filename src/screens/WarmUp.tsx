import { useEffect, useRef } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { byId } from '../coach/library';
import { State, Workout } from '../coach/state';
import { WARM, WARM_LEAD } from '../coach/warmup';
import { Btn, font, IconBtn, C, Ring, Row, Scene, sceneHeight, scrollToTop, T, useNow, useStill } from '../ui/kit';
import { update } from '../store';
import { hush, say } from '../voice';

const setWarm = (warm: Workout['warm']) => update((s: State) => (s.draft ? { ...s, draft: { ...s.draft, warm } } : s));
/** A few easy moves before the first set. Once started it runs by itself, so the phone can stay on the floor. */
export function WarmUp({ d, onLeave }: { d: Workout; onLeave: () => void }) {
  const { ids, at, from } = d.warm!; const ex = byId(ids[at])!; const still = useStill(); const { width } = useWindowDimensions(); const on = from !== null;
  const now = useNow(still ? 500 : 200, on); const t = on ? Math.max(-WARM_LEAD, (now - from) / 1000 - WARM_LEAD) : -WARM_LEAD; const before = useRef(-WARM_LEAD);
  const next = () => { if (at + 1 < ids.length) setWarm({ ids, at: at + 1, from: on ? Date.now() : null }); else { say('Warm-up done'); setWarm(undefined); } };
  useEffect(() => { scrollToTop(); before.current = -WARM_LEAD; if (on) say(ex.name); }, [at, on]); // eslint-disable-line
  useEffect(() => {
    const was = before.current; before.current = t; if (!on) return;
    if (t >= WARM) { next(); return; }
    if (was < 0 && t >= 0) say('Go'); else if (ex.sides && was < WARM / 2 && t >= WARM / 2) say('Switch sides');
  }, [t, on]); // eslint-disable-line
  const left = Math.ceil(WARM - Math.max(0, t));
  return (
    <View style={{ gap: 14 }}>
      <Row><IconBtn name="close" label="Leave workout" bg={C.mint2} onPress={onLeave} /><T b>Move {at + 1} of {ids.length}</T></Row>
      <View style={{ gap: 6 }}><T s="title" style={{ fontSize: 36, lineHeight: 40 }}>{on ? ex.name : 'Warm up first'}</T><T>{on ? ex.how : `${ids.length} easy moves, ${WARM} seconds each. They get you ready for today's workout.`}</T></View>
      {on ? <Ring size={Math.min(230, width - 60)} part={t < 0 ? 0 : t / WARM}>
        <T accessibilityLiveRegion="none" style={{ fontSize: 72, lineHeight: 80, letterSpacing: -3, ...font('Roboto_900Black'), fontVariant: ['tabular-nums'] }}>{t < 0 ? Math.ceil(-t) : left}</T>
        <T b>{t < 0 ? 'Get into position' : ex.sides ? (t < WARM / 2 ? 'First side' : 'Second side') : 'Easy pace'}</T>
      </Ring> : <View style={{ gap: 8 }}>{ids.map((id, i) => <T key={id} s="lead">{i + 1}. {byId(id)!.name}</T>)}</View>}
      <Scene form={ex.id} tint="mint" height={sceneHeight(ex.id, 260, 180)} bare />
      {on ? <Btn kind="line" label={at + 1 < ids.length ? 'Next move' : 'Finish warm-up'} onPress={() => { hush(); next(); }} /> : <Btn big label="Start warm-up" onPress={() => setWarm({ ids, at, from: Date.now() })} />}
      <Btn kind="text" label="Skip the warm-up" onPress={() => { hush(); setWarm(undefined); }} />
    </View>
  );
}
