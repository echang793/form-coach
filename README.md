# Good Habits

An iPhone app that measures exercise form from one video, plans workouts and tracks progress. It runs on the phone: no account and no video upload. An optional online coach is off unless you set it up (see `server/README.md`).

## Web app

Every push to `main` tests the app and puts it on GitHub Pages (`.github/workflows/web.yml`). To build it yourself, run `npm run web:build`; any host that serves the `dist/` folder over https can run it.

- Videos are measured on the phone with Google's MediaPipe (`modules/pose-analyzer/index.web.ts`) and never uploaded. MediaPipe normally sends usage reports to Google. The page's security policy blocks every outside connection, so none leave.
- On an iPhone, add it to the Home Screen before setting it up. Safari and the Home Screen app keep separate data.
- It opens without a connection after the first visit. The form checker works offline after its first use (about 23 MB).
- The online coach doesn't work in the web app. Workout reminders go through the phone's calendar: Google Calendar opens with the event filled in, and `calendar.html` makes the Apple one, because iPhones only accept calendar files from Safari itself.

**Wrong results.** "This looks wrong" on a form check makes the plan ignore it and shares a text file with joint positions and a note, never video or pictures. To turn one into a test, save it in `tests/real` and run `analyzeClip(report.clips[0], report.form)` (`src/engine/report.ts`).

**Today's changes.** "Not feeling this today?" shortens or eases one day's workout (`todaySession` in `src/coach/planner.ts`). After five full weeks of three or more workouts, the sixth is lighter (`easier.ts`). Workouts made easier on purpose are marked `light` and never lower the next weights. Warm-up moves come from `warmup.ts`, meal ideas from `ideas.ts`, and waist and hips from `measure.ts`.

**Protein** comes from the same USDA list as calories. 76 foods, mostly Chinese dishes, are estimates.

`tests/real` holds joint positions from real exercise videos, so changes to the form rules are checked against real people.

## iPhone app

You need a Mac with Xcode, an iPhone and a cable.

1. Open Terminal, type `bash ` (with the space), drag `install.sh` into the window and press Return.
2. The first run stops for a one-time signing step in Xcode and tells you what to click. Then run it again.
3. On the iPhone, turn on Settings > Privacy & Security > Developer Mode if asked, and trust the developer when prompted.

With a free Apple account, the app stops opening after 7 days. Run `install.sh` again to renew it. Data is kept as long as you install over the existing app and do not delete it.

## What it checks

| Exercise | Best single angle | Checks | Not checked |
|---|---|---|---|
| Plank | Side | Time held, hips sagging (and when it began), hips high, shoulder position | Lower-back arching |
| Pull-up | Front or back diagonal | Height, straight arms at the bottom, swing, lowering speed | Shoulder blades |
| Captain's chair leg raise | Front diagonal | Leg height, full lowering, lowering speed | Lower back on the pad |
| Bicep curl | Side | Body swing, elbow drift, curl height, straight arms, lowering speed | Wrists |
| Push-up, deadlift, overhead combo | Side | Push-up sag and depth, weights close, standing tall, weights fully overhead, leaning back | **Back rounding** |
| Push-up | Side | Depth, sagging, high hips, lowering speed | Elbow flare |
| Squat | Front diagonal | Depth, knee tracking, torso lean, lowering speed | Heel lift, back rounding |
| Reverse lunge | Side | Depth, torso lean, lowering speed (knee tracking needs the front) | Balance |
| Glute bridge | Side | Hip height, pause at the top | Back arching |
| Side plank | Front, facing the phone | Time held, hips sagging or high, shoulder position | Rolling forward or back |
| Dumbbell overhead press | Front diagonal | Leaning back, height, lowering to the shoulders, lowering speed | Lower back, wrists |
| Lateral raise | Front diagonal | Body swing, arm height, lowering speed (even arms needs the front) | Shrugging |
| Dumbbell hip thrust | Side | Hip height, foot position, pause at the top, lowering speed | Back arching. Barbell plates hide the hips |
| One-arm dumbbell row | Side, working arm nearest | Body swing, elbow height, straight arm, hinge, lowering speed | **Back rounding**, twisting |
| Dumbbell Romanian deadlift | Side | Hinge depth, knee bend, lowering speed | **Back rounding** |

Running, yoga and Pilates can be planned and logged, not checked. Machines are in workouts but not checked.

## What has and has not been tested

Tested: the measurement math, rep counting, planner, coach replies, backup format and every screen, using computer-made movement data. Text contrast is checked in both light and dark mode.

**Not tested: the Swift code has not been compiled, and nothing has been measured on a real person or a real iPhone.** The thresholds are starting values and need tuning on real clips, ideally with a trainer. Treat feedback as experimental until then.

## Features

- Form checks from one clip for 16 exercises: plank, side plank, wall sit, pull-up, leg raise, curl, push-up combo, squat, lunge, push-up, glute bridge, hip thrust, Romanian deadlift, overhead press, lateral raise and dumbbell row
- 83 exercises with animated lessons (`src/coach/library.ts`), 11 ready-made workouts (`src/coach/ready.ts`) and a searchable exercise library. Abs, stretches and cardio take turns in the plan. Lifts stay the same so they can get heavier
- Guided workout with rest and plank timers, spoken cues, goals, personal bests and history
- Pull-up plan: hang, lower slowly, pull with help, full pull-ups. Moves up after two good workouts (`src/coach/pullups.ts`)
- Her own workouts, which don't move the app's plan along
- Weekly recap, Monday to Sunday
- Reminders scheduled on the phone, with no push service
- Optional online coach. Safety messages are always answered on the phone and never sent

## Change things

- Thresholds, cues and filming tips: `src/engine/forms.ts`
- Exercises: `src/coach/library.ts`
- Workout rules: `src/coach/planner.ts`
- Coach replies: `src/coach/chat.ts`
- Check everything: `npm run check`

## How the exercises are taught

Every exercise has a lesson: a moving figure, numbered steps, breathing, where to feel it and common mistakes. The figure is built on a rig in `src/ui/figure.ts` that keeps bone lengths fixed. `tests/technique.test.ts` measures the joints in the drawn frames against rules such as "both knees near 90 degrees in a lunge" and "weights stay against the legs in a deadlift".

Technique was checked against:
- NASM exercise library: pull-up, plank, push-up, goblet squat, dumbbell Romanian deadlift
- ACE exercise library: pull-ups, standing dumbbell curl
- NSCA, "The Undervalued Lunge" (Personal Training Quarterly 4.4)
- Cleveland Clinic: lunges and glute bridges
- Sweat and Tom's Guide write-ups of the man maker, for the combo
- O2 Fitness and Motra guides for the captain's chair raise (general fitness sites, not a certifying body)

The remaining exercises follow common coaching practice and have not been checked against a named source. No trainer has reviewed the app. For the exercises added in January 2027, the kickback, overhead triceps extension, bird dog and bench press were compared with the ACE exercise library.

## Chinese

The app is written, saved and tested in English. `src/i18n` turns it into Simplified Chinese when it is shown, so old workouts and form checks switch language too. Fixed phrases are in `zh.json` and phrases with numbers or names in them are in `index.ts`. `tests/i18n.test.ts` fails when new text has no Chinese. The translation has not been reviewed by a native-speaking trainer.

## Food and weight

This part is optional and off unless it is chosen in setup or Profile. `src/coach/body.ts` has the maths: Mifflin-St Jeor for resting use, a quarter of daily use as the largest cut, at most 1% of body weight or 2 lb a week, never under 1,200 (women) or 1,500 (men) calories a day, and goal weights from BMI 18.5 to 30. It is not offered under 18 or after a yes to the health question, and it stops asking for less when logged eating is far too low or weight falls too fast.

`src/food` reads meals typed in English or Chinese. Calories come from USDA FoodData Central (survey foods, 2024, public domain). Entries marked `est` are not in that list and use typical values. Photos are matched on the phone by Google's AIY food model (Apache 2.0, `public/pose/food.tflite`). It can only suggest a dish. On a sample of Food-101 photos it was confident about roughly a third of them, and about five in six of those were right.

Meal plans (`src/coach/mealplan.ts`) combine recipes from `src/food/recipes.json` to land near the calorie target and protein goal. `src/food/limits.ts` lists which foods hold pork, dairy, nuts and so on, and `tests/meals.test.ts` checks that no plan or idea includes something the person leaves out. The lists were written by hand. They are for preferences and a first filter, not a guarantee for allergies, and the app says so. Recipe cooking temperatures follow USDA's safe minimums. Shopping list weights for dry and raw food are estimates.

Daily burn is resting energy (Mifflin-St Jeor), ordinary movement (three choices, or average steps) and planned workouts. After about a month of full logs, `learned` in `src/coach/body.ts` compares what she ate with how her weight changed and moves the estimate half way toward that, within limits. The steps formula and these limits are our own rough choices, tested on simulated people only.

## Backups

Updates never touch saved data. `tests/saved` holds data from past versions and `tests/keep.test.ts` fails, which also stops the release, if a new version would lose any of it or drop an exercise someone may have logged. Add a file there whenever a release saves something new, and never edit or delete an old one. The app also keeps a daily copy on the phone and opens it if the main save can't be read.

Everything lives on one phone, so Today asks for a backup about once a week (`src/coach/backup.ts`). The file holds all history and the form-check pictures, and it restores on another phone. The app's data belongs to its web address, so moving or renaming the site leaves everyone with an empty app until they restore a backup.
