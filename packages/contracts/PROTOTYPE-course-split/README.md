# PROTOTYPE: Course split (throwaway, never merged)

Answers the wayfinder ticket "How is a multi-file Skill split into Modules and Lessons?"
(xolace-official/skillcast#10), and tests the teaching policy from "What does a Course teach" (#21).

- `generate.ts` is the generation spike's harness (#11) with the decided repair policy (at most one, as a fresh
  call) and #17's directory links, plus glob links such as `references/rules/metadata/*.md` (a proposed
  amendment to #17: without it, `app-store-preflight`'s 12 rule files never reach the model).
- `prompt.ts` is the spike's prompt with #21's changes: Audience, Orientation, Coverage, emphasis by Skill type,
  and Listening scripts of at least 1,800 characters.
- `split.ts` builds `split.html`: each Course's Module/Lesson tree with reading and listening minutes, a
  Source file × Lesson matrix, the spike-era Course beside it, and every Lesson's blocks and Listening script.

Run:

```sh
pnpm exec tsx packages/contracts/PROTOTYPE-course-split/generate.ts --concurrency 4 app-store-preflight-skills tdd argent-device-interact marketing-psychology
pnpm exec tsx packages/contracts/PROTOTYPE-course-split/split.ts && open packages/contracts/PROTOTYPE-course-split/split.html
```

`out/runs/`, `out/baseline/` (the spike's Courses, copied from its local `out/runs/`) and `split.html` stay local:
the repo is public and they embed third-party Skill text. `out/summary.json` and `out/log.txt` carry the numbers.
