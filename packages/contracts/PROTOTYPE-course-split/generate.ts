// PROTOTYPE — throwaway (wayfinder #10, "How is a multi-file Skill split into Modules and Lessons?").
// The generation spike's harness (#11) with #21's prompt, the decided repair policy (at most one, fresh),
// and #17's directory links plus glob links (`references/rules/metadata/*.md`), so linked rule files arrive.
//
// Run:  pnpm exec tsx packages/contracts/PROTOTYPE-generation/generate.ts [options] <skill>...
//   <skill>          a Skill folder, a name under ~/.claude/skills, or "tdd" (the fixture)
//   --runs N         runs per Skill (default 1)
//   --model M        passed to claude --model (default: whatever the user's claude uses)
//   --repairs R      max repair passes through --resume (default 2)
//   --concurrency C  parallel runs (default 3)
//   --budget USD     --max-budget-usd per call (default 5)
//   --no-line-limit  don't skip Source files over 2,000 lines
//   --repair-mode M  resume (default): repair through --resume. fresh: a new call with --no-session-persistence
//                    carrying the previous Course, so no session transcript is left in ~/.claude/projects
//   --force-repair   treat short Listening scripts as a problem, to exercise the repair path on valid Courses
// Writes out/runs/*.json (metrics + Course) and prints a summary.

import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { type CourseUpload, CourseUpload as CourseUploadSchema, checkCourse, GeneratedCourse, lessonStats } from "./course";
import { repairPrompt, SYSTEM_PROMPT, userPrompt } from "./prompt";

const here = dirname(fileURLToPath(import.meta.url));

// ── args ────────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const opt = (name: string, dflt: string) => {
	const i = argv.indexOf(`--${name}`);
	if (i < 0) return dflt;
	const v = argv[i + 1];
	argv.splice(i, 2);
	return v;
};
const flag = (name: string) => {
	const i = argv.indexOf(`--${name}`);
	if (i >= 0) argv.splice(i, 1);
	return i >= 0;
};
const RUNS = Number(opt("runs", "1"));
const MODEL = opt("model", "");
const REPAIRS = Number(opt("repairs", "1"));
const CONCURRENCY = Number(opt("concurrency", "3"));
const BUDGET = opt("budget", "5");
const LINE_LIMIT = flag("no-line-limit") ? Infinity : 2000;
const REPAIR_MODE = opt("repair-mode", "fresh"); // resume: --resume the session. fresh: new call, no session saved
const FORCE_REPAIR = flag("force-repair"); // after a valid first attempt, demand longer Listening scripts, to exercise repair
const DRY = flag("dry"); // print Source files and prompt size, call nothing
const skills = argv;

// ── Source files (a simplified take on the discovery decision, #17) ─────────
const TEXT_EXT = new Set([".md", ".mdx", ".txt", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".py", ".sh", ".json", ".yaml", ".yml", ".toml"]);
const excluded = (rel: string) => {
	const parts = rel.split(sep);
	return (
		parts.some((p) => p.startsWith(".") && p !== ".." && p !== ".") ||
		parts.includes("agents") ||
		parts.includes("evals") ||
		rel.endsWith(".tmpl") ||
		/^license/i.test(basename(rel))
	);
};
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

type SourceFile = { path: string; text: string; sha256: string; lineCount: number; bytes: number };
function collectSourceFiles(dir: string) {
	const root = resolve(dir);
	// #17: nothing outside the skills/ folder holding the Skill. A symlinked Skill folder (npx skills links
	// ~/.claude/skills/x -> ~/.agents/skills/x) has two such folders: where it is linked and where it lives.
	const skillsRoots = [realpathSync(dirname(root)), dirname(realpathSync(root))];
	const files: SourceFile[] = [];
	const skipped: string[] = [];
	const seen = new Set<string>();
	const queue = ["SKILL.md"];
	while (queue.length) {
		const rel = queue.shift() as string;
		const abs = resolve(root, rel);
		if (!existsSync(abs)) continue;
		const real = realpathSync(abs);
		if (seen.has(real)) continue;
		seen.add(real);
		if (!skillsRoots.some((r) => real.startsWith(r + sep))) {
			skipped.push(`${rel} (outside the skills root)`);
			continue;
		}
		const st = statSync(real);
		const candidates: string[] = [];
		if (st.isDirectory()) {
			// #17: a link to a directory includes the text files directly inside it.
			for (const e of readdirSync(real, { withFileTypes: true })) if (e.isFile()) queue.push(join(rel, e.name));
			continue;
		}
		if (!TEXT_EXT.has(extname(rel)) || excluded(rel)) {
			skipped.push(`${rel} (excluded)`);
			continue;
		}
		const text = readFileSync(real, "utf8");
		const lineCount = text.replace(/\n$/, "").split("\n").length;
		if (lineCount > LINE_LIMIT) {
			skipped.push(`${rel} (${lineCount} lines)`);
			continue;
		}
		files.push({ path: rel, text, sha256: sha(text), lineCount, bytes: Buffer.byteLength(text) });
		for (const m of text.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)) candidates.push(m[1]);
		for (const m of text.matchAll(/`([A-Za-z0-9_./-]+\.[a-z]{1,5})`/g)) candidates.push(m[1]);
		for (const m of text.matchAll(/`([A-Za-z0-9_./-]+\/)`/g)) candidates.push(m[1]);
		// Proposed #17 amendment: a backticked glob (`dir/*.md`) links every file its last segment matches.
		for (const m of text.matchAll(/`([A-Za-z0-9_./-]*\/)?([A-Za-z0-9_.-]*\*[A-Za-z0-9_.*-]*)`/g)) {
			const dirRel = m[1] ?? "";
			const re = new RegExp(`^${m[2].replace(/[.]/g, "\\.").replace(/\*/g, "[^/]*")}$`);
			for (const base of [dirname(rel), "."]) {
				const d = resolve(root, base, dirRel);
				if (!existsSync(d) || !statSync(d).isDirectory()) continue;
				for (const e of readdirSync(d, { withFileTypes: true }))
					if (e.isFile() && re.test(e.name)) queue.push(relative(root, join(d, e.name)));
				break;
			}
		}
		for (const c of candidates) {
			if (/^[a-z]+:/i.test(c) || c.startsWith("/") || c.startsWith("~")) continue;
			for (const base of [dirname(rel), "."]) {
				const r = relative(root, resolve(root, base, c));
				if (!r.startsWith("..") && existsSync(join(root, r))) {
					queue.push(r);
					break;
				}
			}
		}
	}
	return { files, skipped };
}

function resolveSkill(arg: string) {
	if (arg === "tdd") return join(here, "fixtures/tdd");
	if (existsSync(join(arg, "SKILL.md"))) return arg;
	return join(homedir(), ".claude/skills", arg);
}

// ── running claude ──────────────────────────────────────────────────────────
const JSON_SCHEMA = JSON.stringify(z.toJSONSchema(GeneratedCourse, { target: "draft-7" }));
const CLAUDE_VERSION = spawnSync("claude", ["--version"], { encoding: "utf8" }).stdout.trim();

// Mimic a plain terminal: drop only the markers of the Claude Code session this spike was started from.
const env = { ...process.env };
delete env.CLAUDECODE;
delete env.CLAUDE_CODE_ENTRYPOINT;

type Call = {
	wallMs: number;
	exitCode: number | null;
	timedOut: boolean;
	res: any;
	stderr: string;
	rawTail?: string;
};
function claude(prompt: string, cwd: string, resume?: string, persist = true): Promise<Call> {
	const args = [
		"-p",
		"--output-format",
		"json",
		"--json-schema",
		JSON_SCHEMA,
		"--tools",
		"",
		"--setting-sources",
		"",
		"--strict-mcp-config",
		"--max-budget-usd",
		BUDGET,
		"--system-prompt",
		SYSTEM_PROMPT,
	];
	if (MODEL) args.push("--model", MODEL);
	if (resume) args.push("--resume", resume);
	if (!persist) args.push("--no-session-persistence");
	return new Promise((done) => {
		const t0 = Date.now();
		const p = spawn("claude", args, { cwd, env, stdio: ["pipe", "pipe", "pipe"] });
		let out = "";
		let err = "";
		let timedOut = false;
		const timer = setTimeout(() => {
			timedOut = true;
			p.kill("SIGTERM");
		}, 20 * 60_000);
		p.stdout.on("data", (d) => (out += d));
		p.stderr.on("data", (d) => (err += d));
		p.on("close", (exitCode) => {
			clearTimeout(timer);
			let res: any = null;
			try {
				res = JSON.parse(out);
			} catch {}
			done({ wallMs: Date.now() - t0, exitCode, timedOut, res, stderr: err.slice(-2000), rawTail: res ? undefined : out.slice(-2000) });
		});
		p.stdin.end(prompt);
	});
}

// ── one run ─────────────────────────────────────────────────────────────────
function validate(course: unknown, manifest: CourseUpload["skill"]) {
	const parsed = GeneratedCourse.safeParse(course);
	if (!parsed.success)
		return {
			stage: "zod" as const,
			problems: parsed.error.issues.slice(0, 40).map((i) => `${i.path.join(".")}: ${i.message}`),
			warnings: [] as string[],
		};
	const upload: CourseUpload = {
		schemaVersion: 1,
		skill: manifest,
		generator: {
			provider: "claude-code",
			providerVersion: CLAUDE_VERSION.split(" ")[0],
			model: MODEL || "default",
			cliVersion: "0.0.0-prototype",
			generatedAt: new Date().toISOString(),
		},
		course: parsed.data,
	};
	CourseUploadSchema.parse(upload);
	const findings = checkCourse(upload);
	return {
		stage: "checks" as const,
		problems: findings.filter((f) => f.level === "error").map((f) => `${f.where}: ${f.message}`),
		warnings: findings.filter((f) => f.level === "warning").map((f) => `${f.where}: ${f.message}`),
	};
}

const summarizeCall = (c: Call) => {
	const r = c.res ?? {};
	return {
		wallMs: c.wallMs,
		exitCode: c.exitCode,
		timedOut: c.timedOut,
		subtype: r.subtype ?? null,
		isError: r.is_error ?? null,
		numTurns: r.num_turns ?? null,
		durationApiMs: r.duration_api_ms ?? null,
		costUsd: r.total_cost_usd ?? null,
		usage: r.usage
			? {
					input: r.usage.input_tokens,
					cacheWrite: r.usage.cache_creation_input_tokens,
					cacheRead: r.usage.cache_read_input_tokens,
					output: r.usage.output_tokens,
				}
			: null,
		models: r.modelUsage ? Object.keys(r.modelUsage) : null,
		hasStructuredOutput: r.structured_output != null,
		resultText: typeof r.result === "string" ? r.result.slice(0, 500) : null,
		errors: r.errors ?? null,
		stderr: c.stderr || null,
		rawTail: c.rawTail ?? null,
	};
};

async function runOne(skillArg: string, i: number) {
	const dir = resolveSkill(skillArg);
	const { files, skipped } = collectSourceFiles(dir);
	const skillMd = files.find((f) => f.path === "SKILL.md")?.text ?? "";
	const front = (k: string) => skillMd.match(new RegExp(`^${k}:\\s*(.*)$`, "m"))?.[1]?.replace(/^["']|["']$/g, "") ?? "";
	const name = front("name") || basename(dir);
	const manifest: CourseUpload["skill"] = {
		name,
		description: front("description"),
		contentHash: sha(
			files
				.map((f) => `${f.path}\0${f.sha256}`)
				.sort()
				.join("\n"),
		),
		sourceFiles: files.map(({ path, sha256, lineCount, bytes }) => ({ path, sha256, lineCount, bytes })),
	};
	const prompt = userPrompt(manifest, files);
	if (DRY) {
		console.log(`${name}: ${files.length} files, ${prompt.length} prompt chars\n  ${files.map((f) => `${f.path} (${f.lineCount})`).join("\n  ")}${skipped.length ? `\n  skipped: ${skipped.join(", ")}` : ""}`);
		return null as never;
	}
	const tag = `${basename(dir)}.${MODEL || "default"}${FORCE_REPAIR ? `.fix-${REPAIR_MODE}` : ""}.${i + 1}`;
	const cwd = mkdtempSync(join(tmpdir(), "skillcast-gen-")); // empty: no project CLAUDE.md; --resume needs the same cwd
	const attempts: any[] = [];
	let course: unknown = null;
	let verdict: ReturnType<typeof validate> | null = null;
	let session: string | undefined;

	for (let a = 0; a <= REPAIRS; a++) {
		const problemsIn = verdict?.problems ?? [];
		const call =
			a === 0
				? await claude(prompt, cwd, undefined, REPAIR_MODE === "resume")
				: REPAIR_MODE === "resume"
					? await claude(repairPrompt(problemsIn), cwd, session)
					: await claude(`${prompt}\n\nYou returned this Course before:\n${JSON.stringify(course)}\n\n${repairPrompt(problemsIn)}`, cwd, undefined, false);
		session = call.res?.session_id ?? session;
		const got = call.res?.structured_output ?? null;
		const attempt: any = { kind: a === 0 ? "generate" : `repair-${REPAIR_MODE}`, ...summarizeCall(call) };
		if (got) {
			const before = course as any;
			course = got;
			verdict = validate(got, manifest);
			if (before && a > 0) {
				const ids = (c: any) => [...c.rules.map((r: any) => `r:${r.id}`), ...c.modules.flatMap((m: any) => m.lessons.map((l: any) => `l:${l.id}`))];
				const prev = new Set(ids(before));
				const now = ids(got);
				attempt.idsKept = `${now.filter((x) => prev.has(x)).length}/${prev.size}`;
			}
			if (FORCE_REPAIR && a === 0 && verdict.problems.length === 0) {
				const ls = (got as any).modules.flatMap((m: any) => m.lessons);
				const short = ls.filter((l: any) => l.listeningScript.sections.join("").length < 1800);
				const pick = short.length ? short : [ls[0]];
				verdict = {
					...verdict,
					problems: pick.map((l: any) => `lesson ${l.id} listening script: ${l.listeningScript.sections.join("").length} characters; it must be 1,800 to 2,600`),
				};
				attempt.forced = true;
			}
			attempt.validation = { stage: verdict.stage, problems: verdict.problems };
		} else {
			attempt.validation = { stage: "no-output", problems: [] };
		}
		attempts.push(attempt);
		console.log(
			`  ${tag} ${attempt.kind}: ${(call.wallMs / 1000).toFixed(0)} s, ${attempt.subtype}, out ${attempt.usage?.output ?? "?"} tok, $${attempt.costUsd?.toFixed?.(2) ?? "?"}, ${got ? `${verdict?.stage} problems ${verdict?.problems.length}` : "NO structured_output"}`,
		);
		if (!got || verdict?.problems.length === 0) break;
	}

	const ok = verdict?.problems.length === 0;
	const parsed = ok ? GeneratedCourse.parse(course) : null;
	const lessons = parsed ? parsed.modules.flatMap((m) => m.lessons) : [];
	const listen = lessons.map((l) => lessonStats(l).listeningChars).sort((x, y) => x - y);
	const result = {
		tag,
		skill: name,
		dir,
		claudeVersion: CLAUDE_VERSION,
		model: MODEL || "default",
		ok,
		repairsUsed: attempts.length - 1,
		source: {
			files: files.length,
			chars: files.reduce((n, f) => n + f.text.length, 0),
			lines: files.reduce((n, f) => n + f.lineCount, 0),
			promptChars: prompt.length,
			skipped,
		},
		totals: {
			wallMs: attempts.reduce((n, x) => n + x.wallMs, 0),
			costUsd: attempts.reduce((n, x) => n + (x.costUsd ?? 0), 0),
			outputTokens: attempts.reduce((n, x) => n + (x.usage?.output ?? 0), 0),
		},
		course: parsed
			? {
					skillType: parsed.skillType,
					modules: parsed.modules.length,
					lessons: lessons.length,
					rules: parsed.rules.length,
					blocks: lessons.reduce((n, l) => n + l.blocks.length, 0),
					codeBlocks: lessons.reduce((n, l) => n + l.blocks.filter((b) => b.kind === "code").length, 0),
					listeningChars: { min: listen[0], median: listen[Math.floor(listen.length / 2)], max: listen.at(-1) },
					listeningSections: lessons.reduce((n, l) => n + l.listeningScript.sections.length, 0),
					jsonChars: JSON.stringify(parsed).length,
					warnings: verdict?.warnings ?? [],
				}
			: null,
		finalProblems: verdict?.problems ?? null,
		attempts,
		generated: course,
	};
	mkdirSync(join(here, "out/runs"), { recursive: true });
	writeFileSync(join(here, "out/runs", `${tag}.json`), JSON.stringify(result, null, 2));
	return result;
}

// ── main ────────────────────────────────────────────────────────────────────
async function main() {
	if (!skills.length) throw new Error("name at least one Skill");
	console.log(`${CLAUDE_VERSION}; model ${MODEL || "default"}; schema ${JSON_SCHEMA.length} chars; system prompt ${SYSTEM_PROMPT.length} chars`);
	const jobs = skills.flatMap((s) => Array.from({ length: RUNS }, (_, i) => () => runOne(s, i)));
	const results: Awaited<ReturnType<typeof runOne>>[] = [];
	let next = 0;
	await Promise.all(
		Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, async () => {
			while (next < jobs.length) {
				const job = jobs[next++];
				try {
					const r = await job();
					if (r) results.push(r);
				} catch (e) {
					console.error("run crashed:", e);
				}
			}
		}),
	);
	if (DRY) return;
	const rows = results.map((r) => ({
		run: r.tag,
		ok: r.ok,
		repairs: r.repairsUsed,
		srcK: (r.source.chars / 1000).toFixed(1),
		files: r.source.files,
		min: (r.totals.wallMs / 60000).toFixed(1),
		outTok: r.totals.outputTokens,
		usd: r.totals.costUsd.toFixed(2),
		type: r.course?.skillType ?? "-",
		"M/L/R": r.course ? `${r.course.modules}/${r.course.lessons}/${r.course.rules}` : "-",
		listen: r.course ? `${r.course.listeningChars.min}-${r.course.listeningChars.max}` : "-",
	}));
	console.table(rows);
	const summaryPath = join(here, "out/summary.json");
	let prev: any[] = [];
	try {
		prev = JSON.parse(readFileSync(summaryPath, "utf8"));
	} catch {}
	writeFileSync(summaryPath, JSON.stringify([...prev.filter((p) => !rows.some((r) => r.run === p.run)), ...rows], null, 2));
}

main();
