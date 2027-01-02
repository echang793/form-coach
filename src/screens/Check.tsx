import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { analyzeVideo, canAnalyze, cancelAnalysis, clipsOf, forgetClip, getVideo, keepClip } from '../capture';
import { amount, feedback } from '../coach/feedback';
import { forForm, hurtBy } from '../coach/library';
import { analyzeClip, combine } from '../engine/analyze';
import { FORM_LIST, FORMS } from '../engine/forms';
import { makeReport } from '../engine/report';
import { synth } from '../engine/synth';
import { Analysis, ClipResult, FormId, View as Angle } from '../engine/types';
import { removeFile, shareText, stillUri } from '../files';
import { tr } from '../i18n';
import { notify } from '../notify';
import { newId, update, useStore } from '../store';
import { Lesson } from './Lesson';
import { Btn, Fit, C, Card, FONT, font, HipChart, Icon, IconBtn, NavCard, NavRow, Pick, Row, Scene, scrollToTop, StillView, T } from '../ui/kit';
import { LYING } from '../ui/moves';

type Stage = { at: 'setup' } | { at: 'working' } | { at: 'problem'; title: string; fix: string } | { at: 'result'; id: string } | { at: 'sample'; a: Analysis };
/** Where the newest clip that couldn't be graded is kept. */
const REFUSED = 'refused';
const FROM: Record<Angle, string> = { side: 'the side', angled: 'a diagonal', front: 'the front' };

export function Check({ form, setForm }: { form: FormId; setForm: (f: FormId) => void }) {
  const s = useStore();
  const [stage, setStage] = useState<Stage>({ at: 'setup' });
  const [learn, setLearn] = useState(false); const [all, setAll] = useState(false);
  const [progress, setProgress] = useState(0);
  const alive = useRef(true);
  const first = useRef<{ form: FormId; clip: ClipResult; id: string } | null>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; cancelAnalysis(); }; }, []);

  const run = async (from: 'camera' | 'library', second = false) => {
    try {
      const uri = await getVideo(from, form);
      if (!uri || !alive.current) return;
      setProgress(0); setStage({ at: 'working' });
      const before = second ? first.current : null;
      const r = await analyzeVideo(uri, form, s.profile!.avoid, before ? 1 : 0, (p) => alive.current && setProgress(p));
      if (!alive.current) return;
      if (!r.ok) { forgetClip(REFUSED); keepClip(REFUSED); setStage({ at: 'problem', title: r.title, fix: r.fix }); return; }
      const id = before?.id ?? newId();
      const a = combine(form, before ? [before.clip, r] : [r], id, new Date().toISOString());
      keepClip(id);
      if (!before) first.current = { form, clip: r, id };
      update((o) => ({ ...o, analyses: [...o.analyses.filter((x) => x.id !== id), a] }));
      setStage({ at: 'result', id });
    } catch (e) {
      if (!alive.current) return;
      const m = e instanceof Error ? e.message : '';
      if (/cancel/i.test(m)) setStage({ at: 'setup' });
      else setStage({ at: 'problem', title: "That video couldn't be checked", fix: m || 'Please try a different video.' });
    }
  };
  useEffect(scrollToTop, [stage.at]);
  const sample = () => {
    const r = analyzeClip(synth(form, { range: 0.1, yaw: FORMS[form].bestView === 'angled' ? 40 : 0, reps: form === 'complex' ? 3 : 6, ...(FORMS[form].mode === 'hold' ? { sag: form === 'wall-sit' ? 0.6 : form === 'plank' ? 0.13 : 0.09, sagFrom: 20 } : {}) }), form, []);
    if (r.ok) setStage({ at: 'sample', a: { ...combine(form, [r], 'sample', new Date().toISOString()), sample: true } });
  };

  if (stage.at === 'working') return <Working progress={progress} form={form} />;
  if (stage.at === 'problem') return (
    <View style={{ gap: 20 }}>
      <T s="title">{stage.title}</T><T s="lead">{stage.fix}</T>
      <Btn label="Try another video" onPress={() => setStage({ at: 'setup' })} />
      {clipsOf(REFUSED).length > 0 && <LooksWrong form={form} title={stage.title} />}
    </View>
  );
  if (stage.at === 'result' || stage.at === 'sample') {
    const a = stage.at === 'sample' ? stage.a : s.analyses.find((x) => x.id === stage.id);
    if (a) return <Result a={a} onSecond={a.views.length < 2 && !a.sample && canAnalyze && first.current?.id === a.id ? () => run('library', true) : undefined} onDone={() => { first.current = null; setStage({ at: 'setup' }); }} />;
  }
  const def = FORMS[form];
  // Main exercises come first; the rest follow.
  const mains = s.profile!.mains;
  const listed = all || !mains.length ? [...FORM_LIST].sort((a, b) => Number(mains.includes(b.id)) - Number(mains.includes(a.id))) : FORM_LIST.filter((f) => mains.includes(f.id) || f.id === form);
  const ordered = Object.fromEntries(listed.map((f) => [f.id, f.name])) as Record<FormId, string>;
  return (
    <View style={{ gap: 16 }}>
      <T s="title">Check my form</T>
      <Pick row={!all} options={ordered} value={[form]} onChange={([f]) => setForm(f)} end={listed.length < FORM_LIST.length && <Btn kind="line" label="Show more exercises" onPress={() => setAll(true)} style={{ minHeight: 46, paddingVertical: 8, paddingHorizontal: 18 }} />} />
      <Scene form={form} tint="sky" height={LYING.includes(form) ? 190 : 250} />
      {/* Right under the picture, so they're in view on any screen. The tips are as long as they need to be. */}
      {canAnalyze ? <View style={{ flexDirection: 'row', gap: 10 }}><Btn label="Choose video" onPress={() => run('library')} style={{ flex: 1 }} /><Btn kind="line" label="Record" onPress={() => run('camera')} /></View>
        : <T b>Checking a video needs the installed iPhone app. You can still look at a sample result here.</T>}
      {learn && <Lesson id={form} onClose={() => setLearn(false)} />}
      <Card>{[def.filming, def.clip ?? 'One clip with at least three reps is enough. Keep it under a minute.'].map((t) => <Row key={t} style={{ alignItems: 'flex-start', justifyContent: 'flex-start' }}><View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }}><Icon name="tick" color={C.good} size={17} w={3} /></View><T style={{ flex: 1, paddingTop: 3 }}>{t}</T></Row>)}</Card>
      <NavCard>
        <NavRow icon="play" tint="mint" label={`Learn the ${def.name.toLowerCase()}`} onPress={() => setLearn(true)} />
        <NavRow icon="list" tint="lilac" label="See a sample result" onPress={sample} />
      </NavCard>
      <T s="small" c={C.soft}>Your video is measured on this phone and never uploaded. The app keeps up to two pictures per clip and deletes its copy of the video. Videos in Photos stay there. Videos you record here are not saved.</T>
    </View>
  );
}
function Working({ progress, form }: { progress: number; form: FormId }) {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return (
    <View style={{ gap: 20 }}>
      <Scene form={form} tint="sky" height={LYING.includes(form) ? 210 : 300} /><T s="title">Watching your form</T><T>Keep the app open. Longer clips take longer.</T>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }} style={{ height: 12, borderRadius: 6, backgroundColor: C.sky, overflow: 'hidden' }}><View style={{ width: `${Math.max(3, progress * 100)}%`, height: 12, borderRadius: 6, backgroundColor: C.primary }} /></View>
      <Btn kind="line" label="Cancel" onPress={cancelAnalysis} />
    </View>
  );
}

/** Lets her say a result is wrong. The plan then ignores it, and she can send the joint positions to whoever looks after the app. */
function LooksWrong({ form, a, title }: { form: FormId; a?: Analysis; title?: string }) {
  const [open, setOpen] = useState(false); const [wrong, setWrong] = useState<string[]>(a?.wrong ?? []); const [note, setNote] = useState('');
  const marked = !!a?.wrong; const clips = clipsOf(a?.id ?? REFUSED);
  const options: Record<string, string> = a ? { ...Object.fromEntries(a.checks.map((c) => [c.id, c.label])), count: a.hold !== undefined ? 'The time' : 'The rep count', other: 'Something else' } : {};
  const mark = (v: string[] | undefined) => { if (a) update((o) => ({ ...o, analyses: o.analyses.map((x) => { if (x.id !== a.id) return x; const { wrong: _, ...rest } = x; return v ? { ...rest, wrong: v } : rest; }) })); };
  const send = () => {
    const picked = a ? (wrong.length ? wrong : ['other']) : ['refused']; const text = JSON.stringify(makeReport(form, clips, picked, note, a, title));
    shareText(`good-habits-report-${form}.txt`, text).catch((e) => notify("The report wasn't sent", e instanceof Error ? e.message : 'Please try again.')); mark(picked);
  };
  if (!open) return marked
    ? <Card tint="butter"><T b>You said this check was wrong, so your plan ignores it.</T><View style={{ flexDirection: 'row', gap: 20 }}><Btn kind="text" label="Send a report" onPress={() => setOpen(true)} /><Btn kind="text" label="Use it after all" onPress={() => { mark(undefined); setWrong([]); }} /></View></Card>
    : <Btn kind="text" label={a ? 'This looks wrong' : 'I think this is wrong'} onPress={() => setOpen(true)} />;
  return (
    <Card>
      <T s="head">{a ? 'What looks wrong?' : 'Tell us what happened'}</T>
      {a && <View style={{ backgroundColor: C.wash, borderRadius: 24, padding: 10 }}><Pick multi options={options} value={wrong} onChange={setWrong} /></View>}
      <TextInput accessibilityLabel={tr('What really happened')} multiline maxLength={500} value={note} onChangeText={setNote} placeholder={tr('What really happened? Such as: I did 8 reps, not 6.')} placeholderTextColor={C.soft} style={{ backgroundColor: C.wash, borderRadius: 20, padding: 16, minHeight: 84, fontSize: 17, ...font(FONT.body), color: C.ink, textAlignVertical: 'top' }} />
      <Btn label="Send a report" onPress={send} />
      {a && !marked && <Btn kind="line" label="Just ignore this check" onPress={() => { mark(wrong.length ? wrong : ['other']); setOpen(false); }} />}
      <T s="small" c={C.soft}>{clips.length ? 'Send it to the person who shared this app with you. It holds your joint positions as numbers and your note. No video, picture or name.' : 'Send it to the person who shared this app with you. The movement itself is only kept until the app closes, so this report has the results and your note. To include it, check the video again.'}</T>
      <Btn kind="text" label="Cancel" onPress={() => setOpen(false)} />
    </Card>
  );
}

export function Result({ a, onSecond, onDone }: { a: Analysis; onSecond?: () => void; onDone: () => void }) {
  const s = useStore();
  const [hurt, setHurt] = useState(!!a.hurt);
  const f = feedback(a, s.profile!.tone); const def = FORMS[a.form];
  const pictureFor = (id: string, clip: number, t: number) => a.stills.find((x) => x.clip === clip && x.t === t) ?? null;
  const markHurt = () => {
    setHurt(true);
    if (a.sample) return;
    const now = new Date().toISOString();
    const stop = [...new Set(forForm(a.form).flatMap((e) => hurtBy(e.id)))];
    update((o) => ({ ...o, analyses: o.analyses.map((x) => (x.id === a.id ? { ...x, hurt: true } : x)), draft: o.draft && { ...o.draft, exercises: o.draft.exercises.filter((e) => e.sets.some((x) => x.done) || !stop.includes(e.id)) }, paused: { ...o.paused, ...Object.fromEntries(stop.map((id) => [id, now])) } }));
  };
  if (hurt) return (
    <View style={{ gap: 20 }}>
      <T s="title">Stop this exercise for now</T>
      <T s="lead">I can't tell what's causing the pain, so I won't coach you through it. {a.sample ? '' : `I've left ${def.name.toLowerCase()} movements out of your workouts.`}</T>
      <T>See a doctor or physical therapist if it's sharp, swollen, getting worse or still there in a few days. You can bring the exercise back in Profile when you're ready.</T>
      <Btn label="Done" onPress={onDone} />
    </View>
  );
  const main = f.fixes[0]; const plankBreak = a.checks.find((c) => (c.id === 'sag' || c.id === 'pike') && c.from !== undefined);
  const shown = main ? pictureFor(main.check.id, main.check.clip, main.check.t) ?? a.stills[0] : a.stills[0];
  const good = a.checks.filter((c) => c.status === 'good');
  return (
    <View style={{ gap: 16 }}>
      <Row><IconBtn name="back" label="Back" onPress={onDone} /><T b>{def.name}, {amount(a)}</T></Row>
      {a.sample && <Card tint="butter" style={{ paddingVertical: 12 }}><T b>Sample only. This isn't a real person, and it isn't saved.</T></Card>}
      {shown && <Fit>{(w) => <StillView still={shown} form={a.form} hot={main?.check.id} width={w} tint={main ? 'peach' : 'mint'} />}</Fit>}
      <View style={{ gap: 6 }}><T s="title">{main ? main.title : f.headline}</T><T s="lead">{main ? main.cue : f.good ?? 'Nothing stood out. Keep it up.'}</T>{main?.why && <T c={C.soft}>{main.why}</T>}</View>
      {a.trace && a.trace.length > 4 && <Card><Row><T b>Hip height</T>{plankBreak && <T b c={C.fix}>Changed at {plankBreak.from! < 2 ? 'the start' : `${plankBreak.from} seconds`}</T>}</Row><HipChart trace={a.trace} from={plankBreak?.from} /></Card>}
      {f.fixes.slice(1).map((x) => { const pic = pictureFor(x.check.id, x.check.clip, x.check.t); return (
        <Card key={x.check.id}><T s="head">{x.title}</T>{pic && <Fit>{(w) => <StillView still={pic} form={a.form} hot={x.check.id} width={w} />}</Fit>}<T>{x.cue}</T>{x.why && <T c={C.soft}>{x.why}</T>}</Card>); })}
      {good.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{good.map((c) => <View key={c.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.mint, borderRadius: 22, paddingHorizontal: 16, minHeight: 44 }}><Icon name="tick" color={C.good} size={18} w={3} /><T b>{c.display}</T></View>)}</View>}
      <Card>
        <T s="head">What I measured</T>
        {a.checks.map((c) => <Row key={c.id} style={{ alignItems: 'flex-start' }}><View style={{ flex: 1 }}><T b>{c.label}</T><T s="small" c={C.soft}>{c.display}</T></View><T b c={c.status === 'fix' ? C.fix : c.status === 'near' ? C.soft : C.good}>{{ good: 'Good', near: 'Close', fix: 'Work on this' }[c.status]}</T></Row>)}
        <T s="small" c={C.soft}>Filmed from {a.views.map((v) => FROM[v]).join(' and ')}.</T>
      </Card>
      <Card tint="sky">
        <T b>What I couldn't check</T>
        {a.unseen.map((u) => <T key={u.id} s="small">{u.label}: film from {u.views.map((v) => FROM[v]).join(' or ')}.</T>)}
        <T s="small">{def.limits}</T>
        {onSecond && a.unseen.length > 0 && <Btn label="Add a second angle" onPress={onSecond} />}
      </Card>
      {!a.sample && <LooksWrong form={a.form} a={a} />}
      <View style={{ flexDirection: 'row', gap: 10 }}><Btn label="Done" onPress={onDone} style={{ flex: 1 }} /><Btn kind="danger" label="This hurt" onPress={markHurt} /></View>
    </View>
  );
}
/** Deletes one form check and its pictures. */
export function removeAnalysis(a: Analysis) {
  a.stills.forEach((x) => x.file && removeFile(stillUri(x.file)));
  update((o) => ({ ...o, analyses: o.analyses.filter((x) => x.id !== a.id) }));
}
