# PROTOTYPE: Listening scripts (throwaway, never merged)

Answers the ticket "What does a Listening script sound like for a Lesson with code?" on the
Skillcast MVP spec map. Lives on `prototype/listening-script` only.

- `lessons.extra.json`: two Lessons written as typed blocks from real Skills (`expo-router`
  route structure, `app-store-preflight` steps 1 to 3). The third Lesson, from the `tdd` Skill,
  is loaded from the Course schema prototype in `fixtures/tdd/`.
- `policies.ts`: three rewrite policies: Conversational, Literal and Hybrid.
- `generate.ts`: writes one script per Lesson and policy through `claude -p --json-schema`
  (no tools) into `out/scripts.json`.
- `voice.ts`: voices a chosen subset with ElevenLabs (voice Matilda) into `out/audio/`, logging
  time, request ids and billed characters in `out/audio.json`.
- `build.ts` + `listen.template.html` → `listen.html`: open it locally (audio is relative).

```sh
pnpm exec tsx packages/contracts/PROTOTYPE-listening-script/generate.ts   # ~50 s, 9 claude -p calls
pnpm exec tsx packages/contracts/PROTOTYPE-listening-script/voice.ts      # ~8.6K ElevenLabs characters
pnpm exec tsx packages/contracts/PROTOTYPE-listening-script/build.ts
open packages/contracts/PROTOTYPE-listening-script/listen.html
```
