import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { tr } from '../i18n';
import { notify } from '../notify';
import { about, canTest, Finding, runChecks, sendWords, startVoice } from '../phone';
import { Ask } from '../ui/Ask';
import { Btn, C, Card, FONT, font, Icon, T } from '../ui/kit';

const LIST = { saving: 'Saving your data', voice: 'Spoken cues', video: 'Video checker', offline: 'Use without internet', home: 'Opened from your Home Screen', sharing: 'Saving backups' } as const;
/** Kept while the app is open, so leaving this screen doesn't lose the results. */
let kept: Finding[] = [];
/** Tests the phone in one tap, and sends a note with the results to whoever shared the app. */
export function Help() {
  const [found, setFound] = useState<Finding[]>(kept); const [busy, setBusy] = useState(false); const [note, setNote] = useState(''); const [facts, setFacts] = useState<string[]>([]); const [show, setShow] = useState(false);
  useEffect(() => { let on = true; about().then((f) => { if (on) setFacts(f); }, (e) => console.warn('Phone details are missing', e)); return () => { on = false; }; }, [busy]);
  const run = () => {
    startVoice(tr('The voice works.')); setBusy(true); setFound([]); kept = [];
    runChecks((f) => { kept = [...kept, f]; setFound(kept); }).catch((e) => notify("The check didn't finish", e instanceof Error ? e.message : 'Please try again.')).finally(() => setBusy(false));
  };
  const text = [note.trim() ? `Good Habits feedback: ${note.trim()}` : 'Good Habits phone check', ...found.map((f) => `${f.ok ? 'OK' : f.ok === null ? 'NOTE' : 'FAILED'} ${f.id}: ${f.detail}`), ...facts].join('\n');
  const send = () => { sendWords(text).then((r) => { if (r === 'copied') notify('Copied', 'Paste it into a message to the person who shared this app with you.'); }).catch(() => { setShow(true); notify("It couldn't be sent", 'Take a screenshot of the details below instead.'); }); };
  return <>
    {canTest && <Ask q="Check this phone" help="Takes about a minute. Turn your sound on first. You don't need to film anything.">
      {(busy || found.length > 0) && <Card>{(Object.keys(LIST) as (keyof typeof LIST)[]).map((id) => {
        const f = found.find((x) => x.id === id); const color = !f ? C.soft : f.ok ? C.good : f.ok === null ? C.ink : C.fix;
        return <View key={id} style={{ flexDirection: 'row', gap: 12, opacity: f ? 1 : 0.5 }}>
          <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: !f ? C.wash : f.ok ? C.mint : f.ok === null ? C.butter : C.fixWash, alignItems: 'center', justifyContent: 'center' }}>{f && (f.ok ? <Icon name="tick" color={color} size={17} w={3} /> : <T b c={color}>!</T>)}</View>
          <View style={{ flex: 1, paddingTop: 2 }}><T b>{LIST[id]}</T><T s="small" c={C.soft}>{f ? f.say : 'Waiting'}</T></View>
        </View>; })}</Card>}
      <Btn label={busy ? 'Checking' : found.length ? 'Check again' : 'Check this phone'} kind={found.length ? 'line' : 'main'} disabled={busy} onPress={run} />
    </Ask>}
    <Ask q="Send feedback" help="Tell us what's broken, confusing or missing.">
      <TextInput accessibilityLabel={tr('Your feedback')} multiline maxLength={1000} value={note} onChangeText={setNote} placeholder={tr('Such as: the timer stopped when I locked my phone.')} placeholderTextColor={C.soft} style={{ backgroundColor: C.card, borderRadius: 24, padding: 18, minHeight: 110, fontSize: 17, ...font(FONT.body), color: C.ink, textAlignVertical: 'top' }} />
      <Btn label="Send" disabled={busy || (!note.trim() && !found.length)} onPress={send} />
      <T s="small" c={C.soft}>Send it to the person who shared this app with you. It includes your note, the check results and your phone's details. It doesn't include your name, weight, food, workouts or videos.</T>
      <Btn kind="text" label={show ? 'Hide what gets sent' : 'See what gets sent'} onPress={() => setShow(!show)} />
      {show && <Card style={{ backgroundColor: C.wash }}><T s="small" raw selectable>{text}</T></Card>}
    </Ask>
  </>;
}
