// PROTOTYPE, throwaway (wayfinder #25). Does `claude -p --output-format stream-json --include-partial-messages`
// give usable progress alongside --json-schema? Records every event with a timestamp.
// Run: pnpm exec tsx packages/contracts/PROTOTYPE-cli-experience/stream-probe.ts <tag> <prompt-file>
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { GeneratedCourse } from "../PROTOTYPE-course-split/course";
import { SYSTEM_PROMPT } from "../PROTOTYPE-course-split/prompt";

const [tag, promptFile] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url));
const env = { ...process.env };
delete env.CLAUDECODE;
delete env.CLAUDE_CODE_ENTRYPOINT;
const args = ["-p", "--verbose", "--output-format", "stream-json", "--include-partial-messages", "--json-schema",
	JSON.stringify(z.toJSONSchema(GeneratedCourse, { target: "draft-7" })), "--tools", "", "--setting-sources", "",
	"--strict-mcp-config", "--no-session-persistence", "--max-budget-usd", "5", "--system-prompt", SYSTEM_PROMPT];
const t0 = Date.now();
const p = spawn("claude", args, { cwd: mkdtempSync(join(tmpdir(), "skillcast-probe-")), env, stdio: ["pipe", "pipe", "inherit"] });
let buf = "";
const events: { t: number; e: any }[] = [];
p.stdout.on("data", (d) => {
	buf += d;
	const lines = buf.split("\n");
	buf = lines.pop() ?? "";
	for (const l of lines) if (l.trim()) events.push({ t: Date.now() - t0, e: JSON.parse(l) });
});
p.on("close", (code) => {
	writeFileSync(join(here, "out", `${tag}.events.json`), JSON.stringify(events));
	console.log(tag, "exit", code, "events", events.length, "ms", Date.now() - t0);
});
p.stdin.end(readFileSync(promptFile, "utf8"));
