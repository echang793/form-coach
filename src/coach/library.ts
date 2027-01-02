import { FormId } from '../engine/types';

export type Equip = 'dumbbells' | 'bands' | 'bench' | 'gym' | 'bar' | 'station';
export type Avoid = 'deepKnee' | 'hinge' | 'overhead' | 'wrists' | 'impact' | 'floor';
export type Pattern = 'squat' | 'lunge' | 'push' | 'pull' | 'hinge' | 'glute' | 'core' | 'overhead' | 'arms' | 'triceps' | 'calf' | 'complex' | 'mobility' | 'cardio';
export type Exercise = {
  id: string; name: string; pattern: Pattern; level: 1 | 2 | 3;
  equip?: Equip[]; loads?: Avoid[]; form?: FormId; timed?: boolean; weighted?: boolean; how: string;
  /** Done on one side and then the other. The number is for each side. */
  sides?: boolean;
};

const x = (id: string, name: string, pattern: Pattern, level: 1 | 2 | 3, how: string, more: Partial<Exercise> = {}): Exercise => ({ id, name, pattern, level, how, ...more });

export const LIBRARY: Exercise[] = [
  x('box-squat', 'Squat to a chair', 'squat', 1, 'Sit back until you lightly touch the chair, then stand. Do not drop onto it.', { form: 'squat' }),
  x('bw-squat', 'Bodyweight squat', 'squat', 1, 'Feet about shoulder width. Sit down between your hips and push the floor away.', { form: 'squat', loads: ['deepKnee'] }),
  x('goblet-squat', 'Goblet squat', 'squat', 2, 'Hold one dumbbell at your chest and squat with your elbows inside your knees.', { form: 'squat', equip: ['dumbbells'], weighted: true, loads: ['deepKnee'] }),
  x('leg-press', 'Leg press', 'squat', 1, 'Lower until your knees reach about a right angle. Keep your hips on the pad.', { equip: ['gym'], weighted: true, loads: ['deepKnee'] }),
  x('leg-extension', 'Leg extension machine', 'squat', 1, 'Straighten your knees smoothly, pause, then lower for two slow counts.', { equip: ['gym'], weighted: true }),
  x('calf-raise', 'Standing calf raise', 'calf', 1, 'Rise onto the balls of your feet, pause, then lower slowly. Rest your fingers on a wall for balance.'),
  x('wall-sit', 'Wall sit', 'squat', 1, 'Back flat on a wall, thighs level, knees right above your ankles. Hold and breathe.', { form: 'wall-sit', timed: true, loads: ['deepKnee'] }),
  x('split-squat-hold', 'Supported split squat', 'lunge', 1, 'Hold a wall or chair. Drop straight down only as far as feels comfortable, then stand back up.', { form: 'lunge', loads: ['deepKnee'], sides: true }),
  x('reverse-lunge', 'Reverse lunge', 'lunge', 2, 'Step back, lower your back knee toward the floor, then push through your front foot.', { form: 'lunge', loads: ['deepKnee'], sides: true }),
  x('db-reverse-lunge', 'Dumbbell reverse lunge', 'lunge', 3, 'Hold a dumbbell in each hand and step back under control.', { form: 'lunge', equip: ['dumbbells'], weighted: true, loads: ['deepKnee'], sides: true }),
  x('bulgarian', 'Bulgarian split squat', 'lunge', 3, 'Rest the top of your back foot on a bench. Drop straight down, then push through your front foot.', { equip: ['bench'], loads: ['deepKnee'], sides: true }),
  x('step-up', 'Low step-up', 'lunge', 1, 'Use a low, sturdy step, such as the bottom stair. Push through the whole foot and lower slowly.', { sides: true }),
  x('wall-pushup', 'Wall push-up', 'push', 1, 'Hands on the wall at chest height. Move your body as one piece.', { loads: ['wrists'] }),
  x('incline-pushup', 'Incline push-up', 'push', 1, 'Hands on a sturdy bench or counter. Lower your chest to the edge.', { loads: ['wrists'] }),
  x('pushup', 'Push-up', 'push', 2, 'Hands just wider than shoulders. Knees down is fine.', { form: 'pushup', loads: ['wrists', 'floor'] }),
  x('tempo-pushup', 'Slow push-up', 'push', 3, 'Take three seconds to lower each push-up.', { form: 'pushup', loads: ['wrists', 'floor'] }),
  x('db-floor-press', 'Dumbbell floor press', 'push', 1, 'Lie down and press the dumbbells up. Let your upper arms touch the floor gently.', { equip: ['dumbbells'], weighted: true, loads: ['floor'] }),
  x('db-bench-press', 'Dumbbell bench press', 'push', 2, 'Lie on a bench and press the dumbbells up over your shoulders. Lower until your elbows are just below the bench.', { equip: ['dumbbells', 'bench'], weighted: true }),
  x('chest-press', 'Chest press machine', 'push', 1, 'Set the handles at mid-chest. Press without shrugging.', { equip: ['gym'], weighted: true }),
  x('db-row', 'One-arm dumbbell row', 'pull', 1, 'Support yourself on a bench or chair with a flat back. Pull your elbow toward your hip.', { form: 'db-row', equip: ['dumbbells'], weighted: true, loads: ['hinge'], sides: true }),
  x('band-row', 'Band row', 'pull', 1, 'Anchor the band at chest height. Pull your elbows back and pause.', { equip: ['bands'] }),
  x('band-pullapart', 'Band pull-apart', 'pull', 1, 'Hold a band in front of you with straight arms and pull it apart until your arms point out to the sides.', { equip: ['bands'] }),
  x('cable-row', 'Seated cable row', 'pull', 1, 'Sit tall. Pull to your ribs without leaning back.', { equip: ['gym'], weighted: true }),
  x('lat-pulldown', 'Lat pulldown', 'pull', 1, 'Pull the bar to your upper chest. Control it on the way up.', { equip: ['gym'], weighted: true, loads: ['overhead'] }),
  x('pullup', 'Pull-up', 'pull', 3, 'Start from a full hang. Pull your elbows to your ribs until your chin clears the bar.', { form: 'pullup', equip: ['bar'], loads: ['overhead'] }),
  x('assisted-pullup', 'Band-assisted pull-up', 'pull', 2, 'Loop a band over the bar and under your knee or foot. Use the same full range.', { form: 'pullup', equip: ['bar', 'bands'], loads: ['overhead'] }),
  x('dead-hang', 'Dead hang', 'pull', 1, 'Hang from the bar with straight arms. Pull your shoulders slightly down, away from your ears.', { equip: ['bar'], timed: true, loads: ['overhead'] }),
  x('foot-pullup', 'Foot-assisted pull-up', 'pull', 2, 'Keep one foot on a sturdy chair under the bar. Push only as much as you need to clear the bar.', { form: 'pullup', equip: ['bar'], loads: ['overhead'] }),
  x('slow-negative', 'Slow pull-up lowering', 'pull', 2, 'Step up on a sturdy chair so your chin is over the bar, then take five seconds to lower to straight arms.', { equip: ['bar'], loads: ['overhead'] }),
  x('prone-y', 'Lying Y raise', 'pull', 1, 'Lie face down and lift your arms in a Y. Keep your neck long.', { loads: ['floor', 'overhead'] }),
  x('towel-row', 'Standing towel pull', 'pull', 1, 'Pull a towel apart hard at chest height for five seconds, then relax. That is one rep.'),
  x('bodyweight-hinge', 'Hip hinge to a wall', 'hinge', 1, 'Stand a foot from a wall. Push your hips back to touch it with soft knees.', { form: 'rdl' }),
  x('rdl', 'Dumbbell Romanian deadlift', 'hinge', 2, 'Keep your back flat and slide the dumbbells down your thighs as your hips go back. Stop when your hips stop moving.', { form: 'rdl', equip: ['dumbbells'], weighted: true, loads: ['hinge'] }),
  x('leg-curl', 'Leg curl machine', 'hinge', 1, 'Curl smoothly and take two seconds to return.', { equip: ['gym'], weighted: true }),
  x('glute-bridge', 'Glute bridge', 'glute', 1, 'Push through your heels until shoulders, hips and knees line up.', { form: 'bridge', loads: ['floor'] }),
  x('short-bridge', 'Short-range glute bridge', 'glute', 1, 'Lift only as high as feels easy and pause.', { loads: ['floor'] }),
  x('single-leg-bridge', 'Single-leg glute bridge', 'glute', 3, 'Keep your hips level as you lift on one leg.', { loads: ['floor'], sides: true }),
  x('hip-thrust', 'Dumbbell hip thrust', 'glute', 2, 'Upper back on a bench, dumbbell on your hips. Pause at the top.', { form: 'hip-thrust', equip: ['dumbbells', 'bench'], weighted: true, loads: ['floor'] }),
  x('side-steps', 'Side steps', 'glute', 1, 'Stay slightly bent and take slow steps to each side. Add a band if you have one.', { sides: true }),
  x('donkey-kick', 'Donkey kick', 'glute', 1, 'On your hands and knees, push one foot up toward the ceiling with your knee bent. Keep your back still.', { loads: ['floor', 'wrists'], sides: true }),
  x('knee-raise', "Captain's chair leg raise", 'core', 2, 'Press your back into the pad. Lift your thighs to level, then lower slowly.', { form: 'kneeRaise', equip: ['station'] }),
  x('straight-leg-raise', "Captain's chair straight-leg raise", 'core', 3, 'Keep your legs long and lift without swinging.', { form: 'kneeRaise', equip: ['station'] }),
  x('dead-bug', 'Dead bug', 'core', 1, 'Press your lower back into the floor as you lower the opposite arm and leg.', { loads: ['floor'], sides: true }),
  x('bird-dog', 'Bird dog', 'core', 1, 'On your hands and knees, reach one arm forward and the opposite leg back. Pause without tipping.', { loads: ['floor', 'wrists'], sides: true }),
  x('crunch', 'Crunch', 'core', 1, 'Curl your shoulders off the floor and bring your ribs toward your hips. Your lower back stays down.', { loads: ['floor'] }),
  x('superman', 'Superman', 'core', 1, 'Lie face down and lift your arms, chest and legs a few inches. Pause, then lower.', { loads: ['floor', 'overhead'] }),
  x('leg-raise', 'Lying leg raise', 'core', 2, 'Press your lower back into the floor and lower your legs slowly. Stop before your back lifts.', { loads: ['floor'] }),
  x('knee-plank', 'Knee plank', 'core', 1, 'Make a straight line from shoulders to knees.', { form: 'plank', timed: true, loads: ['floor'] }),
  x('plank', 'Plank', 'core', 2, 'Make a straight line from shoulders to heels. Stop when your hips drop.', { form: 'plank', timed: true, loads: ['floor'] }),
  x('side-plank', 'Side plank', 'core', 2, 'Stack your shoulder over your elbow. Knees down is fine.', { form: 'side-plank', timed: true, loads: ['floor'], sides: true }),
  x('hollow-hold', 'Hollow hold', 'core', 3, 'Lie on your back, press your lower back down, and hold your shoulders and straight legs just off the floor.', { timed: true, loads: ['floor', 'overhead'] }),
  x('standing-march', 'Slow standing march', 'core', 1, 'Stand tall and lift one knee at a time without swaying.', { sides: true }),
  x('curl', 'Bicep curl', 'arms', 1, 'Pin your elbows to your ribs and lower to straight arms each time.', { form: 'curl', equip: ['dumbbells'], weighted: true }),
  x('band-curl', 'Band curl', 'arms', 1, 'Stand on the band and curl without moving your elbows.', { equip: ['bands'] }),
  x('hammer-curl', 'Hammer curl', 'arms', 1, 'Palms face each other the whole way. Curl without moving your elbows.', { form: 'curl', equip: ['dumbbells'], weighted: true }),
  x('tri-extension', 'Overhead triceps extension', 'triceps', 1, 'Hold one dumbbell overhead with both hands. Bend only your elbows to lower it behind your head.', { equip: ['dumbbells'], weighted: true, loads: ['overhead'] }),
  x('kickback', 'Triceps kickback', 'triceps', 1, 'Lean on a bench or chair with a flat back. Keep your upper arm by your side and straighten your elbow.', { equip: ['dumbbells'], weighted: true, loads: ['hinge'], sides: true }),
  x('pushdown', 'Cable triceps pushdown', 'triceps', 1, 'Pin your elbows to your sides and push the handle down until your arms are straight.', { equip: ['gym'], weighted: true }),
  x('complex', 'Push-up, deadlift, overhead combo', 'complex', 3, 'Use flat-sided dumbbells that cannot roll. Do one push-up on them, step your feet in, stand up with a flat back, then raise the weights overhead.', { form: 'complex', equip: ['dumbbells'], weighted: true, loads: ['wrists', 'floor', 'hinge', 'overhead', 'deepKnee'] }),
  x('complex-knees', 'Combo with knee push-ups', 'complex', 2, 'Use flat-sided dumbbells that cannot roll. Drop to your knees for the push-up, then stand up with a flat back and raise the weights overhead.', { form: 'complex', equip: ['dumbbells'], weighted: true, loads: ['wrists', 'floor', 'hinge', 'overhead', 'deepKnee'] }),
  x('db-press', 'Dumbbell overhead press', 'overhead', 2, 'Press straight up with your ribs down.', { form: 'db-press', equip: ['dumbbells'], weighted: true, loads: ['overhead'] }),
  x('lateral-raise', 'Lateral raise', 'overhead', 1, 'Lift to shoulder height with soft elbows.', { form: 'lateral-raise', equip: ['dumbbells'], weighted: true }),
  x('front-raise', 'Front raise', 'overhead', 1, 'Lift the weights in front of you to shoulder height, then lower slowly.', { equip: ['dumbbells'], weighted: true }),
  x('arm-circles', 'Slow arm circles', 'overhead', 1, 'Make big, slow circles in both directions.', { loads: ['overhead'] }),
  x('hip-flexor', 'Half-kneeling hip stretch', 'mobility', 1, 'Kneel on one knee, tuck your hips under and shift forward gently.', { timed: true, loads: ['floor'], sides: true }),
  x('open-book', 'Open book rotation', 'mobility', 1, 'Lie on your side with your knees bent, then open your top arm behind you and follow it with your eyes.', { loads: ['floor'], sides: true }),
  x('cat-cow', 'Cat-cow', 'mobility', 1, 'Move slowly between rounding and arching.', { loads: ['wrists', 'floor'] }),
  x('ankle-rock', 'Ankle rock', 'mobility', 1, 'Rock your knee over your toes with your heel down.', { sides: true }),
  x('calf-stretch', 'Calf stretch at a wall', 'mobility', 1, 'Press your back heel down with a straight leg.', { timed: true, sides: true }),
  x('chest-opener', 'Doorway chest stretch', 'mobility', 1, 'Rest your forearms on a door frame and lean through gently.', { timed: true }),
  x('child-pose', "Child's pose", 'mobility', 1, 'Sit back on your heels, fold forward and reach your arms along the floor.', { timed: true, loads: ['floor', 'deepKnee'] }),
  x('cobra', 'Cobra stretch', 'mobility', 1, 'Lie face down and press your chest up while your hips stay on the floor.', { loads: ['floor', 'wrists'] }),
  x('down-dog', 'Downward dog', 'mobility', 2, 'From your hands and feet, push your hips up and back into an upside-down V.', { timed: true, loads: ['floor', 'wrists', 'overhead'] }),
  x('forward-fold', 'Seated forward fold', 'mobility', 1, 'Sit with your legs straight and fold forward from your hips. Bend your knees if you need to.', { timed: true, loads: ['floor'] }),
  x('knee-hug', 'Knee to chest', 'mobility', 1, 'Lie on your back and hug one knee toward your chest. The other leg stays long.', { timed: true, loads: ['floor'], sides: true }),
  x('quad-stretch', 'Standing thigh stretch', 'mobility', 1, 'Hold a wall, bend one knee and hold that foot behind you. Keep your knees close together.', { timed: true, sides: true }),
  x('jumping-jack', 'Jumping jacks', 'cardio', 1, 'Jump your feet out as your arms go up. Land softly.', { timed: true, loads: ['impact', 'overhead'] }),
  x('fast-march', 'Fast marching', 'cardio', 1, 'Lift your knees and drive your arms.', { timed: true }),
  x('step-jack', 'Step jacks', 'cardio', 1, 'Step side to side with your arms overhead.', { timed: true, loads: ['overhead'] }),
  x('high-knees', 'High knees', 'cardio', 2, 'Run on the spot with your knees up to hip height. Land softly.', { timed: true, loads: ['impact'] }),
  x('butt-kicks', 'Butt kicks', 'cardio', 1, 'Jog on the spot and bring your heels up toward your glutes.', { timed: true, loads: ['impact'] }),
  x('mountain-climber', 'Mountain climbers', 'cardio', 2, 'From a push-up position, drive one knee toward your chest, then switch. Keep your hips low.', { timed: true, loads: ['wrists', 'floor'] }),
  x('squat-jump', 'Squat jump', 'cardio', 3, 'Sink into a half squat, jump straight up and land softly with bent knees.', { timed: true, loads: ['impact', 'deepKnee'] }),
];
export const byId = (id: string) => LIBRARY.find((e) => e.id === id);
export const forForm = (f: FormId) => LIBRARY.filter((e) => e.form === f);
/** "10 reps", "30 seconds each side" and so on. */
export const amountText = (ex: Exercise | undefined, n: number) => `${n} ${ex?.timed ? 'seconds' : n === 1 ? 'rep' : 'reps'}${ex?.sides ? ' each side' : ''}`;
/** Moves that load the same joint in the same way, so pain in one rests the others. */
const RELATED = [['db-floor-press', 'db-bench-press'], ['leg-press', 'leg-extension', 'squat-jump'], ['tri-extension', 'kickback', 'pushdown'], ['reverse-lunge', 'db-reverse-lunge', 'split-squat-hold', 'bulgarian'], ['high-knees', 'butt-kicks', 'squat-jump', 'jumping-jack'], ['leg-raise', 'hollow-hold'], ['superman', 'cobra'], ['lateral-raise', 'front-raise'], ['plank', 'mountain-climber']];
/** Everything to stop when this exercise hurts: the same movement, its easier version and, for the combo, the parts it is made of. */
export function hurtBy(id: string): string[] {
  const ex = byId(id); const forms: FormId[] = ex?.form === 'complex' ? ['complex', 'pushup', 'rdl'] : ex?.form ? [ex.form] : [];
  const pull = ['pullup', 'assisted-pullup', 'foot-pullup', 'slow-negative', 'dead-hang'];
  const more: Partial<Record<FormId, string[]>> = { pullup: pull, complex: ['db-press', 'incline-pushup'], pushup: ['incline-pushup', 'wall-pushup'], bridge: ['short-bridge', 'single-leg-bridge', 'hip-thrust'], plank: ['side-plank'], squat: ['wall-sit'], 'wall-sit': ['bw-squat', 'goblet-squat', 'leg-press'], 'db-press': ['complex', 'complex-knees'], 'hip-thrust': ['glute-bridge', 'short-bridge', 'single-leg-bridge'] };
  const near = RELATED.filter((g) => g.includes(id)).flat();
  return [...new Set([id, ...near, ...(pull.includes(id) ? pull : []), ...forms.flatMap((f) => [...forForm(f).map((e) => e.id), ...(more[f] ?? [])])])];
}
