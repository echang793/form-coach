import { useState } from 'react';
import { Platform, View } from 'react-native';
import { android, installed } from '../device';
import { Btn, C, Card, Scene, T } from './kit';

/** True in a phone's browser, before the app has been added to the Home Screen. */
export function needsInstall(): boolean {
  if (Platform.OS !== 'web' || !document.querySelector('meta[name="form-coach-pose"]')) return false;
  return (android || /iPhone|iPod/.test(navigator.userAgent)) && !installed();
}
/**
 * Asked before setup, because the Home Screen app keeps its own data: anything entered in Safari
 * first would not move over, and Safari clears data from sites that haven't been opened for a while.
 * On Android the data is shared, so skipping needs no warning.
 */
export function Install({ onSkip }: { onSkip: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <View style={{ gap: 16 }}>
      <Scene form="squat" tint="peach" height={280} />
      <T s="title">Add Good Habits to your Home Screen</T>
      <T s="lead" c={C.soft}>It then opens like any other app and keeps your workouts saved.</T>
      <Card>{(android ? ['Open the browser menu. In Chrome, tap the three dots at the top right.', 'Choose Add to Home screen, then Install.', 'Open Good Habits from your Home Screen and set it up there.'] : ['Tap the Share button in Safari. You may need to tap the three dots first.', 'Choose Add to Home Screen, then Add.', 'Open Good Habits from your Home Screen and set it up there.']).map((x, i) => <View key={x} style={{ flexDirection: 'row', gap: 12 }}><View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.sky, alignItems: 'center', justifyContent: 'center' }}><T b>{i + 1}</T></View><T style={{ flex: 1, paddingTop: 4 }}>{x}</T></View>)}</Card>
      {sure && <Card tint="butter"><T b>Safari may delete your workouts if you don't open the page for a week.</T><T>If you add it to your Home Screen later, you start again there unless you move a backup over.</T></Card>}
      <Btn kind={sure ? 'line' : 'text'} label={android ? 'Use it in the browser' : sure ? 'Use it in Safari anyway' : 'Just look around in Safari'} onPress={() => (sure || android ? onSkip() : setSure(true))} />
    </View>
  );
}
