import { tr } from '../i18n';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { byId } from '../coach/library';
import { lessonFor } from '../coach/teach';
import { FORMS } from '../engine/forms';
import { FormId } from '../engine/types';
import { useStore } from '../store';
import { hush, say } from '../voice';
import { LangToggle, Btn, C, Card, FONT, Icon, IconBtn, Row, Scene, sceneHeight, T, useStill, Versus, font } from '../ui/kit';
import { formOf, kindOf, lessonBeats, moveAt, repSeconds, wrongFor } from '../ui/moves';

type Mode = 'guide' | 'loop' | 'still';
/** Seconds a step stays up: long enough to read or hear it, and to watch it once in slow motion. */
const dwell = (text: string, slow: number) => Math.max(slow, text.split(' ').length / 2.3 + 0.8);

/** Teaches one exercise the way a trainer would: step by step first, then the whole movement. */
export function Lesson({ id, onClose, onCheck }: { id: string; onClose: () => void; onCheck?: (f: FormId) => void }) {
  const s = useStore(); const still = useStill(); const { width } = useWindowDimensions(); const ex = byId(id); const form = ex ? ex.form : (id as FormId);
  const lesson = lessonFor(id); const beats = useMemo(() => lessonBeats(id, lesson.steps.length), [id, lesson]); const wrong = wrongFor(id);
  const [mode, setMode] = useState<Mode>('guide'); const [step, setStep] = useState(0); const [slow, setSlow] = useState(false); const [t, setT] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null); const kind = kindOf(id); const len = repSeconds(id); const running = kind === 'hold' || kind === 'beat';
  useEffect(() => hush, []);
  // Walk through the steps: show each one slowly, wait until it has been read, then go on.
  useEffect(() => {
    if (mode !== 'guide') return;
    if (s.voice) say(lesson.steps[step]);
    const b = beats[step]; const slowly = running ? 4 : Math.max(1.2, (b.to - b.from) * 1.7); const all = dwell(lesson.steps[step], slowly); const from = Date.now();
    if (still) setT(running ? 0 : b.to - 0.01);
    const id2 = setInterval(() => {
      const x = (Date.now() - from) / 1000;
      if (!still) setT(running ? x % len : b.from + Math.min(0.999, x / slowly) * (b.to - b.from));
      if (x >= all) { if (step + 1 < lesson.steps.length) setStep(step + 1); else { setMode(still ? 'still' : 'loop'); setStep(0); } }
    }, 50);
    return () => clearInterval(id2);
  }, [mode, step, still, s.voice, lesson, beats, running, len]);
  // Then the full movement at real speed, or half speed.
  useEffect(() => {
    if (mode !== 'loop' || still) return;
    let was = Date.now(); const id2 = setInterval(() => { const now = Date.now(); const d = ((now - was) / 1000) * (slow ? 0.5 : 1); was = now; setT((v) => (v + d) % (len * 60)); }, 50);
    return () => clearInterval(id2);
  }, [mode, slow, still, len]);
  const part = moveAt(id, t).part; const now = mode !== 'loop' ? step : running ? -1 : kind === 'round' ? part : [1, 2, 3, 0][part];
  const breath = now >= 0 ? beats[now]?.breath : undefined;
  const pick = (i: number) => { setMode('still'); setStep(i); hush(); if (s.voice) say(lesson.steps[i]); const b = beats[i]; setT(running ? 0 : i === 0 && kind !== 'round' ? b.to - 0.01 : b.from + (b.to - b.from) * 0.8); };
  const w = Math.min(width, 520) - 40;
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider><SafeAreaView style={{ flex: 1, backgroundColor: C.sky }} edges={['top']}>
        <ScrollView ref={scroll} contentContainerStyle={{ padding: 20, paddingBottom: 44, gap: 16, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
          <Row><T s="title" style={{ flex: 1 }}>{ex?.name ?? FORMS[id as FormId].name}</T><IconBtn name="close" label="Close lesson" onPress={onClose} /></Row>
          <LangToggle ground={C.card} /><View><Scene form={id} tint="sky" height={sceneHeight(id, 340, 230)} bare plant={false} time={t} /></View>
          <Card style={{ gap: 14 }}>
            <View accessibilityLiveRegion="polite" style={{ minHeight: 104, gap: 6 }}>
              {now >= 0 ? <><T s="small" b c={C.primary}>Step {now + 1} of {lesson.steps.length}{breath ? `, breathe ${breath}` : ''}</T><T s="lead" b>{lesson.steps[now]}</T></> : <T s="lead" b>{kind === 'hold' ? 'This is the position to hold.' : 'This is the full movement. Keep a steady pace.'}</T>}
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {mode === 'still' ? <Btn label="Play" onPress={() => { hush(); setMode(still ? 'guide' : 'loop'); if (still) setStep(0); }} style={{ flex: 1, paddingHorizontal: 8 }} /> : <Btn label="Pause" onPress={() => { hush(); setStep(Math.max(0, now)); setMode('still'); }} style={{ flex: 1, paddingHorizontal: 8 }} />}
              {mode === 'guide' ? <Btn kind="line" label="Skip to full speed" onPress={() => { hush(); setMode('loop'); }} style={{ flex: 1.3, paddingHorizontal: 8 }} /> : <Btn kind="line" label={slow ? 'Normal speed' : 'Slow motion'} onPress={() => { setSlow(!slow); if (!still) setMode('loop'); }} style={{ flex: 1.3, paddingHorizontal: 8 }} />}
            </View>
          </Card>
          <Card><Row><T s="head">Step by step</T><Btn kind="text" label="Start again" onPress={() => { hush(); setStep(0); setMode('guide'); scroll.current?.scrollTo({ y: 0, animated: true }); }} /></Row>
            {lesson.steps.map((x, i) => (
              <Pressable key={i} accessibilityRole="button" accessibilityLabel={tr(`Show step ${i + 1}: ${x}`)} onPress={() => { pick(i); scroll.current?.scrollTo({ y: 0, animated: true }); }} style={{ flexDirection: 'row', gap: 12, paddingVertical: 8, minHeight: 48 }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: i === now ? C.primary : C.wash }}><T b c={i === now ? C.onPrimary : C.ink}>{i + 1}</T></View>
                <T style={{ flex: 1, paddingTop: 4, ...font(i === now ? FONT.bold : FONT.body) }}>{x}</T>
              </Pressable>
            ))}
          </Card>
          <Card tint="mint"><T b>Where you should feel it</T><T>{lesson.feel}</T></Card>
          <Card><T s="head">Common mistakes</T>
            {lesson.mistakes.map((m, i) => { const pic = wrong.find((x) => x.at === i); return (
              <View key={m.wrong} style={{ gap: 8, paddingTop: i ? 10 : 0 }}>
                {pic && <Versus id={id} wrong={pic.draw} right={pic.right} width={w - 36} />}
                <Row style={{ justifyContent: 'flex-start', alignItems: 'flex-start' }}><View style={{ paddingTop: 2 }}><Icon name="close" color={C.fix} size={20} w={3} /></View><T b style={{ flex: 1 }}>{m.wrong}</T></Row>
                <Row style={{ justifyContent: 'flex-start', alignItems: 'flex-start' }}><View style={{ paddingTop: 2 }}><Icon name="tick" color={C.good} size={20} w={3} /></View><T style={{ flex: 1 }}>{m.fix}</T></Row>
              </View>); })}
          </Card>
          <T s="small">Stop if anything hurts. If you are new to this, ask a trainer to watch your first few sets.</T>
          {form && onCheck && <Btn label="Check my form on video" onPress={() => { onClose(); onCheck(formOf(id)); }} />}
          <Btn kind={form && onCheck ? 'text' : 'main'} label="Done" onPress={onClose} />
        </ScrollView>
      </SafeAreaView></SafeAreaProvider>
    </Modal>
  );
}
