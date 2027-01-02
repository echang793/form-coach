import { Roboto_400Regular } from '@expo-google-fonts/roboto/400Regular';
import { Roboto_600SemiBold } from '@expo-google-fonts/roboto/600SemiBold';
import { Roboto_700Bold } from '@expo-google-fonts/roboto/700Bold';
import { Roboto_900Black } from '@expo-google-fonts/roboto/900Black';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { FormId } from './src/engine/types';
import { phoneLang, setLang, tr } from './src/i18n';
import { Check } from './src/screens/Check';
import { Coach, Composer } from './src/screens/Coach';
import { Food } from './src/screens/Food';
import { Onboarding, Profile } from './src/screens/Profile';
import { Progress } from './src/screens/Progress';
import { Today } from './src/screens/Today';
import { notify } from './src/notify';
import { load, setErrorHandler, useStore } from './src/store';
import { RestoreBackup } from './src/ui/Backup';
import { Install, needsInstall } from './src/ui/Install';
import { LangToggle, Btn, C, FONT, Icon, onToTop, T, font } from './src/ui/kit';
import { setMode } from './src/ui/theme';

const TABS = { today: 'Today', food: 'Food', check: 'Form', progress: 'Progress', coach: 'Coach', profile: 'Profile' } as const;
type Tab = keyof typeof TABS;
/** Food is logged several times a day, so it takes Coach's place for anyone using it. Coach then opens from Today. */
const WITH_FOOD: Tab[] = ['today', 'food', 'check', 'progress', 'profile'];
const WITHOUT: Tab[] = ['today', 'check', 'progress', 'coach', 'profile'];

export default function App() {
  const s = useStore(); const phone = useColorScheme();
  const mode = s.theme === 'auto' ? (phone === 'dark' ? 'dark' : 'light') : s.theme;
  setMode(mode); // before anything below reads a color
  const lang = s.lang ?? phoneLang();
  setLang(lang); // before anything below reads a word
  useEffect(() => { if (Platform.OS === 'web') {
    document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en'; document.title = tr('Good Habits');
    // The name under the Home Screen icon follows the language chosen before adding it.
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', document.title);
    document.querySelector('link[rel="manifest"]')?.setAttribute('href', lang === 'zh' ? 'manifest.zh.webmanifest' : 'manifest.webmanifest');
  } }, [lang]);
  const [fonts, fontError] = useFonts({ Roboto_400Regular, Roboto_600SemiBold, Roboto_700Bold, Roboto_900Black });
  const [ready, setReady] = useState<'loading' | 'yes' | 'failed'>('loading');
  const [asked, setTab] = useState<Tab>('today'); const tab: Tab = asked === 'food' && !s.body ? 'today' : asked; const [again, setAgain] = useState(0);
  const [install, setInstall] = useState(needsInstall);
  const [form, setForm] = useState<FormId | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const open = () => { setReady('loading'); load().then((m) => { if (m) notify('Your data was recovered', m); setReady('yes'); }, () => setReady('failed')); };
  useEffect(() => { onToTop(() => scroll.current?.scrollTo({ y: 0, animated: false })); setErrorHandler((m) => notify('Not saved', m)); open(); }, []);
  // Restoring a backup from the screen above brings a profile back, so the app can carry on.
  useEffect(() => { if (ready === 'failed' && s.profile) setReady('yes'); }, [ready, s.profile]);
  const picked = form ?? s.profile?.mains[0] ?? 'squat';
  const active = !!s.draft || !!s.finished; const onboarded = !!s.profile; const chatLength = s.chat.length;
  useEffect(() => { if (tab !== 'coach') scroll.current?.scrollTo({ y: 0, animated: false }); }, [tab, active, onboarded]);
  useEffect(() => { if (tab === 'coach') { const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60); return () => clearTimeout(id); } }, [tab, chatLength]);

  const go = ready === 'yes' && (fonts || !!fontError);
  // Nothing but the workout is on screen until she finishes or leaves, so a stray thumb can't end up somewhere else.
  const training = go && !!s.draft && tab === 'today'; const tabs = s.body ? WITH_FOOD : WITHOUT; const lit = tabs.includes(tab) ? tab : 'today';
  // Each moment of a workout has its own color: green for working, purple for resting, yellow for done.
  const ground = !go ? C.bg : !s.profile ? C.bg : tab !== 'today' ? C.bg : s.draft ? (s.draft.restUntil !== undefined ? C.lilac : C.mint) : s.finished ? C.butter : C.bg;
  useEffect(() => { if (Platform.OS === 'web') document.body.style.backgroundColor = ground; });
  return (
    <SafeAreaProvider>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView style={{ flex: 1, backgroundColor: ground }} edges={training ? ['top', 'bottom'] : ['top']}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          {/* After setup the switch lives in Profile, so it doesn't take a line from every screen. */}
          {go && !s.profile && <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><T b>Good Habits</T><LangToggle ground={ground === C.bg ? C.wash : C.card} /></View>}
          <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 12, paddingBottom: 44, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
            {ready === 'failed' ? <View style={{ gap: 16 }}><T s="title">Your data didn't open</T><T>Nothing was deleted. Try again, or restart the app.</T><Btn label="Try again" onPress={open} /><T>If this keeps happening, restore your latest backup.</T><RestoreBackup /></View>
              : !go ? null
              : !s.profile && install ? <Install onSkip={() => setInstall(false)} />
              : !s.profile ? <Onboarding />
              : tab === 'today' ? <Today food={() => setTab('food')} coach={() => setTab('coach')} check={(f) => { setForm(f); setTab('check'); }} mode={mode} />
              : tab === 'food' ? <Food />
              : tab === 'check' ? <Check key={picked} form={picked} setForm={setForm} />
              : tab === 'progress' ? <Progress goCheck={() => setTab('check')} />
              : tab === 'coach' ? <Coach go={setTab} onBack={s.body ? () => setTab('today') : undefined} />
              : <Profile key={again} />}
          </ScrollView>
          {go && !!s.draft && !training && <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 8 }}><Btn kind="good" label="Back to your workout" onPress={() => setTab('today')} /></View>}
          {go && s.profile && tab === 'coach' && <Composer />}
        </KeyboardAvoidingView>
        {go && s.profile && !training && <SafeAreaView edges={['bottom']} style={{ backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
          <View accessibilityRole="tablist" style={{ flexDirection: 'row', paddingHorizontal: 8, paddingTop: 8, paddingBottom: 6 }}>
            {tabs.map((t) => (
              <Pressable key={t} accessibilityRole="tab" accessibilityState={{ selected: lit === t }} aria-selected={lit === t} onPress={() => { if (tab === t) { setAgain(again + 1); scroll.current?.scrollTo({ y: 0, animated: true }); } setTab(t); }} style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                <View style={{ width: 56, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: lit === t ? C.sky : 'transparent' }}><Icon name={t} color={lit === t ? C.ink : C.soft} w={2} /></View>
                <Text style={{ fontSize: 13, ...font(lit === t ? FONT.bold : FONT.body), color: lit === t ? C.ink : C.soft }} numberOfLines={1}>{tr(TABS[t])}</Text>
              </Pressable>
            ))}
          </View>
        </SafeAreaView>}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
