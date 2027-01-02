import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { backupDue, backupText, Pictures, readBackup } from '../coach/backup';
import { backsUpPictures, exportBackup, pickBackup, readPictures, writePictures } from '../files';
import { android } from '../device';
import { syncReminders } from '../reminders';
import { confirm, notify } from '../notify';
import { getState, update, useStore } from '../store';
import { Btn, C, Card, scrollToTop, T } from './kit';
import { shortDate } from './inputs';
import { dayKey } from '../coach/body';

/** Pictures are read ahead of time, because the share sheet has to open right after the tap. */
export function SaveBackup({ kind = 'line' }: { kind?: 'line' | 'main' }) {
  const s = useStore(); const [pictures, setPictures] = useState<Pictures | null>(null);
  useEffect(() => { let on = true; setPictures(null); readPictures().then((p) => { if (on) setPictures(p); }, (e) => { console.warn('Pictures could not be read', e); if (on) { setPictures({}); notify("Pictures couldn't be added to the backup", 'Everything else can still be saved.'); } }); return () => { on = false; }; }, [s.analyses.length]);
  const save = () => { exportBackup(backupText(getState(), pictures ?? {})).then((ok) => { if (ok) update((o) => ({ ...o, lastBackup: new Date().toISOString(), backupLater: null })); }).catch((e) => notify("The backup wasn't saved", e instanceof Error ? e.message : 'Please try again.')); };
  return <Btn kind={kind} label={pictures ? 'Save a backup' : 'Getting your backup ready'} disabled={!pictures} onPress={save} />;
}
/** The words match what the phone shows, in the order it shows them. Chrome on Android can't share this kind of file, so it goes to Downloads first. */
export const SAVE_STEPS = android ? ['Tap Save a backup in this app. The file goes to your Downloads folder.', 'Open your Files app, go to Downloads and hold down the newest good-habits-backup file.', 'Share it to Google Drive, or to another place that is not on this phone.'] : ['Tap Save a backup in this app.', 'In the menu that opens, scroll down and choose Save to Files.', 'Choose iCloud Drive, then tap Save.'];
const RESTORE_STEPS = android ? ['On the new phone, open Good Habits in Chrome and add it to the Home Screen.', 'Open it from the Home Screen and tap Restore a backup.', 'Find your newest good-habits-backup file in Google Drive or Downloads.'] : ['On the new phone, open Good Habits in Safari and add it to the Home Screen.', 'Open it from the Home Screen and tap Restore a backup.', 'Choose iCloud Drive, then your newest good-habits-backup file.'];
export const Steps = ({ list }: { list: string[] }) => (
  <View style={{ gap: 10 }}>{list.map((x, i) => <View key={x} style={{ flexDirection: 'row', gap: 12 }}><View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}><T b c={C.onPrimary}>{i + 1}</T></View><T style={{ flex: 1, paddingTop: 2 }}>{x}</T></View>)}</View>
);
export function RestoreBackup() {
  const no = (title: string) => (e: unknown) => notify(title, e instanceof Error ? e.message : 'Please try again.');
  const restore = (t: string) => {
    const { state, pictures } = readBackup(t);
    const go = () => { (Object.keys(pictures).length ? writePictures(pictures) : Promise.resolve()).then(() => { update(() => ({ ...state, lastBackup: new Date().toISOString(), backupLater: null })); scrollToTop(); syncReminders(state.reminders).catch(no("The reminders weren't set")); }).catch(no("The backup wasn't restored")); };
    // During setup there is nothing to lose yet, so there is nothing to ask.
    if (getState().profile) confirm('Replace your current data?', 'Everything in the app now will be replaced by this backup.', 'Replace', go); else go();
  };
  return <Btn kind="line" label="Restore a backup" onPress={() => { pickBackup().then((t) => { if (t) restore(t); }).catch(no("The backup wasn't restored")); }} />;
}
/** Its row is always first in Profile. */
export function BackupHelp() {
  const s = useStore(); const [moving, setMoving] = useState(false); const old = !s.lastBackup || Date.now() - Date.parse(s.lastBackup) > 7 * 86400000;
  return (
    <Card tint={old ? 'butter' : 'mint'}>
      <T s="head">Back up your data</T>
      <T>Your progress is saved only on this phone. If you lose the phone or delete the app, only a backup can bring it back. Do this once a week.</T>
      <Steps list={SAVE_STEPS} />
      <SaveBackup kind="main" />
      <T b>{s.lastBackup ? `Last backup: ${shortDate(dayKey(s.lastBackup))}` : 'No backup yet.'}</T>
      <T s="small">{backsUpPictures ? 'The file holds your workouts, form checks, pictures, food and weight. Keep it somewhere private.' : "The file holds your workouts, form checks, food and weight, but not pictures. Keep it somewhere private."}</T>
      <Btn kind="text" label={moving ? 'Hide' : 'New phone, or need your data back?'} onPress={() => setMoving(!moving)} />
      {moving && <><Steps list={RESTORE_STEPS} /><RestoreBackup /></>}
    </Card>
  );
}
/** Shows on Today about once a week. */
export function BackupCard() {
  const s = useStore(); if (!backupDue(s)) return null;
  return (
    <Card tint="butter">
      <T s="head">Save your progress</T>
      <T>Your history is only on this phone. If the phone is lost or the app is deleted, a backup brings it back.</T>
      <Steps list={SAVE_STEPS} />
      <SaveBackup kind="main" /><Btn kind="text" label="Later" onPress={() => update((o) => ({ ...o, backupLater: new Date().toISOString() }))} />
    </Card>
  );
}
