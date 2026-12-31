import { amountText } from '../coach/library';
import { useState } from 'react';
import { View } from 'react-native';
import { pullupSet, START, STEP_INFO, STEPS } from '../coach/pullups';
import { update, useStore } from '../store';
import { Btn, C, Icon, Scene, T } from '../ui/kit';
import { confirm } from './Profile';

export function PullupPlan() {
  const s = useStore(); const [asking, setAsking] = useState(false); const plan = s.pullup;
  if (!s.profile!.equip.includes('bar') && !plan) return null;
  const box = { backgroundColor: C.sky, borderRadius: 36, padding: 20, gap: 14, overflow: 'hidden' } as const;
  const top = <View style={{ marginHorizontal: -20, marginTop: -20 }}><Scene form="pullup" tint="sky" height={230} radius={0} /></View>;
  if (!plan) return (
    <View style={box}>{top}
      <T s="head">Get better at pull-ups</T>
      {asking ? <><T>How many full pull-ups can you do in a row now, from straight arms to chin over the bar?</T>
        {START.map((o) => <Btn key={o.step} kind="main" label={o.label} onPress={() => { update((x) => ({ ...x, pullup: { step: o.step, since: new Date().toISOString() } })); setAsking(false); }} />)}</>
        : <><T>A four-step plan that adds pull-up work to each full body workout and moves you up when you're ready.</T><Btn kind="main" label="Start the pull-up plan" onPress={() => setAsking(true)} /></>}
    </View>
  );
  const at = STEPS.indexOf(plan.step); const next = pullupSet(s);
  return (
    <View style={box}>{top}
      <T s="head">Pull-up plan</T>
      <View style={{ gap: 0 }}>
        {STEPS.map((step, i) => (
          <View key={step} style={{ flexDirection: 'row', gap: 14 }}>
            <View style={{ alignItems: 'center' }}>
              <View style={{ width: 34, height: 34, borderRadius: 17, borderWidth: i === at ? 5 : 0, borderColor: C.coral, backgroundColor: i < at ? C.primary : C.card, alignItems: 'center', justifyContent: 'center' }}>{i < at && <Icon name="tick" color={C.onPrimary} size={18} w={3} />}</View>
              {i < STEPS.length - 1 && <View style={{ width: 3, flex: 1, minHeight: 14, backgroundColor: i < at ? C.primary : C.sky2 }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: 16, paddingTop: 5 }}>
              <T b c={i <= at ? C.ink : C.soft}>{STEP_INFO[step].name}{i < at ? ', done' : i === at ? ', you are here' : ''}</T>
              {i === at && <><T>{STEP_INFO[step].what}</T><T c={C.soft}>Goal: {STEP_INFO[step].goal}{step === 'full' ? '. Set it below.' : ', in two workouts.'}</T></>}
            </View>
          </View>
        ))}
      </View>
      <T b>{next ? `Next: ${next.sets} sets of ${amountText(next.ex, next.reps)}, ${next.ex.name.toLowerCase()}` : "On hold. Pull-ups are paused, or don't fit your equipment and movements to avoid."}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22 }}>
        {at > 0 && <Btn kind="text" label="Go back a step" onPress={() => update((o) => ({ ...o, pullup: { step: STEPS[at - 1], since: new Date().toISOString() } }))} />}
        {at < 3 && <Btn kind="text" label="Skip ahead" onPress={() => update((o) => ({ ...o, pullup: { step: STEPS[at + 1], since: new Date().toISOString() } }))} />}
        <Btn kind="text" label="Stop the plan" onPress={() => confirm('Stop the pull-up plan?', 'Your logged workouts stay.', 'Stop', () => update((o) => ({ ...o, pullup: null })))} />
      </View>
    </View>
  );
}
