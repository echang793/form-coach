// @ts-expect-error The app itself has no Node types.
import { readFileSync } from 'fs';
import { LIBRARY as LIB0 } from '../src/coach/library';
import { EMPTY, parseState } from '../src/coach/state';
import { probe as probe0 } from '../src/ui/figure';
import { drawMove as draw0, movePhase as phase0, repSeconds as secs0 } from '../src/ui/moves';
import { describe, expect, it } from 'vitest';
import { analyzeClip } from '../src/engine/analyze';
import { FORM_LIST } from '../src/engine/forms';
import { synth } from '../src/engine/synth';
import { LIBRARY } from '../src/coach/library';
import { drawMove, drawStill, moveBox, moveKey, movePhase, repSeconds } from '../src/ui/moves';
import { fromStill } from '../src/ui/figure';
import { look, Mode, PALETTES, Skin, SKIN_NAMES } from '../src/ui/theme';

const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

describe.each(['light', 'dark'] as Mode[])('%s mode is readable', (m) => {
  const p = PALETTES[m];
  const grounds = ['bg', 'card', 'wash', 'sky', 'sky3', 'peach', 'peach3', 'mint', 'mint3', 'butter', 'lilac', 'lilac3', 'fixWash'] as const;
  it('main and secondary text on every background', () => { for (const g of grounds) { expect(ratio(p.ink, p[g]), `ink on ${g}`).toBeGreaterThan(7); if (!['peach3', 'mint3', 'lilac3', 'sky3'].includes(g)) expect(ratio(p.soft, p[g]), `soft on ${g}`).toBeGreaterThan(4.5); } });
  it('buttons, links and status colors', () => {
    for (const [a, b] of [['onPrimary', 'primary'], ['onGood', 'good'], ['primary', 'bg'], ['primary', 'card'], ['primary', 'sky'], ['primary', 'butter'], ['primary', 'mint'], ['primary', 'lilac'], ['good', 'mint'], ['good', 'card'], ['fix', 'card'], ['fix', 'bg'], ['fix', 'fixWash'], ['violet', 'lilac']] as const) expect(ratio(p[a], p[b]), `${a} on ${b}`).toBeGreaterThan(4.5);
  });
  it('the figure stands out from every scene', () => {
    for (const skin of Object.keys(SKIN_NAMES) as Skin[]) { for (const fig of ['woman', 'man'] as const) { const l = look(skin, m, fig); for (const g of ['sky', 'sky2', 'mint', 'mint2', 'lilac', 'lilac2', 'peach', 'butter'] as const) expect(ratio(l.leg, p[g]), `leggings on ${g}`).toBeGreaterThan(1.9); } }
  });
});

describe('figure', () => {
  const c = look('pale', 'light');
  it('every exercise draws cleanly through a whole rep', () => {
    for (const f of FORM_LIST) { expect(moveBox(f.id)[2]).toBeGreaterThan(0); for (let t = 0; t < repSeconds(f.id); t += 0.13) { const n = drawMove(f.id, movePhase(f.id, t), c).nodes; expect(n.length).toBeGreaterThan(20); expect(JSON.stringify(n)).not.toMatch(/NaN|null|Infinity/); } expect(moveKey(f.id)).toBeGreaterThanOrEqual(0); }
  });
  it('every exercise in the library has its own picture that draws cleanly', () => {
    for (const e of LIBRARY) { expect(moveBox(e.id)[2], e.id).toBeGreaterThan(0); for (let t = 0; t < repSeconds(e.id); t += 0.17) { const n = drawMove(e.id, movePhase(e.id, t), c).nodes; expect(n.length, e.id).toBeGreaterThan(20); expect(JSON.stringify(n), `${e.id} ${t}`).not.toMatch(/NaN|null|Infinity/); } }
  });
  it('can act out her own side-view clip, facing either way', () => {
    for (const f of ['plank', 'curl', 'rdl', 'pushup'] as const) for (const yaw of [0, 180]) {
      const r = analyzeClip(synth(f, { yaw, range: 0.3, ...(f === 'plank' ? { sag: 0.13 } : {}) }), f); if (!r.ok) throw new Error(`${f} ${r.title}`);
      const d = fromStill(r.stills[0], f, c); expect(d, `${f} ${yaw}`).not.toBeNull(); expect(JSON.stringify(d!.nodes)).not.toMatch(/NaN/);
    }
  });
});

it('the five newer exercises can be redrawn from her clip, from either side', () => {
  const c = look('pale', 'light');
  for (const f of ['db-press', 'lateral-raise', 'side-plank', 'hip-thrust', 'db-row', 'bridge', 'wall-sit'] as const) for (const yaw of [0, 180]) {
    const r = analyzeClip(synth(f, { yaw }), f); if (!r.ok) throw new Error(`${f} ${yaw} ${r.title}`);
    const d = drawStill(r.stills[0], f, c); expect(d, f).not.toBeNull(); expect(JSON.stringify(d)).not.toMatch(/NaN/);
    if (f === 'bridge' || f === 'hip-thrust') { const g = (n: 'lSho' | 'lKne') => d!.map([r.stills[0].pose[n]![0] * r.stills[0].aspect, r.stills[0].pose[n]![1]])[0]; expect(g('lSho'), 'on her back, face up').toBeLessThan(g('lKne')); }
  }
});

describe('the two figures', () => {
  it('move through exactly the same joints in every exercise', () => {
    const her = look('pale', 'light', 'woman'); const him = look('pale', 'light', 'man');
    for (const e of LIB0) for (let t = 0; t < secs0(e.id); t += 0.2) { const at = phase0(e.id, t); probe0.joints = null; draw0(e.id, at, her); const a = JSON.stringify(probe0.joints); probe0.joints = null; draw0(e.id, at, him); expect(JSON.stringify(probe0.joints), e.id).toBe(a); }
  });
  it('the choice is saved, and older data keeps the woman', () => { expect(parseState(JSON.stringify({ ...EMPTY, figure: 'man' })).figure).toBe('man'); const { figure: _, ...old } = EMPTY; expect(parseState(JSON.stringify(old)).figure).toBe('woman'); });
});

it('charts and pictures size themselves from their own box, never from the window', () => {
  for (const f of ['Progress', 'Weight', 'Check', 'Lesson', 'Food', 'Today']) expect(readFileSync(`src/screens/${f}.tsx`, 'utf8'), f).not.toMatch(/useWindowDimensions|Dimensions\.get/);
});
