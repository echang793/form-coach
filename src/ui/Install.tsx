import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Btn, C, Card, Scene, T } from './kit';

/** True in Safari on an iPhone, before the app has been added to the Home Screen. */
export function needsInstall(): boolean {
  if (Platform.OS !== 'web' || !document.querySelector('meta[name="form-coach-pose"]')) return false;
  return /iPhone|iPod/.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone;
}
/**
 * Asked before setup, because the Home Screen app keeps its own data: anything entered in Safari
 * first would not move over, and Safari clears data from sites that haven't been opened for a while.
 */
export function Install({ onSkip }: { onSkip: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <View style={{ gap: 16 }}>
      <Scene form="squat" tint="peach" height={280} />
      <T s="title">Add Good Habits to your Home Screen</T>
      <T s="lead" c={C.soft}>It then opens like any other app and keeps your workouts saved.</T>
      <Card>{['Tap the Share button in Safari. You may need to tap the three dots first.', 'Choose Add to Home Screen, then Add.', 'Open Good Habits from your Home Screen and set it up there.'].map((x, i) => <View key={x} style={{ flexDirection: 'row', gap: 12 }}><View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.sky, alignItems: 'center', justifyContent: 'center' }}><T b>{i + 1}</T></View><T style={{ flex: 1, paddingTop: 4 }}>{x}</T></View>)}</Card>
      {sure && <Card tint="butter"><T b>Safari may delete your workouts if you don't open the page for a week.</T><T>If you add it to your Home Screen later, you start again there unless you move a backup over.</T></Card>}
      <Btn kind={sure ? 'line' : 'text'} label={sure ? 'Use it in Safari anyway' : 'Just look around in Safari'} onPress={() => (sure ? onSkip() : setSure(true))} />
    </View>
  );
}
