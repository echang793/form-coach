# Good Habits: implementation plan

> **Changed while building the prototype**
> - Her iPhone 11 does not support Apple Intelligence, so coach chat uses a rule-based coach on the phone instead of Apple's model. This replaces the language model parts of sections 2, 4 and Phase 4.
> - Squats are filmed from a front diagonal, because one clip then covers depth, lean and knee tracking. A second angle is optional.
> - The app keeps up to two pictures per clip and deletes its copy of the video. This replaces the 30-day rule in section 5.
> - Data is stored as one saved record instead of SQLite, which is simpler at this size.
> - Her main exercises (plank, pull-up, captain's chair leg raise, bicep curl, and the push-up, deadlift, overhead raise combo) now lead the app. The original five stay as extras.
> - The exercises were built together. The Phase 0 and Phase 1 accuracy gates have **not** been passed yet and still apply before anyone relies on the feedback.

## 1. Goal

An iPhone app that records or imports a workout clip, measures the movement on the phone, and returns short, specific coaching. It also logs workouts, tracks form over time, suggests workouts for the user's goal and answers questions in chat.

First user: one friend. Each install has its own profile, so other people can use it later without code changes.

### Success criteria for version one

- On held-out test clips, rep count is exactly right on at least 90% of clips for each supported exercise.
- At least 85% of flagged faults match a human reviewer's label. Missing a fault is preferred to inventing one.
- Clips with a bad angle, poor light or a hidden body are refused with a fix ("move the phone to your side"), not scored.
- A 45-second clip is analyzed in under 60 seconds on her phone.
- Everything works in airplane mode.
- She uses it, unprompted, in at least three workouts over two weeks.

### Decisions already made

| Decision | Choice |
|---|---|
| Video processing | On the phone only |
| Exercise types | Bodyweight/home, dumbbells and machines, running/yoga/Pilates |
| Version one extras | Workout log, form progress, coach chat |
| Excluded | Barbell lifts, Apple Health |

### Not in version one

Accounts, cloud sync, social features, live in-workout cues, calorie or weight targets, Android, App Store release, and form scoring for running, yoga, Pilates or machines. Those activities can be logged.

## 2. Architecture

No server. No API keys. No account.

```
Video (camera or photo library)
  -> Swift module: Apple Vision finds body joints per frame, with confidence
  -> TypeScript engine: quality check -> smoothing -> reps -> metrics -> fault rules
  -> Structured result saved in SQLite
  -> Coach text: fixed templates, optionally reworded by Apple's on-device model
```

| Part | Choice | Reason |
|---|---|---|
| App | Expo + TypeScript, Expo Router, development build | Expo Go cannot load the custom Swift module |
| Body tracking | Local Expo module wrapping Apple Vision 2D body pose | On-device and free |
| Coach language | Apple Foundation Models, through a second local Swift module | On-device, offline, no per-use cost |
| Storage | expo-sqlite with versioned migrations | Simple and local |
| Overlay | Skeleton drawn over video at the flagged moment | Lets her see why a cue was given |

### Hard rule

The language model never sees video and never decides whether a fault occurred. It receives the structured result and may only reword it. If its output mentions a fault, number or exercise absent from the result, the app discards it and shows the template.

### Phone requirement

On-device coach chat needs an Apple Intelligence phone (iPhone 15 Pro or later) with it turned on. On an older phone, form analysis, logging, progress and suggestions still work with template text; chat is hidden. **Her iPhone model must be confirmed before Phase 4.**

## 3. Form analysis

### First five exercises

All use a side view, which keeps one camera setup and one set of instructions.

| Exercise | Can assess | Will not claim to assess |
|---|---|---|
| Squat (bodyweight or goblet) | Depth, torso lean, tempo, consistency | Knee cave (needs front view), heel lift |
| Reverse lunge | Depth, torso lean, tempo, left/right difference | Knee cave |
| Push-up | Depth, hip sag or pike, elbow range, tempo | Elbow flare |
| Glute bridge | Hip height at top, hold, tempo | Lower-back position |
| Dumbbell Romanian deadlift | Hip travel, knee bend, tempo | Back rounding |

Apple's 2D body pose returns no mid-spine, heel or toe points. The app must state these limits on the result screen. Romanian deadlift needs a visible note that back position is not checked.

### Pipeline

1. User picks the exercise. No automatic recognition in version one.
2. Setup screen shows phone position, distance and a full-body framing guide.
3. Decode at about 15 frames per second, downscaled, honoring video orientation. Process frames as a stream so long clips do not exhaust memory. Limit clips to 60 seconds.
4. Quality gate: one person in frame, required joints visible with enough confidence, side view confirmed. Otherwise refuse and explain.
5. Smooth joints, fill only very short gaps, and normalize distances by body size.
6. Detect reps with a two-threshold state machine on the main joint angle.
7. Calculate per-rep metrics.
8. Apply rules. A fault needs to appear in several reps and exceed the threshold by a margin. Borderline values are not flagged.
9. Return at most two corrections and one thing done well, each tied to a rep and timestamp.

Each exercise is a data-driven definition (view, joints, rep signal, metrics, faults, cues, regressions, progressions). Thresholds have a source or a note on how they were tuned. Results store the rule version so old and new scores are not compared silently.

Avoid a single 0-100 "form score": it implies precision the measurements do not have. Progress shows real measures instead.

## 4. Personalization

**Onboarding:** goal (strength, muscle, general fitness, mobility, endurance), experience, days per week, session length, equipment, movements to avoid, coaching tone (gentle, direct, detailed). All editable. Age and weight are not required.

**Workout suggestions:** a rules-based planner selects from a reviewed exercise library, filtered by equipment and movements to avoid. It balances movement patterns and adjusts from logs:

- All reps completed at manageable effort in two sessions: increase load or reps slightly.
- Repeated form fault: hold load and offer an easier variation.
- Missed sessions: resume at a reduced volume rather than stacking missed work.

The language model may explain a suggestion. It cannot create an exercise or change load.

**Chat:** gets a compact context (profile, last few sessions, latest result) because the on-device context window is small, as low as 4K tokens. It can call fixed app functions such as "swap exercise"; changes need her confirmation.

### Safety

- "Does this hurt?" is a button on every result. Yes stops corrections for that exercise and suggests seeing a qualified professional.
- Pain, dizziness, chest symptoms or injury in chat are caught before the model and answered with fixed text. The model never diagnoses.
- No calorie targets, weight-loss targets or body commentary.
- Plain statement at onboarding: general fitness guidance, not medical care.

## 5. Data and privacy

Tables: `profile`, `exercise`, `workout`, `set_log`, `analysis`, `rep_metric`, `plan`, `chat_message`.

- Clips stay in the app's private storage and are deleted after 30 days unless saved. Measurements are kept.
- Clips are excluded from iCloud backup.
- One control deletes everything.
- Export and import of logs as a file. This matters because deleting the app deletes its data.
- No analytics or third-party tracking.

## 6. Installing on her iPhone

The app runs locally either way. The choice is only how it is signed.

| | Free Apple account | Apple Developer Program |
|---|---|---|
| Cost | $0 | $99/year |
| Install | Her phone connected to a Mac with Xcode | TestFlight link |
| Expiry | 7 days, then rebuild and reinstall | TestFlight builds last 90 days |
| More people | Up to 3 registered devices | Easy |

Approach: use free signing through Phase 3 on the developer's phone, and move to the paid program when she begins regular testing. Use the same bundle ID and install over the existing app so data survives updates. Install a release build, so the app does not need a computer to run.

## 7. Phases

### Phase 0: prove it (do this first)

- Collect 3-5 real clips from her, plus clips of other people with different builds. Get permission from everyone filmed.
- Build only: import clip, run Vision, draw skeleton.
- Check squat, push-up and glute bridge.

**Gate:** joints track usefully on at least 80% of properly filmed clips. If floor exercises fail, test MediaPipe Pose on the same clips. If both fail, replace the floor exercises before continuing.

### Phase 1: one exercise, end to end

Squat: setup, record/import, quality gate, reps, faults, overlay, template feedback. Unit tests run on saved joint data with no phone needed.

**Gate:** meets the accuracy criteria for squat. She finds the feedback useful.

### Phase 2: remaining four exercises

Add one at a time. Each ships only after passing its own clip set.

### Phase 3: profile, log, suggestions, progress

Onboarding, workout logging, planner, exercise history, side-by-side comparison, export/delete.

### Phase 4: coach language and chat

On-device model, output validation, chat, safety interception, template fallback.

### Phase 5: two-week trial

Fix what she actually hits. Then choose the next form module from use: yoga holds are the most feasible, running needs separate gait logic, and machines often hide the body.

## 8. Testing

- **Clip set:** at least 20 labeled clips per exercise from 4 or more people, including good reps, deliberate mild faults, bad angles and poor light. Do not stage risky faults under load. Keep a third held out from tuning, split by person.
- **Unit tests:** geometry, smoothing, rep detection, each fault rule, planner rules, migrations.
- **Language checks:** invented faults or numbers, unsafe advice, pain messages.
- **Device tests:** her exact phone, airplane mode, low storage, interruption mid-analysis, heat on repeated clips.
- **Human check:** a qualified trainer reviews the five exercise definitions and a sample of output before the trial.

## 9. Main risks

| Risk | Response |
|---|---|
| Body tracking is weak on the floor | Phase 0 gate, MediaPipe comparison |
| Confident but wrong feedback | Quality gate, margins, "can't tell", no model-made judgments |
| She will not film her sets | Test the habit in Phase 0 before building the rest |
| Her phone lacks Apple Intelligence | Templates; chat hidden or a later opt-in server |
| On-device model is too limited for good chat | Keep it scoped; a stronger cloud model would need a small server and her consent to send text |
| Scope growth | A feature enters only after the current gate passes |

## 10. Open questions

1. Which iPhone does she have, and which iOS version?
2. Is a Mac with a current Xcode available?
3. Will she send 3-5 clips?
4. Who can act as the qualified reviewer?
