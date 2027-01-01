import { useEffect, useState } from 'react';
import { backupDue, backupText, Pictures } from '../coach/backup';
import { exportBackup, readPictures } from '../files';
import { notify } from '../notify';
import { getState, update, useStore } from '../store';
import { Btn, C, Card, T } from './kit';
import { shortDate } from './inputs';
import { dayKey } from '../coach/body';

/** Pictures are read ahead of time, because the share sheet has to open right after the tap. */
export function SaveBackup({ kind = 'line' }: { kind?: 'line' | 'main' }) {
  const s = useStore(); const [pictures, setPictures] = useState<Pictures | null>(null);
  useEffect(() => { let on = true; setPictures(null); readPictures().then((p) => { if (on) setPictures(p); }, (e) => { console.warn('Pictures could not be read', e); if (on) { setPictures({}); notify("Pictures couldn't be added to the backup", 'Everything else can still be saved.'); } }); return () => { on = false; }; }, [s.analyses.length]);
  const save = () => { exportBackup(backupText(getState(), pictures ?? {})).then((ok) => { if (ok) update((o) => ({ ...o, lastBackup: new Date().toISOString(), backupLater: null })); }).catch((e) => notify("The backup wasn't saved", e instanceof Error ? e.message : 'Please try again.')); };
  return <Btn kind={kind} label={pictures ? 'Save a backup' : 'Getting your backup ready'} disabled={!pictures} onPress={save} />;
}
export function LastBackup() { const s = useStore(); return <T s="small" c={C.soft}>{s.lastBackup ? `Last backup: ${shortDate(dayKey(s.lastBackup))}` : 'No backup yet.'}</T>; }
/** Shows on Today about once a week. */
export function BackupCard() {
  const s = useStore(); if (!backupDue(s)) return null;
  return (
    <Card tint="butter">
      <T s="head">Save your progress</T>
      <T>Your history is only on this phone. If the phone is lost or the app is deleted, a backup brings it back.</T>
      <T s="small">Tap below, then choose Save to Files and pick iCloud Drive.</T>
      <SaveBackup kind="main" /><Btn kind="text" label="Later" onPress={() => update((o) => ({ ...o, backupLater: new Date().toISOString() }))} />
    </Card>
  );
}
