# PROTOTYPE: Generation spike (throwaway, never merged)

Answers the wayfinder ticket "Generation spike: CLI drives Claude Code to produce a valid Course"
(xolace-official/skillcast#11).

- `generate.ts` plays the CLI's part. It collects Source files (a simplified take on #17), numbers every
  line, and spawns the user's own `claude -p` with `--json-schema`, `--output-format json`, `--tools ""`,
  `--setting-sources ""`, `--strict-mcp-config`, `--max-budget-usd` and `--system-prompt` (ADR 0001).
  It validates with the accepted Course schema (`course.ts`, copied from `prototype/course-schema`)
  and `checkCourse()`, repairs through `--resume`, and writes metrics per run to `out/runs/`.
- `prompt.ts` holds the Course generation prompt, with the Conversational Listening-script rules from #12.
- `report.ts` builds `report.html`: every run's metrics and failure modes, and a browser for each
  generated Course with its cited Source lines.

Run:

```sh
pnpm exec tsx packages/contracts/PROTOTYPE-generation/generate.ts --dry tdd shadcn   # Source files only, no calls
pnpm exec tsx packages/contracts/PROTOTYPE-generation/generate.ts --runs 2 tdd copywriting
pnpm exec tsx packages/contracts/PROTOTYPE-generation/report.ts && open packages/contracts/PROTOTYPE-generation/report.html
```

Runs use your own `claude` sign-in. On a subscription nothing is billed, but every run counts against
the plan's usage limits. `total_cost_usd` is claude's notional API-price figure.
