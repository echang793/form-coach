import { createElement, useEffect, useState } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { addDays, dayKey, daysBetween, fromKey, fromUnit, toUnit } from '../coach/body';
import { Profile } from '../coach/state';
import { getLang, tr } from '../i18n';
import { C, FONT, font, Step, T } from './kit';
import { getMode } from './theme';

/** Dates with the year, since a plan can run into the next one. */
export const longDate = (k: string) => fromKey(k).toLocaleDateString(getLang() === 'zh' ? 'zh-CN' : undefined, { year: 'numeric', month: 'short', day: 'numeric' });
export const shortDate = (k: string) => fromKey(k).toLocaleDateString(getLang() === 'zh' ? 'zh-CN' : undefined, { month: 'short', day: 'numeric' });
export const num = (n: number) => Math.round(n).toLocaleString('en-US');
export const weightText = (kg: number, units: Profile['units'], by = 1) => `${(Math.round(toUnit(kg, units) * by) / by).toFixed(by === 1 ? 0 : 1)} ${units}`;

const box = () => ({ backgroundColor: C.card, borderRadius: 24, paddingHorizontal: 20, minHeight: 56, fontSize: 20, ...font(FONT.bold), color: C.ink }) as const;
/** A number she types. It keeps what she typed while she is still typing, so "14" on the way to "143" is fine. */
export function Num({ value, onChange, label, unit, width = 110, digits = 5, bg }: { value: number | null; onChange: (v: number | null) => void; label: string; unit: string; width?: number; digits?: number; bg?: string }) {
  const [text, setText] = useState(value === null ? '' : String(value));
  useEffect(() => { const now = text === '' ? null : Number(text); if (now !== value && !(Number.isNaN(now) && value === null)) setText(value === null ? '' : String(value)); }, [value]); // eslint-disable-line
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <TextInput accessibilityLabel={tr(label)} value={text} inputMode="decimal" keyboardType="decimal-pad" maxLength={digits} selectTextOnFocus
        onChangeText={(t) => { const clean = t.replace(',', '.').replace(/[^\d.]/g, ''); setText(clean); const n = Number(clean); onChange(clean === '' || Number.isNaN(n) ? null : n); }} style={{ ...box(), ...(bg ? { backgroundColor: bg } : {}), width, textAlign: 'center', paddingHorizontal: 8 }} />
      <T>{unit}</T>
    </View>
  );
}
export function WeightField({ kg, onChange, units, label, bg }: { kg: number | null; onChange: (kg: number | null) => void; units: Profile['units']; label: string; bg?: string }) {
  return <Num bg={bg} label={label} unit={units === 'lb' ? 'pounds' : 'kilograms'} value={kg === null ? null : toUnit(kg, units)} onChange={(v) => onChange(v === null ? null : fromUnit(v, units))} />;
}
export function HeightField({ cm, onChange, units }: { cm: number | null; onChange: (cm: number | null) => void; units: Profile['units'] }) {
  const total = cm === null ? null : Math.round(cm / 2.54); const [ft, setFt] = useState<number | null>(total === null ? null : Math.floor(total / 12)); const [inch, setIn] = useState<number | null>(total === null ? null : total % 12);
  if (units === 'kg') return <Num label="Height" unit="centimeters" value={cm === null ? null : Math.round(cm)} onChange={onChange} />;
  const set = (f: number | null, i: number | null) => { setFt(f); setIn(i); onChange(f === null ? null : (f * 12 + (i ?? 0)) * 2.54); };
  return <View style={{ flexDirection: 'row', gap: 16 }}><Num label="Height, feet" unit="ft" width={70} digits={1} value={ft} onChange={(f) => set(f, inch)} /><Num label="Height, inches" unit="in" width={76} digits={4} value={inch} onChange={(i) => set(ft, i)} /></View>;
}
/** The phone's own date picker on the web. The native build counts in weeks. */
export function DateField({ value, onChange, label }: { value: string; onChange: (k: string) => void; label: string }) {
  const today = dayKey(new Date());
  if (Platform.OS !== 'web') return <Step label={tr(label)} value={Math.max(1, Math.round(daysBetween(today, value || addDays(today, 84)) / 7))} min={1} max={208} unit="weeks" onChange={(w) => onChange(addDays(today, w * 7))} />;
  return createElement('input', { type: 'date', 'aria-label': tr(label), value, min: addDays(today, 1), max: addDays(today, 365 * 4), onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    style: { ...box(), paddingLeft: 20, paddingRight: 20, height: 56, border: 0, boxSizing: 'border-box', width: 230, fontFamily: getLang() === 'zh' ? '-apple-system, sans-serif' : FONT.bold, colorScheme: getMode(), WebkitAppearance: 'none', appearance: 'none' } });
}
