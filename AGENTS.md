# Notes for coding agents

- Expo SDK 58 app with a local Swift module. It cannot run in Expo Go. Read the SDK 58 docs before changing Expo APIs.
- Do not edit `ios/`. It is generated. Native code lives in `modules/pose-analyzer/ios`.
- `src/engine` is pure TypeScript. Thresholds are in `forms.ts`. Raise `ENGINE_VERSION` when any formula or threshold changes.
- `JOINTS` in `types.ts` must match the joint order in `PoseAnalyzerModule.swift`.
- Never relax a safety rule in `src/coach/chat.ts` or a refusal in `analyze.ts` just to make a clip pass.
- Never make up a judgment the joints cannot support: Apple's tracking has no spine, heel or toe points.
- Run `npm run check` after every change.
