import { describe, expect, it } from 'vitest';
import { reply } from '../src/coach/chat';
import { EMPTY, State } from '../src/coach/state';
import { toZh } from '../src/i18n';
import { settle, typed } from '../src/ui/typed';

describe('typing a number into a stepper', () => {
  it('takes weights with a decimal, in either keyboard', () => {
    expect(typed('25', 0, 999, false)).toEqual({ text: '25', value: 25 });
    expect(typed('12.5', 0, 999, false).value).toBe(12.5); expect(typed('12,5', 0, 999, false).value).toBe(12.5); expect(typed('12.', 0, 999, false)).toEqual({ text: '12.', value: 12 });
    expect(typed('1.2.3', 0, 999, false).text).toBe('1.23'); expect(typed('7.125', 0, 999, false).text).toBe('7.12');
  });
  it('keeps whole numbers whole', () => { expect(typed('8.5', 1, 999, true)).toEqual({ text: '8', value: 8 }); expect(typed('a9b', 1, 999, true).value).toBe(9); });
  it('waits while a number is too small or too big to use', () => { expect(typed('1', 5, 300, true).value).toBe(null); expect(typed('9999', 0, 999, true).value).toBe(null); expect(typed('', 0, 999, true).value).toBe(null); expect(typed('.', 0, 999, false).value).toBe(null); });
  it('lands on the closest allowed number when she leaves early', () => { expect(settle('1', 5, 300)).toBe(5); expect(settle('0', 1, 999)).toBe(1); expect(settle('9999', 0, 999)).toBe(999); expect(settle('', 0, 999)).toBe(null); expect(settle('.', 0, 999)).toBe(null); });
});
describe('words that say where things are', () => {
  const s = { ...EMPTY, profile: { name: '', goal: 'fitness', level: 1, days: 3, minutes: 30, equip: [], avoid: [], enjoys: [], mains: [], tone: 'gentle', units: 'lb' } } as State;
  it('the coach points to Backup by its new place, in both languages', () => { const r = reply('how do I back up my data', s); expect(r.text).toContain('Open Profile, then Backup'); expect(toZh(r.text)).toContain('备份'); expect(toZh(r.text)).not.toMatch(/Tap|Open/); });
  it('number boxes and menu rows have Chinese names', () => { for (const t of ['weight to lift', 'More weight to lift', 'Less weight to lift', 'reps', 'More reps', 'seconds', 'minutes', 'days', 'sets', 'Back to your workout', 'Open Food', 'Log meals in Food to keep this accurate.', '3 workouts a week, 30 minutes each.', 'Goal: 132 lb', 'Last backup: 1月1日']) expect(toZh(t) ?? `missing: ${t}`).toMatch(/[\u4e00-\u9fff]/); });
});
