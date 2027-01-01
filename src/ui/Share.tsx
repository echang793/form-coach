import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { shareFile } from '../files';
import { tr } from '../i18n';
import { notify } from '../notify';
import { useStore } from '../store';
import { canCard, CardSpec, drawCard } from './card';
import { Btn, C, T } from './kit';

/** A button that turns into a preview. The picture is made before she taps Share, because the phone only opens its share menu straight after a tap. */
export function ShareCard({ spec, label }: { spec: CardSpec; label: string }) {
  const s = useStore(); const [open, setOpen] = useState(false); const [made, setMade] = useState<{ file: File; uri: string } | null>(null); const key = JSON.stringify(spec);
  useEffect(() => {
    if (!open) return; let on = true; let uri = '';
    drawCard(spec, s).then((file) => { if (!on) return; if (!file) throw new Error('Please try again.'); uri = URL.createObjectURL(file); setMade({ file, uri }); }).catch((e) => { if (on) { setOpen(false); notify("The picture couldn't be made", e instanceof Error ? e.message : 'Please try again.'); } });
    return () => { on = false; setMade(null); if (uri) URL.revokeObjectURL(uri); };
  }, [open, key, s.lang, s.skin, s.figure]);
  if (!canCard) return null;
  if (!open) return <Btn kind="line" label={label} onPress={() => setOpen(true)} />;
  return (
    <View style={{ gap: 10 }}>
      {made ? <Image source={{ uri: made.uri }} accessibilityLabel={tr('Your picture to share')} style={{ width: '100%', aspectRatio: 1080 / 1350, borderRadius: 28 }} /> : <T c={C.soft}>Making your picture</T>}
      <T s="small" c={C.soft}>This is everything they'll see. Your name, weight, food and videos are never on it.</T>
      <Btn label="Share" disabled={!made} onPress={() => { if (made) shareFile(made.file).catch((e) => notify("It wasn't shared", e instanceof Error ? e.message : 'Please try again.')); }} />
      <Btn kind="text" label="Close picture" onPress={() => setOpen(false)} />
    </View>
  );
}
