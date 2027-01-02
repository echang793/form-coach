import { tr } from '../i18n';
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { byId, LIBRARY, Pattern } from '../coach/library';
import { allowed } from '../coach/planner';
import { Routine } from '../coach/state';
import { newId, update, useStore } from '../store';
import { Btn, C, Card, FONT, Row, scrollToTop, Step, T, font } from '../ui/kit';
import { Thumb } from './Today';
import { confirm } from './Profile';

export const GROUPS: [string, Pattern[]][] = [['Pull', ['pull']], ['Push', ['push']], ['Legs and glutes', ['squat', 'lunge', 'hinge', 'glute', 'calf']], ['Abs', ['core']], ['Arms and shoulders', ['arms', 'triceps', 'overhead']], ['Combos', ['complex']], ['Stretches', ['mobility']], ['Cardio', ['cardio']]];
export const emptyRoutine = (): Routine => ({ id: newId(), name: '', items: [] });

export function RoutineEditor({ start, onClose }: { start: Routine; onClose: () => void }) {
  const s = useStore();
  const [r, setR] = useState(start); const [adding, setAdding] = useState(!start.items.length); const [group, setGroup] = useState(0);
  useEffect(scrollToTop, []);
  const saved = s.routines.some((x) => x.id === r.id); const changed = JSON.stringify(r) !== JSON.stringify(start);
  const item = (i: number, v: Partial<Routine['items'][number]>) => setR({ ...r, items: r.items.map((x, j) => (j === i ? { ...x, ...v } : x)) });
  const up = (i: number) => { const items = [...r.items]; [items[i - 1], items[i]] = [items[i], items[i - 1]]; setR({ ...r, items }); };
  const save = () => {
    const done = { ...r, name: r.name.trim() || 'My workout' };
    update((o) => ({ ...o, routines: saved ? o.routines.map((x) => (x.id === r.id ? done : x)) : [...o.routines, done] }));
    onClose();
  };
  const choices = LIBRARY.filter((e) => GROUPS[group][1].includes(e.pattern) && allowed(e, s) && !r.items.some((i) => i.id === e.id));
  return (
    <View style={{ gap: 16 }}>
      <T s="title">{saved ? 'Edit workout' : 'New workout'}</T>
      <TextInput accessibilityLabel={tr('Workout name')} value={r.name} onChangeText={(name) => setR({ ...r, name })} maxLength={40} placeholder={tr('Name, such as Pull day')} placeholderTextColor={C.soft} style={{ backgroundColor: C.card, borderRadius: 24, paddingHorizontal: 20, minHeight: 56, fontSize: 18, ...font(FONT.body), color: C.ink }} />
      {r.items.map((i, k) => {
        const ex = byId(i.id); if (!ex) return null;
        return (
          <Card key={i.id} style={{ padding: 14 }}>
            <Row style={{ justifyContent: 'flex-start' }}><Thumb id={i.id} tint={(['peach', 'mint', 'lilac', 'butter', 'sky'] as const)[k % 5]} /><T s="lead" b style={{ flex: 1 }}>{ex.name}</T></Row>
            {!allowed(ex, s) && <T s="small" c={C.fix}>This will be skipped. It's paused, or doesn't fit your equipment and movements to avoid.</T>}
            <Row style={{ flexWrap: 'wrap', gap: 8 }}>
              <Step wide label="sets" value={i.sets} min={1} max={10} unit={i.sets === 1 ? 'set' : 'sets'} onChange={(sets) => item(k, { sets })} />
              <Step wide label={ex.timed ? 'seconds' : 'reps'} value={i.reps} min={ex.timed ? 5 : 1} max={300} by={ex.timed ? 5 : 1} unit={ex.sides ? 'each side' : ex.timed ? 'seconds' : 'reps'} onChange={(reps) => item(k, { reps })} />
            </Row>
            <Row style={{ justifyContent: 'flex-start', gap: 22 }}>{k > 0 && <Btn kind="text" label="Move up" onPress={() => up(k)} />}<Btn kind="text" label="Remove" onPress={() => setR({ ...r, items: r.items.filter((_, j) => j !== k) })} /></Row>
          </Card>
        );
      })}
      {adding ? (
        <Card>
          <T s="head">Add exercises</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, columnGap: 18 }}>{GROUPS.map(([name], i) => <Btn key={name} kind="text" label={name} onPress={() => setGroup(i)} style={i === group ? { backgroundColor: C.sky, paddingHorizontal: 16 } : {}} />)}</View>
          {choices.map((e) => <Btn key={e.id} kind="line" label={`Add ${e.name}`} onPress={() => setR({ ...r, items: [...r.items, { id: e.id, sets: 3, reps: e.timed ? 30 : e.pattern === 'pull' && e.level > 1 ? 5 : 10 }] })} />)}
          {!choices.length && <T>Nothing left here for your equipment and movements to avoid. You can change both in Profile.</T>}
          {r.items.length > 0 && <Btn label="Done adding" onPress={() => setAdding(false)} />}
        </Card>
      ) : <Btn kind="line" label="Add exercises" onPress={() => setAdding(true)} />}
      <Btn label="Save workout" disabled={!r.items.length} onPress={save} />
      <Btn kind="text" label="Cancel" onPress={() => (changed ? confirm('Leave without saving?', 'Your changes will be lost.', 'Leave', onClose) : onClose())} />
      {saved && <Btn kind="danger" label="Delete workout" onPress={() => confirm('Delete this workout?', 'Sessions you already logged stay in your history.', 'Delete', () => { update((o) => ({ ...o, routines: o.routines.filter((x) => x.id !== r.id) })); onClose(); })} />}
    </View>
  );
}
