# PROTOTYPE: CLI experience (wayfinder #25)

Throwaway. A scripted walkthrough of `skillcast`, from the picker to "open the app".

    pnpm exec tsx packages/contracts/PROTOTYPE-cli-experience/walkthrough.ts [scenario|all]

- `--progress outline|line|phases`: the three takes on the generation wait. **Outline** won.
- `--speed N`: replay speed (default 12, 1 is real time).

The picker lists the Skills on this machine. Everything after it is scripted, or replayed from
`replay.json`: titles and timings from two real `claude -p --output-format stream-json` runs.

`stream-probe.ts` records a run and `extract.py` turns recordings into `replay.json`. Raw recordings
stay in `out/`, which is ignored, because they embed third-party Skill text.
