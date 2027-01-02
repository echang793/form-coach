import { Children, ComponentRef, ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, TextProps, View, ViewStyle } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { FormId, Joint, Still } from '../engine/types';
import { stillUri } from '../files';
import { getLang, tr } from '../i18n';
import { update, useStore } from '../store';
import { headNodes, Node } from './figure';
import { drawMove, moveBox, moveKey, movePhase, drawStill } from './moves';
import { dish } from './foodart';
import { settle, typed } from './typed';
import { FigureKind, C, getMode, Look, look, Palette } from './theme';
export { C } from './theme';

export const FONT = { body: 'Roboto_400Regular', mid: 'Roboto_600SemiBold', bold: 'Roboto_700Bold', black: 'Roboto_900Black' } as const;
const WEIGHT: Record<string, '400' | '600' | '700' | '900'> = { [FONT.body]: '400', [FONT.mid]: '600', [FONT.bold]: '700', [FONT.black]: '900' };
/** Roboto has no Chinese characters, so Chinese uses the phone's own typeface and needs its weight spelled out. */
export const font = (f: string): { fontFamily?: string; fontWeight?: '400' | '600' | '700' | '900' } => (getLang() === 'zh' ? { fontFamily: Platform.OS === 'web' ? '-apple-system, "PingFang SC", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif' : undefined, fontWeight: WEIGHT[f] } : { fontFamily: f });
/** Joins neighboring pieces of text before translating, because a number and its unit belong to one phrase. */
function words(children: ReactNode): ReactNode {
  const out: ReactNode[] = []; let text: string | null = null;
  const flush = () => { if (text !== null) { const [, a, body, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!; out.push(a + tr(body) + z); text = null; } };
  Children.forEach(children, (c) => { if (typeof c === 'string' || typeof c === 'number') text = (text ?? '') + c; else if (c !== null && c !== undefined && typeof c !== 'boolean') { flush(); out.push(c); } });
  flush(); return out.length === 1 ? out[0] : Children.toArray(out);
}
const sizes = { title: 32, head: 22, lead: 18, body: 16, small: 14 } as const;
/** `raw` is for words she typed herself, which are never translated. */
export function T({ s = 'body', b, c = C.ink, style, raw, children, ...p }: TextProps & { s?: keyof typeof sizes; b?: boolean; c?: string; raw?: boolean }) {
  const big = s === 'title' || s === 'head';
  return <Text {...p} accessibilityRole={big ? 'header' : p.accessibilityRole} style={[{ fontSize: sizes[s], lineHeight: Math.round(sizes[s] * (big ? (getLang() === 'zh' ? 1.28 : 1.14) : 1.42)), color: c, ...font(big ? FONT.black : b ? FONT.bold : FONT.body) }, s === 'title' && getLang() === 'en' && { letterSpacing: -0.6 }, style]}>{getLang() === 'en' || raw ? children : words(children)}</Text>;
}
export type Tint = 'sky' | 'peach' | 'mint' | 'butter' | 'lilac';

type Kind = 'main' | 'good' | 'line' | 'text' | 'danger';
export function Btn({ label, onPress, kind = 'main', disabled, style, big }: { label: string; onPress: () => void; kind?: Kind; disabled?: boolean; style?: ViewStyle; big?: boolean }) {
  const bg = { main: C.primary, good: C.good, line: C.sky, text: 'transparent', danger: C.fixWash }[kind];
  const fg = { main: C.onPrimary, good: C.onGood, line: C.ink, text: C.primary, danger: C.fix }[kind];
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ minHeight: big ? 68 : 56, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 34, justifyContent: 'center', backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }, kind === 'text' && { minHeight: 44, paddingHorizontal: 0 }, style]}>
      <Text style={{ color: fg, ...font(FONT.bold), fontSize: big ? 19 : 17, textAlign: 'center' }}>{tr(label)}</Text>
    </Pressable>
  );
}
export function IconBtn({ name, label, onPress, bg = C.card, size = 48, disabled }: { name: IconName; label: string; onPress: () => void; bg?: string; size?: number; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={tr(label)} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => ({ width: size, height: size, borderRadius: size * 0.42, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : pressed ? 0.7 : 1 })}><Icon name={name} color={C.ink} /></Pressable>;
}
export const Card = ({ children, tint, style }: { children: ReactNode; tint?: Tint; style?: ViewStyle }) => <View style={[{ backgroundColor: tint ? C[tint] : C.card, borderRadius: 28, padding: 18, gap: 10 }, style]}>{children}</View>;

/** A picture on a small colored square, used to start a row. */
export const Badge = ({ name, tint }: { name: IconName; tint: Tint }) => <View style={{ width: 44, height: 44, borderRadius: 16, backgroundColor: C[tint], alignItems: 'center', justifyContent: 'center' }}><Icon name={name} color={C.ink} w={2} /></View>;
/** A quieter choice than a button: a picture, a few words and an arrow. Several sit together in one Card. */
export function NavRow({ icon, tint, label, note, onPress, arrow = true }: { icon: IconName; tint: Tint; label: string; note?: string; onPress: () => void; arrow?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tr(label)} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 20, backgroundColor: pressed ? C.wash : 'transparent' })}>
      <Badge name={icon} tint={tint} /><View style={{ flex: 1 }}><T b>{label}</T>{!!note && <T s="small" c={C.soft}>{note}</T>}</View>{arrow && <Icon name="next" color={C.soft} size={20} />}
    </Pressable>
  );
}
export const NavCard = ({ children }: { children: ReactNode }) => <Card style={{ padding: 8, gap: 0 }}>{children}</Card>;
/** `row` keeps the choices on one line that scrolls sideways, with the chosen one in view. */
export function Pick<K extends string>({ options, value, onChange, multi, row, end }: { options: Record<K, string>; value: K[]; onChange: (v: K[]) => void; multi?: boolean; row?: boolean; end?: ReactNode }) {
  const line = useRef<ComponentRef<typeof ScrollView>>(null);
  const chips = (
    <>
      {(Object.keys(options) as K[]).map((k) => {
        const on = value.includes(k);
        return (
          <Pressable key={k} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} aria-checked={on}
            onLayout={row && on ? (e) => { const x = e.nativeEvent.layout.x; if (x > 200) line.current?.scrollTo({ x: x - 40, animated: false }); } : undefined}
            onPress={() => onChange(multi ? (on ? value.filter((v) => v !== k) : [...value, k]) : [k])}
            style={{ minHeight: 46, paddingHorizontal: 18, justifyContent: 'center', borderRadius: 23, backgroundColor: on ? C.primary : C.card }}>
            <Text style={{ fontSize: 16, ...font(FONT.mid), color: on ? C.onPrimary : C.ink }}>{tr(options[k])}</Text>
          </Pressable>
        );
      })}
      {end}
    </>
  );
  if (row) return <ScrollView ref={line} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>{chips}</ScrollView>;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{chips}</View>;
}
/** One side of a stepper. A tap moves one step, and holding it keeps going. */
function Nudge({ more, label, step }: { more: boolean; label: string; step: () => void }) {
  const now = useRef(step); now.current = step; const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const stop = () => { clearInterval(timer.current); timer.current = undefined; };
  useEffect(() => stop, []);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tr(`${more ? 'More' : 'Less'} ${label}`)} onPress={step} delayLongPress={350} onLongPress={() => { stop(); now.current(); timer.current = setInterval(() => now.current(), 110); }} onPressOut={stop}
      style={({ pressed }) => ({ width: 44, height: 46, borderRadius: 19, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><Icon name={more ? 'plus' : 'minus'} color={C.primary} size={22} /></Pressable>
  );
}
/** The number in the middle of a stepper, which she can also type over. */
function Typed({ value, onChange, min, max, whole, label }: { value: number; onChange: (v: number) => void; min: number; max: number; whole: boolean; label: string }) {
  const [text, setText] = useState<string | null>(null);
  return <TextInput accessibilityLabel={tr(label)} value={text ?? String(value)} placeholder={String(value)} placeholderTextColor={C.soft} inputMode={whole ? 'numeric' : 'decimal'} returnKeyType="done" maxLength={6}
    onFocus={() => setText('')} onBlur={() => { const v = settle(text ?? '', min, max); if (v !== null && v !== value) onChange(v); setText(null); }}
    onChangeText={(raw) => { const r = typed(raw, min, max, whole); setText(r.text); if (r.value !== null) onChange(r.value); }}
    style={{ width: '88%', maxWidth: 60, height: 28, padding: 0, borderBottomWidth: 2, borderColor: C.sky2, textAlign: 'center', fontSize: 20, ...font(FONT.black), color: C.ink }} />;
}
/** `show` is for values that aren't plain numbers, such as a time. Those can't be typed. */
export function Step({ value, onChange, by = 1, min = 0, max = 999, label, unit, show, wide }: { show?: (v: number) => string; value: number; onChange: (v: number) => void; by?: number; min?: number; max?: number; label: string; unit?: string; wide?: boolean }) {
  const go = (d: number) => () => { const v = Math.max(min, Math.min(max, value + d)); if (v !== value) onChange(v); };
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.wash, borderRadius: 23, padding: 4, minWidth: 158 }, wide && { flex: 1, minWidth: 142, paddingHorizontal: 3 }]}>
      <Nudge more={false} label={label} step={go(-by)} /><View style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 2 }}>{show ? <Text style={{ fontSize: 18, lineHeight: 25, ...font(FONT.black), color: C.ink }}>{show(value)}</Text> : <Typed value={value} onChange={onChange} min={min} max={max} whole={by % 1 === 0 && !/weight/.test(label)} label={label} />}{unit && <Text style={{ fontSize: wide ? 12 : 13, lineHeight: 16, textAlign: 'center', ...font(FONT.body), color: C.soft }}>{tr(unit)}</Text>}</View><Nudge more label={label} step={go(by)} />
    </View>
  );
}
export const Row = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, style]}>{children}</View>;
/** Shows or hides the Delete buttons of a list. */
export const EditBtn = ({ on, set, what }: { on: boolean; set: (v: boolean) => void; what: string }) => <Pressable accessibilityRole="button" accessibilityLabel={tr(on ? `Stop editing ${what}` : `Edit ${what}`)} onPress={() => set(!on)} hitSlop={8} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><T b c={C.primary}>{on ? 'Done' : 'Edit'}</T></Pressable>;
export const Rule = () => <View style={{ height: 1, backgroundColor: C.line }} />;

/** Draws figure nodes. Clip ids need a prefix so two figures on one screen never share one. */
function Nodes({ nodes }: { nodes: Node[] }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return <>{nodes.map((n, i) => {
    if (n.k === 'ellipse') return <Ellipse key={i} cx={n.x} cy={n.y} rx={n.rx} ry={n.ry} fill={n.fill} opacity={n.op ?? 1} transform={n.t} />;
    if (n.k === 'rect') return <Rect key={i} x={n.x} y={n.y} width={n.w} height={n.h} rx={n.r} fill={n.fill} transform={n.t} />;
    const p = <Path d={n.d} fill={n.fill ?? 'none'} stroke={n.stroke} strokeWidth={n.sw} strokeLinecap="round" opacity={n.op ?? 1} transform={n.clip ? undefined : n.t} clipPath={n.clip ? `url(#${id}${i})` : undefined} />;
    return n.clip ? <G key={i} transform={n.t}><Defs><ClipPath id={`${id}${i}`}><Path d={n.clip} /></ClipPath></Defs>{p}</G> : <G key={i}>{p}</G>;
  })}</>;
}
export function useStill() {
  const [still, setStill] = useState(true);
  useEffect(() => { let on = true; AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (on) setStill(v); }, () => {}); const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill); return () => { on = false; sub.remove(); }; }, []);
  return still;
}
function useRep(form: string, moving: boolean) {
  const still = useStill(); const run = moving && !still; const [t, setT] = useState(0);
  useEffect(() => { if (!run) return; const from = Date.now(); const id = setInterval(() => setT((Date.now() - from) / 1000), 50); return () => clearInterval(id); }, [run, form]);
  return run ? movePhase(form, t) : moveKey(form);
}
/** `form` is a form check or any exercise id. */
export const Figure = ({ form, width, height }: { form: string; width: number; height: number }) => {
  const { skin, figure } = useStore(); const mode = getMode(); const nodes = useMemo(() => drawMove(form, moveKey(form), look(skin, mode, figure)).nodes, [form, skin, mode, figure]);
  // A tighter box than the moving version, because nothing has to fit but this one moment.
  const tight: Record<string, [number, number, number, number] | undefined> = { 'reverse-lunge': [-190, -290, 270, 300], 'db-reverse-lunge': [-190, -290, 270, 300], lunge: [-190, -290, 270, 300], 'goblet-squat': [-104, -286, 190, 296], 'bw-squat': [-104, -286, 220, 296], 'box-squat': [-136, -300, 250, 310], 'bodyweight-hinge': [-126, -300, 256, 310], 'complex-knees': [-108, -290, 214, 300], squat: [-104, -286, 190, 296], rdl: [-108, -290, 214, 300], complex: [-108, -290, 214, 300], curl: [-56, -366, 150, 376] };
  return <Svg width={width} height={height} viewBox={(tight[form] ?? moveBox(form)).join(' ')}><Nodes nodes={nodes} /></Svg>;
};
/** The drawn person, in the look chosen in Profile. */
const useLook = () => { const { skin, figure } = useStore(); return look(skin, getMode(), figure); };
export const Face = ({ size = 44, figure }: { size?: number; figure?: FigureKind }) => { const { skin, figure: own } = useStore(); return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.peach2, overflow: 'hidden' }}><Svg width={size} height={size} viewBox="-46 -72 84 84"><Nodes nodes={headNodes(look(skin, getMode(), figure ?? own))} /></Svg></View>; };

const LEAF = ['M0 0C-4 -30 -2 -58 6 -86', 'M6 -86C-10 -98 -8 -118 6 -130C18 -116 20 -98 6 -86Z', 'M0 -48C-26 -48 -38 -64 -38 -82C-16 -82 -2 -70 0 -48Z', 'M0 -36C24 -36 38 -50 40 -70C16 -70 2 -58 0 -36Z', 'M-1 -14C-24 -12 -38 -24 -42 -42C-20 -44 -4 -34 -1 -14Z'];
const Plant = ({ x, y, k }: { x: number; y: number; k: number }) => (
  <G transform={`translate(${x} ${y}) scale(${k})`}>
    <G transform="translate(0 -30)"><Path d={LEAF[0]} stroke={C.leaf2} strokeWidth={4} fill="none" strokeLinecap="round" /><Path d={LEAF[1]} fill={C.leaf} /><Path d={LEAF[2]} fill={C.leaf} /><Path d={LEAF[3]} fill={C.leaf2} /><Path d={LEAF[4]} fill={C.leaf2} /></G>
    <Path d="M-22 -36H22L16 0H-16Z" fill={C.coral} /><Rect x={-25} y={-42} width={50} height={11} rx={4} fill="#E8613F" />
  </G>
);
/** Drawn hanging from a bar at the top of the picture, so nothing stands on the ground. */
const isHang = (id: string) => ['pullup', 'dead-hang', 'slow-negative'].includes(id);
/** Low, wide pictures need less height. */
export const sceneHeight = (id: string, tall: number, low: number) => { const [, , w, h] = moveBox(id); return w > h * 1.15 ? low : tall; };
/** The figure in a simple room. `side` leaves the left third free for words. */
export function Scene({ form, tint, height: asked = 260, moving = true, side, bare, plant = true, children, radius = 36, time }: { /** Shows this moment of the rep instead of playing on its own. */ time?: number; form: string; tint: Tint; height?: number; moving?: boolean; side?: boolean; bare?: boolean; plant?: boolean; children?: ReactNode; radius?: number }) {
  // On a full-color screen the ground runs edge to edge and slides under the card below it.
  const under = bare ? 26 : 0; const height = asked + under;
  const [w, setW] = useState(0); const c = useLook(); const own = useRep(form, moving && time === undefined); const e = time === undefined ? own : movePhase(form, time);
  const p = drawMove(form, e, c); const [bx, by, bw, bh] = moveBox(form); const hangs = isHang(form); const wide = bw > bh;
  const room = side && !wide ? w * 0.6 : w - 24; const k = Math.min(room / bw, (asked - (wide ? 60 : 22)) / bh); const floor = asked - (hangs ? 0 : wide ? 34 : 16);
  const left = side && !wide ? w - room - 4 + (room - bw * k) / 2 : (w - bw * k) / 2; const cx = left + (bw * k) / 2;
  const top = hangs ? 14 : floor - (by + bh) * k + by * k; const deep = `${tint}2` as keyof Palette; const hill = `${tint}3` as keyof Palette;
  return (
    <View onLayout={(ev) => setW(ev.nativeEvent.layout.width)} style={{ height, ...(bare ? { marginHorizontal: -20, marginBottom: -16 - under } : {}), borderRadius: bare ? 0 : radius, backgroundColor: bare ? 'transparent' : C[tint], overflow: 'hidden' }}>
      {w > 0 && <View accessible accessibilityLabel={tr('Drawing of a person doing the exercise')} style={StyleSheet.absoluteFill}><Svg width={w} height={height}>
        <Circle cx={cx} cy={asked * 0.5} r={Math.min(asked * 0.42, w * 0.36)} fill={C[deep]} />
        <Path d={`M0 ${asked - 40}C${w * 0.3} ${asked - 58} ${w * 0.7} ${asked - 56} ${w} ${asked - 44}V${height}H0Z`} fill={C[hill]} />
        {plant && !wide && !side && <Plant x={w * 0.14} y={asked - 14} k={Math.min(1, asked / 330)} />}
        {p.floor && <><Rect x={left + (p.floor.x - bx) * k} y={floor - 3} width={p.floor.w * k} height={11} rx={5.5} fill={C.mat2} /><Rect x={left + (p.floor.x - bx) * k} y={floor - 3} width={p.floor.w * k} height={7} rx={3.5} fill={C.mat} /></>}
        <G transform={`translate(${left - bx * k} ${top - by * k}) scale(${k})`}><Nodes nodes={p.nodes} /></G>
      </Svg></View>}
      {children}
    </View>
  );
}

/** The mistake on the left and the right way on the right, from the same view. */
export const Versus = (p: { id: string; wrong: (c: Look) => Node[]; right: number }) => <Fit>{(width) => <Pair {...p} width={width} />}</Fit>;
function Pair({ id, wrong, right, width }: { id: string; wrong: (c: Look) => Node[]; right: number; width: number }) {
  const c = useLook(); const b = VIEW[id] ?? moveBox(id); const w = (width - 10) / 2; const h = Math.min(190, Math.max(96, (w * b[3]) / b[2]));
  const cell = (nodes: Node[], good: boolean) => (
    <View accessible accessibilityLabel={tr(good ? 'Drawing: do this' : 'Drawing: not this')} style={{ width: w, borderRadius: 20, backgroundColor: good ? C.mint : C.peach, overflow: 'hidden' }}>
      <Svg width={w} height={h} viewBox={b.join(' ')}><Rect x={b[0]} y={-4} width={b[2]} height={14} fill={good ? C.mint3 : C.peach3} /><Nodes nodes={nodes} /></Svg>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', padding: 8 }}><Icon name={good ? 'tick' : 'close'} color={good ? C.good : C.fix} size={18} w={3} /><T s="small" b>{good ? 'Do this' : 'Not this'}</T></View>
    </View>
  );
  return <View style={{ flexDirection: 'row', gap: 10 }}>{cell(wrong(c), false)}{cell(drawMove(id, right, c).nodes, true)}</View>;
}
/** The combo moves across a wide space, so its close-ups are framed on their own. */
const VIEW: Record<string, [number, number, number, number]> = { complex: [-150, -418, 300, 428], 'complex-knees': [-150, -418, 300, 428] };

const BONES: [Joint, Joint][] = [['nose', 'neck'], ['neck', 'lSho'], ['neck', 'rSho'], ['lSho', 'lElb'], ['lElb', 'lWri'], ['rSho', 'rElb'], ['rElb', 'rWri'], ['neck', 'root'], ['root', 'lHip'], ['root', 'rHip'], ['lHip', 'lKne'], ['lKne', 'lAnk'], ['rHip', 'rKne'], ['rKne', 'rAnk']];
const HOT: Record<string, string[]> = { depth: ['Hip', 'Kne'], low: ['Hip', 'Kne'], knees: ['Kne', 'Ank'], lean: ['Sho', 'neck', 'root', 'Hip'], sag: ['Hip', 'root'], pike: ['Hip', 'root'], height: ['Hip', 'root'], hinge: ['neck', 'root', 'Hip'], kneeBend: ['Hip', 'Kne', 'Ank'], stack: ['Sho', 'Elb'], top: ['Sho', 'Elb', 'Wri'], hang: ['Sho', 'Elb', 'Wri'], swing: ['Hip', 'Kne'], raiseHeight: ['Hip', 'Kne'], reset: ['Hip', 'Kne'], sway: ['neck', 'root'], elbow: ['Sho', 'Elb'], curlTop: ['Elb', 'Wri'], curlLow: ['Elb', 'Wri'], close: ['Wri', 'Kne'], tall: ['neck', 'root'], raiseTop: ['Sho', 'Elb', 'Wri'], pressTop: ['Sho', 'Elb', 'Wri'], pressLow: ['Sho', 'Elb', 'Wri'], armTop: ['Sho', 'Elb'], armHigh: ['Sho', 'Elb'], even: ['Sho', 'Elb', 'Wri'], rowTop: ['Sho', 'Elb'], rowLow: ['Sho', 'Elb', 'Wri'], shins: ['Kne', 'Ank'] };
/** Which joint the marker circles on the drawn figure. */
const SPOT: Record<string, string> = { sag: 'Hip', pike: 'Hip', height: 'Hip', depth: 'Hip', low: 'Hip', stack: 'Sho', hinge: 'Hip', kneeBend: 'Kne', lean: 'Sho', elbow: 'Elb', curlTop: 'Wri', curlLow: 'Elb', sway: 'Sho', close: 'Wri', tall: 'Hip', raiseTop: 'Wri', top: 'Sho', hang: 'Elb', raiseHeight: 'Kne', reset: 'Kne', pressTop: 'Wri', pressLow: 'Wri', armTop: 'Elb', armHigh: 'Elb', rowTop: 'Elb', rowLow: 'Elb', shins: 'Kne' };

/** Her own moment: the real picture when there is one, otherwise the figure acting it out. */
export function StillView({ still, form, hot, width, height, tint = 'peach' }: { still: Still; form: FormId; hot?: string; width: number; height?: number; tint?: Tint }) {
  const [gone, setGone] = useState(false); const c = useLook();
  const photo = !!still.file && !gone; const natural = width / still.aspect;
  const drawn = photo ? null : drawStill(still, form, c);
  if (drawn) {
    const h = height ?? Math.min(300, Math.max(width * 0.52, (drawn.box[3] / drawn.box[2]) * width * 0.9)); const [bx, by, bw, bh] = drawn.box; const k = Math.min((width - 24) / bw, (h - 28) / bh); const L = (width - bw * k) / 2 - bx * k; const Y = h - 18 - (by + bh) * k;
    const g = (n: string) => { const l = still.pose[`l${n}` as Joint]; const r = still.pose[`r${n}` as Joint]; const p = l && r ? [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2] : l ?? r; return p ? drawn.map([p[0] * still.aspect, p[1]]) : null; };
    const spot = hot && SPOT[hot] ? drawn.arm?.[SPOT[hot]] ?? g(SPOT[hot]) : null; const [s, a] = [g('Sho'), g('Ank')]; const line = hot === 'sag' || hot === 'pike';
    return (
      <View accessible accessibilityLabel={tr(`Drawing of ${still.caption}`)} style={{ width, height: h, backgroundColor: C[tint], borderRadius: 28, overflow: 'hidden' }}>
        <Svg width={width} height={h}><Circle cx={width / 2} cy={h * 0.5} r={Math.min(h * 0.44, width * 0.34)} fill={C[`${tint}2` as keyof Palette]} /><Path d={`M0 ${h - 30}C${width * 0.3} ${h - 42} ${width * 0.7} ${h - 40} ${width} ${h - 32}V${h}H0Z`} fill={C[`${tint}3` as keyof Palette]} />
          <G transform={`translate(${L} ${Y}) scale(${k})`}><Nodes nodes={drawn.nodes} />
            {line && s && a && <Path d={`M${s[0]} ${s[1]}L${a[0]} ${a[1]}`} stroke="#FFFFFF" strokeWidth={5} strokeDasharray="2 12" strokeLinecap="round" />}
            {spot && <><Circle cx={spot[0]} cy={spot[1]} r={21} fill="none" stroke="#FFFFFF" strokeWidth={5} /><Circle cx={spot[0]} cy={spot[1]} r={6} fill="#FFFFFF" /></>}
          </G></Svg>
      </View>
    );
  }
  const hotSet = hot ? HOT[hot] ?? [] : []; const isHot = (j: Joint) => hotSet.some((n) => j.endsWith(n)); const k = Math.min(1, width / 260); const pts = still.pose; const h = natural;
  return (
    <View accessible accessibilityLabel={tr(`Picture of ${still.caption}`)} style={{ width, height: height ?? h, backgroundColor: C.sky2, borderRadius: 28, overflow: 'hidden' }}>
      {photo && <Image source={{ uri: stillUri(still.file!) }} onError={() => setGone(true)} style={{ width, height: h }} />}
      <Svg width={width} height={h} style={StyleSheet.absoluteFill}>
        {BONES.map(([a, b]) => pts[a] && pts[b] && <Line key={a + b} x1={pts[a]![0] * width} y1={pts[a]![1] * h} x2={pts[b]![0] * width} y2={pts[b]![1] * h} stroke={isHot(a) && isHot(b) ? '#FF7D5C' : '#FFFFFF'} strokeWidth={5 * k} strokeLinecap="round" />)}
        {(Object.keys(pts) as Joint[]).filter((j) => j !== 'root').map((j) => <Circle key={j} cx={pts[j]![0] * width} cy={pts[j]![1] * h} r={(j === 'nose' ? 9 : 5.5) * k} fill={isHot(j) ? '#FF7D5C' : '#FFD978'} />)}
      </Svg>
    </View>
  );
}

/** Hands its real width to what it holds. The window can be wider than the box, so charts and pictures never size themselves from the window. */
export function Fit({ children }: { children: (width: number) => ReactNode }) {
  const [w, setW] = useState(0);
  return <View onLayout={(e) => setW(Math.floor(e.nativeEvent.layout.width))} style={{ alignSelf: 'stretch', minWidth: 0 }}>{w > 0 && children(w)}</View>;
}
/** Hip position through a plank, with the part that broke down in a second color. */
export const HipChart = (p: { trace: number[]; from?: number }) => <Fit>{(width) => <HipLine {...p} width={width} />}</Fit>;
function HipLine({ trace, from, width }: { trace: number[]; from?: number; width: number }) {
  const h = 104; const lo = Math.min(-0.16, ...trace); const hi = Math.max(0.14, ...trace); const x = (i: number) => 4 + (i / Math.max(1, trace.length - 1)) * (width - 8); const y = (v: number) => 6 + ((hi - v) / (hi - lo)) * (h - 12);
  const path = (a: number, b: number) => trace.slice(a, b + 1).map((v, i) => `${i ? 'L' : 'M'}${x(a + i).toFixed(1)} ${y(v).toFixed(1)}`).join(''); const cut = from !== undefined ? Math.min(from, trace.length - 1) : trace.length - 1;
  return (
    <View accessible accessibilityLabel={tr(from !== undefined ? `Chart: hips level until about ${from} seconds` : 'Chart: hips level the whole time')}><Svg width={width} height={h}>
      <Rect x={0} y={y(0.08)} width={width} height={y(-0.02) - y(0.08)} rx={8} fill={C.mint} /><Path d={path(0, cut)} stroke={C.good} strokeWidth={4} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {from !== undefined && <><Path d={path(cut, trace.length - 1)} stroke={C.fix} strokeWidth={5} fill="none" strokeLinejoin="round" strokeLinecap="round" /><Circle cx={x(cut)} cy={y(trace[cut])} r={7} fill={C.fix} stroke={C.card} strokeWidth={3} /></>}
    </Svg></View>
  );
}
/** `minSpan` stops tiny changes from looking like big ones. */
export const Trend = (p: { points: number[]; height?: number; minSpan: number }) => <Fit>{(width) => <TrendLine {...p} width={width} />}</Fit>;
function TrendLine({ points, height = 90, width, minSpan }: { points: number[]; height?: number; width: number; minSpan: number }) {
  const [a0, b0] = [Math.min(...points), Math.max(...points)]; const span = Math.max(b0 - a0, minSpan); const lo = (a0 + b0 - span) / 2; const pad = 9;
  const at = (v: number, i: number) => [pad + (i * (width - pad * 2)) / Math.max(1, points.length - 1), height - pad - ((v - lo) / span) * (height - pad * 2)];
  return (
    <Svg width={width} height={height}>
      {points.slice(1).map((v, i) => { const [a, b] = at(points[i], i); const [c, d] = at(v, i + 1); return <Line key={i} x1={a} y1={b} x2={c} y2={d} stroke={C.primary} strokeWidth={3.5} strokeLinecap="round" />; })}
      {points.map((v, i) => { const [a, b] = at(v, i); const end = i === points.length - 1; return <Circle key={i} cx={a} cy={b} r={end ? 7 : 4} fill={end ? C.coral : C.primary} stroke={C.card} strokeWidth={end ? 3 : 0} />; })}
    </Svg>
  );
}
/** A plain ring for a day's total. Going over simply leaves it full. */
export function Dial({ value, of, label, size, color, track, w = 10, children }: { value: number; of: number; label: string; size: number; color: string; track: string; w?: number; children?: ReactNode }) {
  const r = (size - w) / 2; const round = Math.PI * 2 * r; const part = Math.max(0, Math.min(1, value / Math.max(1, of)));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={tr(label)} accessibilityValue={{ min: 0, max: Math.round(of), now: Math.round(Math.min(value, of)) }} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}><Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={w} fill="none" />{part > 0 && <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" strokeDasharray={`${Math.max(0.5, round * part)} ${round}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}</Svg>
      {children}
    </View>
  );
}
/** The meal on a plate, drawn from its foods. A bowl icon stands in when none of them has a picture. */
export function FoodPic({ ids, size = 64, tint = 'peach' }: { ids: (string | undefined)[]; size?: number; tint?: Tint }) {
  const key = ids.join(); const nodes = useMemo(() => dish(key.split(',')), [key]);
  return <View accessible={false} style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: C[tint], alignItems: 'center', justifyContent: 'center' }}>{nodes ? <Svg width={size - 8} height={size - 8} viewBox="-50 -48 100 100"><Nodes nodes={nodes} /></Svg> : <Icon name="food" color={C.ink} />}</View>;
}
const PAPER = ['#FF7D5C', '#2A50B8', '#FFD978', '#1F9D6B', '#9C86E8', '#FF9EBB'];
/** Paper falling once, for about three seconds. Nothing at all for anyone who has reduced motion on. */
export function Confetti({ height }: { height: number }) {
  const still = useStill(); const [w, setW] = useState(0); const [t, setT] = useState(0);
  useEffect(() => { if (still) return; const from = Date.now(); const id = setInterval(() => { const x = (Date.now() - from) / 1000; setT(x); if (x > 3.4) clearInterval(id); }, 40); return () => clearInterval(id); }, [still]);
  const on = !still && t > 0 && t < 3.4;
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[StyleSheet.absoluteFill, { left: -20, right: -20, pointerEvents: 'none' }]}>
      {on && w > 0 && <Svg width={w} height={height}>{Array.from({ length: 34 }, (_, i) => {
        const wait = (i % 9) * 0.07; const q = t - wait; if (q < 0) return null; const y = -24 + q * (78 + ((i * 37) % 60)) + 18 * q * q; if (y > height + 20) return null;
        const x = ((i * 61) % 100) / 100 * w + Math.sin(q * 3 + i) * 12; return <Rect key={i} x={-4.5} y={-7} width={9} height={i % 3 ? 14 : 9} rx={i % 3 ? 2.5 : 4.5} fill={PAPER[i % PAPER.length]} opacity={Math.min(1, (3.4 - t) / 0.7)} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.round(q * 190 + i * 40)}) scale(${(0.35 + 0.65 * Math.abs(Math.cos(q * 4 + i))).toFixed(2)} 1)`} />; })}</Svg>}
    </View>
  );
}
/** Grows in after a moment, for the day she just finished. */
export function PopIn({ children, wait = 700 }: { children: ReactNode; wait?: number }) {
  const still = useStill(); const [v] = useState(() => new Animated.Value(0));
  useEffect(() => { if (still) { v.setValue(1); return; } v.setValue(0); const a = Animated.sequence([Animated.delay(wait), Animated.spring(v, { toValue: 1, friction: 4, tension: 90, useNativeDriver: Platform.OS !== 'web' })]); a.start(); return () => a.stop(); }, [still, v, wait]);
  return <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: v }] }]}>{children}</Animated.View>;
}
/** A wavy ring that fills as she holds. */
export function Ring({ part, size, children }: { part: number; size: number; children: ReactNode }) {
  const r = size / 2 - 16; const m = size / 2; const wave = (t0: number, t1: number, a: number) => { const n = Math.max(2, Math.ceil((t1 - t0) * 40)); let d = ''; for (let i = 0; i <= n; i++) { const t = t0 + ((t1 - t0) * i) / n; const q = r + a * Math.sin(24 * t); d += `${i ? 'L' : 'M'}${(m + q * Math.sin(t)).toFixed(1)} ${(m - q * Math.cos(t)).toFixed(1)}`; } return d; };
  const full = Math.PI * 2; const p = Math.max(0, Math.min(1, part));
  return (
    <View style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}><Circle cx={m} cy={m} r={r - 16} fill={C.mint2} opacity={0.45} />
        {p < 0.93 && <Path d={wave(full * p + 0.24, full - 0.2, 0)} stroke={C.mint2} strokeWidth={12} fill="none" strokeLinecap="round" />}{p > 0.004 && <Path d={wave(0, full * p, 4)} stroke={C.good} strokeWidth={12} fill="none" strokeLinecap="round" />}</Svg>
      {children}
    </View>
  );
}
export const when = (iso: string) => new Date(iso).toLocaleDateString(getLang() === 'zh' ? 'zh-CN' : undefined, { weekday: 'short', month: 'short', day: 'numeric' });

const toTop = { go: () => {} };
export const onToTop = (f: () => void) => { toTop.go = f; };
export const scrollToTop = () => toTop.go();

const ICONS = {
  today: 'M4 12h3M17 12h3M7 8v8M17 8v8M7 12h10', check: 'M4 7h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4zM15 11l5-3v8l-5-3',
  play: 'M8 5.5v13l10.5-6.5z', progress: 'M4 18l5-6 4 3 7-9M15 6h5v5', coach: 'M4 5h16v11h-9l-4 4v-4H4z', profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 20c1-4 4-5 8-5s7 1 8 5',
  tick: 'M5 12l5 5 9-10', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 6v12M6 12h12', minus: 'M6 12h12', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7', up: 'M5 15l7-7 7 7', food: 'M3.5 12h17a8.5 8.5 0 0 1-17 0zM8.5 20.5h7M9 3.5c-1.3 1.5 1.3 3 0 4.5M14.5 3.5c-1.3 1.5 1.3 3 0 4.5', send: 'M5 12h14M13 6l6 6-6 6',
  voice: 'M4 10v4h4l5 4V6L8 10zM16 9c1.5 2 1.5 4 0 6M19 7c3 3 3 7 0 10', mute: 'M4 10v4h4l5 4V6L8 10zM16 9.5l5 5M21 9.5l-5 5',
  save: 'M12 3.5v11M7.5 10.5l4.5 4.5 4.5-4.5M4.5 15v3.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15', calendar: 'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8.5 3v4M15.5 3v4', bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4', brush: 'M19.5 4.5c-5 1.5-9 5-10.5 8l2.5 2.5c3-1.500 6.500-5.500 8-10.500zM8 13.500c-2.500 0-3.500 2-3.500 3.500 0 1.500-1 2-1.500 2.500 3 1 7.500 0 7.500-3.500',
  rest: 'M12 20s-7.500-4.500-7.500-10A4.300 4.300 0 0 1 12 7.300 4.300 4.300 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z', list: 'M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01', tag: 'M4 5h7l9 9-6.500 6.500L4.500 11.500zM8.200 8.700h.01', idea: 'M9 17c0-2.500-3-3.500-3-7.500a6 6 0 0 1 12 0c0 4-3 5-3 7.500zM10 20.500h4',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4', moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z',
} as const;
export type IconName = keyof typeof ICONS;
export const Icon = ({ name, color, size = 24, w = 2.2 }: { name: keyof typeof ICONS; color: string; size?: number; w?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={ICONS[name]} stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
);
export const Meter = ({ value, of, label, tint = 'mint', color = C.good }: { value: number; of: number; label: string; tint?: Tint; color?: string }) => (
  <View accessibilityRole="progressbar" accessibilityLabel={tr(label)} accessibilityValue={{ min: 0, max: of, now: Math.min(value, of) }} style={{ height: 12, borderRadius: 6, backgroundColor: C[tint], overflow: 'hidden' }}>
    <View style={{ width: `${Math.min(100, (value / of) * 100)}%`, height: 12, borderRadius: 6, backgroundColor: color }} />
  </View>
);
/** Re-renders on a timer. Times are read from the clock, so they stay right after the phone locks. */
export function useNow(every: number, on = true) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!on) return; setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), every); return () => clearInterval(id); }, [every, on]);
  return now;
}
/** Switches between views of one screen. Looks different from Pick, which answers a question. */
export function Seg<K extends string>({ options, value, onChange }: { options: Record<K, string>; value: K; onChange: (v: K) => void }) {
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: C.wash, borderRadius: 26, padding: 4 }}>
      {(Object.keys(options) as K[]).map((k) => (
        <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: k === value }} aria-selected={k === value} onPress={() => onChange(k)} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: k === value ? (getMode() === 'dark' ? C.sky2 : C.card) : 'transparent' }}>
          <T b={k === value} c={k === value ? C.ink : C.soft}>{options[k]}</T>
        </Pressable>
      ))}
    </View>
  );
}
export const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
  <Row style={{ minHeight: 44 }}><T b style={{ flex: 1 }}>{label}</T><Switch accessibilityLabel={tr(label)} value={value} onValueChange={onChange} trackColor={{ true: C.primary, false: C.line }} thumbColor={Platform.OS === 'ios' ? undefined : '#FFFFFF'} {...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : {})} /></Row>
);

/** Switches the whole app between English and Chinese. Each choice is written in its own language. */
export function LangToggle({ ground = C.wash }: { ground?: string }) {
  useStore(); const now = getLang();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Language 语言" style={{ flexDirection: 'row', alignSelf: 'flex-end', backgroundColor: ground, borderRadius: 22, padding: 3 }}>
      {(['en', 'zh'] as const).map((k) => (
        <Pressable key={k} accessibilityRole="radio" accessibilityLabel={k === 'en' ? 'English' : '中文'} accessibilityState={{ checked: now === k }} aria-checked={now === k} onPress={() => update((o) => ({ ...o, lang: k }))} hitSlop={4}
          style={{ minHeight: 38, minWidth: 74, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: now === k ? C.primary : 'transparent' }}>
          <Text style={{ fontSize: 15, ...font(FONT.bold), color: now === k ? C.onPrimary : C.ink }}>{k === 'en' ? 'English' : '中文'}</Text>
        </Pressable>
      ))}
    </View>
  );
}
