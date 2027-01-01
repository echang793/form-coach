/** What someone typed into a number box. `value` is null while it can't be used yet, such as "1" on the way to "12" when the least is 5. */
export function typed(text: string, min: number, max: number, whole: boolean): { text: string; value: number | null } {
  let t = text.replace(/[。，,]/g, '.').replace(/[^\d.]/g, ''); const dot = t.indexOf('.');
  t = whole ? t.split('.')[0] : dot < 0 ? t : `${t.slice(0, dot)}.${t.slice(dot + 1).replace(/\./g, '').slice(0, 2)}`;
  const n = Number(t); return { text: t, value: /\d/.test(t) && n >= min && n <= max ? n : null };
}
/** The closest number that is allowed, for when she leaves the box early. */
export const settle = (text: string, min: number, max: number): number | null => (/\d/.test(text) ? Math.max(min, Math.min(max, Number(text))) : null);
