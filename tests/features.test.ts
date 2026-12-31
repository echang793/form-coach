
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from '../server/worker.js';
import { reply, safety } from '../src/coach/chat';
import { holdCue, restCue } from '../src/coach/cues';
import { byId } from '../src/coach/library';
import { askOnline, buildAsk, checkAnswer, facts } from '../src/coach/online';
import { nextSession, routineSession } from '../src/coach/planner';
import { advance, pullupSet, readyToMove, STEPS } from '../src/coach/pullups';
import { recap } from '../src/coach/recap';
import { EMPTY, parseState, Profile, PullStep, State, Workout } from '../src/coach/state';
import { analyzeClip, combine } from '../src/engine/analyze';
import { synth, SynthOptions } from '../src/engine/synth';
import { FormId } from '../src/engine/types';

const profile: Profile = { name: 'Zelda', goal: 'muscle', level: 2, days: 3, minutes: 45, equip: ['dumbbells', 'bar', 'station'], avoid: [], enjoys: [], mains: ['plank', 'pullup', 'kneeRaise', 'curl', 'complex'], tone: 'gentle', units: 'lb' };
const st = (p: Partial<Profile> = {}, s: Partial<State> = {}): State => ({ ...EMPTY, profile: { ...profile, ...p }, ...s });
const at = (d: number, h = 12) => new Date(2026, 11, d, h).toISOString();
const w = (d: number, id: string, reps: number, o: Partial<{ sets: number; weight: number; effort: 'ok' | 'hard'; slot: number }> = {}): Workout => ({ id: `w${d}`, date: at(d), title: 'T', kind: 'strength', slot: o.slot ?? d, minutes: 30, exercises: [{ id, effort: o.effort ?? 'ok', sets: Array.from({ length: o.sets ?? 3 }, () => ({ reps, weight: o.weight ?? 0, done: true })) }] });
const check = (f: FormId, o: SynthOptions, d: number) => { const r = analyzeClip(synth(f, o), f); if (!r.ok) throw new Error(r.title); return combine(f, [r], `a${d}`, at(d)); };
const plan = (step: PullStep, workouts: Workout[] = [], p: Partial<Profile> = {}, s: Partial<State> = {}) => st(p, { pullup: { step, since: at(1, 0) }, workouts, ...s });

describe('pull-up plan', () => {
  it('starts each step gently and builds up', () => {
    expect(pullupSet(plan('hang'))).toMatchObject({ ex: { id: 'dead-hang' }, reps: 15 });
    expect(pullupSet(plan('hang', [w(2, 'dead-hang', 20)]))!.reps).toBe(25);
    expect(pullupSet(plan('lower', [w(2, 'slow-negative', 4, { effort: 'hard' })]))!.reps).toBe(3);
    expect(pullupSet(plan('full', [w(2, 'pullup', 5)]))).toMatchObject({ sets: 4, reps: 3 });
  });
  it('uses a band if she has one, and a chair if not', () => { expect(pullupSet(plan('help'))!.ex.id).toBe('foot-pullup'); expect(pullupSet(plan('help', [], { equip: ['bar', 'bands'] }))!.ex.id).toBe('assisted-pullup'); });
  it('moves up only after two good workouts in this step', () => {
    const go = (l: Workout[]) => readyToMove(plan('lower', l));
    expect(go([w(2, 'slow-negative', 5)])).toBe(false);
    expect(go([w(2, 'slow-negative', 5), w(4, 'slow-negative', 5)])).toBe(true);
    expect(go([w(2, 'slow-negative', 5), w(4, 'slow-negative', 5, { effort: 'hard' })])).toBe(false);
    expect(go([w(2, 'slow-negative', 5), w(4, 'slow-negative', 5, { sets: 2 })])).toBe(false);
    const s = plan('lower', [w(2, 'slow-negative', 5), w(4, 'slow-negative', 5)]); const n = advance(s, 'w4', at(4));
    expect(n.pullup).toMatchObject({ step: 'help', movedBy: 'w4' }); expect(advance(n, 'w5', at(5)).pullup!.step).toBe('help');
  });
  it('walks the whole ladder to full pull-ups and stays there', () => {
    let s = plan('hang'); let d = 2;
    for (let i = 0; i < 40 && s.pullup!.step !== 'full'; i++, d++) { const x = pullupSet(s)!; const l = { ...w(1, x.ex.id, x.reps), id: `x${i}`, date: new Date(2026, 11, 1 + i, 12).toISOString() }; s = advance({ ...s, workouts: [...s.workouts, l] }, l.id, l.date); }
    expect(s.pullup!.step).toBe('full'); expect(s.workouts.length).toBeGreaterThan(8); expect(readyToMove(s)).toBe(false);
  });
  it('is in both full body workouts once, still with legs, and all mains stay covered', () => {
    for (const minutes of [20, 30, 45, 60]) for (const step of STEPS) {
      const day = (slot: number) => nextSession(plan(step, slot ? [w(20, 'x', 1, { slot: slot - 1 })] : [], { minutes }), new Date(2026, 11, 22).getTime());
      for (const x of [day(0), day(1)]) { expect(x.items.filter((i) => i.ex.pattern === 'pull')).toHaveLength(1); expect(x.items.some((i) => ['squat', 'lunge', 'glute'].includes(i.ex.pattern)), `${minutes}`).toBe(true); }
      if (minutes >= 45) { const ids = [...day(0).items, ...day(1).items].map((i) => i.ex.id); for (const id of ['plank', 'knee-raise', 'curl', 'complex']) expect(ids, `${minutes} ${step}`).toContain(id); }
    }
  });
  it('stops if pull-ups hurt, are avoided or there is no bar', () => {
    expect(pullupSet(plan('hang', [], {}, { paused: { pullup: at(1) } }))).toBeNull(); expect(pullupSet(plan('hang', [], { avoid: ['overhead'] }))).toBeNull(); expect(pullupSet(plan('full', [], { equip: [] }))).toBeNull();
  });
});

describe('her own workouts', () => {
  const r = { id: 'r', name: 'Pull day', items: [{ id: 'pullup', sets: 4, reps: 5 }, { id: 'curl', sets: 3, reps: 10 }, { id: 'gone', sets: 1, reps: 1 }] };
  it('keeps her sets and reps, carries her last weight and skips what no longer fits', () => {
    const x = routineSession(st({}, { workouts: [w(3, 'curl', 8, { weight: 15 })] }), r);
    expect(x.items.map((i) => [i.ex.id, i.sets, i.reps, i.weight])).toEqual([['pullup', 4, 5, 0], ['curl', 3, 10, 15]]);
    expect(routineSession(st({ equip: [] }), r).items).toEqual([]); expect(routineSession(st({}, { paused: { pullup: at(1) } }), r).items.map((i) => i.ex.id)).toEqual(['curl']);
  });
  it("doesn't move the plan along", () => { for (const l of [[], [w(3, 'curl', 8, { slot: 4 })]]) { const s = st({}, { workouts: l }); const own = { ...w(5, 'curl', 10), slot: routineSession(s, r).slot }; expect(nextSession({ ...s, workouts: [...l, own] }).slot).toBe(nextSession(s).slot); } });
});

describe('weekly recap', () => {
  const thu = new Date(2026, 11, 31, 9); // last week is Mon 21 to Sun 27
  it('covers only last week, Monday to Sunday', () => {
    const s = st({}, { workouts: [w(20, 'curl', 8, { weight: 10 }), w(21, 'curl', 8, { weight: 15 }), { ...w(27, 'plank', 30), date: at(27, 23) }, w(28, 'curl', 8, { weight: 20 })] });
    const r = recap(s, thu)!; expect(r).toMatchObject({ week: '2026-12-21', sessions: 2, sets: 6, minutes: 60 }); expect(r.bests.map((b) => [b.id, b.value])).toEqual([['curl', 15]]);
  });
  it('says nothing about an empty week', () => expect(recap(st({}, { workouts: [w(10, 'curl', 8)] }), thu)).toBeNull());
  it('names what she fixed and one thing to work on', () => {
    const s = st({}, { workouts: [w(22, 'curl', 8)], analyses: [check('squat', { range: 0 }, 14), check('squat', {}, 23), check('plank', { sag: 0.13 }, 24)] });
    const r = recap(s, thu)!; expect(r.fixed).toEqual(['Squat: depth']); expect(r.focus?.name).toBe('Plank');
  });
});

describe('spoken cues', () => {
  it('speaks each moment once', () => { let b = -5; const heard: string[] = []; for (let t = -4.8; t < 45; t += 0.2) { const c = holdCue(b, t, 40); if (c) heard.push(c); b = t; } expect(heard).toEqual(['Hold', 'Halfway', 'Ten seconds left', 'Target reached']); });
  it('only says the latest after a pause, and little on short holds', () => { expect(holdCue(-1, 50, 40)).toBe('Target reached'); expect(holdCue(1, 9, 15)).toBeNull(); });
  it('counts down rest', () => { expect(restCue(11, 10, '')).toBe('Ten seconds'); expect(restCue(1, 0, 'Pull-up, set 2.')).toBe('Rest is over. Pull-up, set 2.'); expect(restCue(0, -1, '')).toBeNull(); expect(restCue(60, -3, 'x')).toMatch(/over/); });
});

describe('online coach, app side', () => {
  const s = st({}, { online: { on: true, code: 'code-123456' }, workouts: [{ ...w(20, 'curl', 8, { weight: 15 }), notes: 'SECRET NOTE' }], analyses: [check('plank', { sag: 0.13 }, 20)], chat: [{ id: '1', from: 'you', text: 'OLD PRIVATE' }, { id: '2', from: 'you', text: 'shared', online: true }] });
  it('leaves out her name, notes, pictures and earlier offline messages', () => {
    const sent = JSON.stringify(buildAsk('hi', 'basic', s)); for (const no of ['Zelda', 'SECRET', 'OLD PRIVATE', 'stills', 'pose']) expect(sent).not.toContain(no);
    expect(sent).toContain('shared'); expect(facts(s)).toMatch(/Plank.*NEEDS WORK/);
  });
  it('keeps safety messages on the phone', () => { for (const m of ['my knee hurts', 'chest pain', 'I want to hurt myself', 'how do I burn off my dinner', 'I am pregnant', 'how many calories']) expect(safety(m), m).not.toBeNull(); expect(safety('how was my plank')).toBeNull(); expect(reply('my knee hurts', s).text).toBe(safety('my knee hurts')!.text); });
  it('rejects unusable answers', () => { expect(checkAnswer({ text: ' Good. ' })).toBe('Good.'); for (const x of [null, {}, { text: '' }, { text: 5 }, { text: 'Eat 1,400 calories' }, { text: 'x'.repeat(4000) }]) expect(checkAnswer(x)).toBeNull(); });
  it('explains every failure', async () => {
    const a = buildAsk('hi', 'b', s); const f = (status: number, body = '{}') => (async () => new Response(body, { status })) as typeof fetch;
    expect(await askOnline('https://x', a, f(200, '{"text":"Hello"}'))).toEqual({ ok: true, text: 'Hello' });
    for (const [c, r] of [[401, /code/], [429, /limit/], [502, /available/]] as [number, RegExp][]) { const x = await askOnline('https://x', a, f(c)); expect(!x.ok && x.why).toMatch(r); }
    const x = await askOnline('https://x', a, (async () => { throw new Error('offline'); }) as typeof fetch); expect(!x.ok && x.why).toMatch(/reach/);
  });
});

describe('online coach, server side', () => {
  afterEach(() => vi.unstubAllGlobals());
  const env = (o = {}) => { const m = new Map<string, string>(); return { ANTHROPIC_API_KEY: 'k', INVITE_CODES: 'code-123456, short', DAILY_LIMIT: '2', LIMITS: { get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => { m.set(k, v); } }, ...o }; };
  const post = (body: unknown) => new Request('https://c.example', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });
  const ok = { code: 'code-123456', message: 'hi', facts: 'f', basic: 'b', history: [{ from: 'coach', text: 'x' }, { from: 'you', text: 'one' }, { from: 'you', text: 'two' }] };
  const ai = () => { const f = vi.fn(async (_u: string, _i: { body: string }) => new Response(JSON.stringify({ content: [{ type: 'thinking', thinking: 'no' }, { type: 'text', text: 'Hi there' }] }))); vi.stubGlobal('fetch', f); return f; };
  it('answers, hides thinking and sends a valid conversation', async () => {
    const f = ai(); const r = await worker.fetch(post(ok), env()); expect(await r.json()).toEqual({ text: 'Hi there' });
    const sent = JSON.parse(f.mock.calls[0][1].body); expect(sent.messages.map((m: { role: string }) => m.role)).toEqual(['user']); expect(sent.messages[0].content).toMatch(/^one\ntwo\n<facts>/);
  });
  it('turns away strangers, junk and short codes without calling the AI', async () => {
    const f = ai(); const e = env();
    for (const [b, c] of [[{ ...ok, code: 'wrong-code-1' }, 401], [{ ...ok, code: 'short' }, 401], [{ ...ok, code: undefined }, 401], ['nope', 400], ['null', 401], [{ ...ok, message: 'x'.repeat(600) }, 400], ['x'.repeat(30000), 413]] as [unknown, number][]) expect((await worker.fetch(post(b), e)).status).toBe(c);
    expect((await worker.fetch(new Request('https://c.example'), e)).status).toBe(405); expect(f).not.toHaveBeenCalled();
  });
  it('enforces the daily limit', async () => { ai(); const e = env(); const codes = []; for (let i = 0; i < 3; i++) codes.push((await worker.fetch(post(ok), e)).status); expect(codes).toEqual([200, 200, 429]); });
  it('will not run without its key, codes or limit', async () => { ai(); for (const k of ['ANTHROPIC_API_KEY', 'INVITE_CODES', 'LIMITS']) expect((await worker.fetch(post(ok), env({ [k]: undefined }))).status).toBe(500); });
  it('reports an AI failure plainly', async () => { vi.spyOn(console, 'error').mockImplementation(() => {}); vi.stubGlobal('fetch', async () => new Response('secret detail', { status: 529 })); const r = await worker.fetch(post(ok), env()); expect(r.status).toBe(502); expect(await r.text()).not.toContain('secret'); });
});

it('older saves open with the new features off', () => {
  const { pullup: _, routines: __, recapSeen: ___, voice: ____, reminders: _____, online: ______, ...old } = st();
  expect(parseState(JSON.stringify(old))).toMatchObject({ pullup: null, routines: [], voice: true, reminders: null, online: { on: false, code: '' } });
});
it('chat knows about the pull-up plan', () => { expect(reply('how do I get my first pull-up', st()).text).toMatch(/four|hanging/); expect(reply('what is my pull-up plan', plan('lower')).text).toMatch(/lowering/i); expect(byId('dead-hang')).toBeTruthy(); });
