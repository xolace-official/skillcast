// PROTOTYPE, throwaway (wayfinder #25, "CLI experience: picker, estimate, progress and errors").
// A scripted walkthrough: a real picker over this machine's Skills, then recorded runs replayed. No model
// call, no network, nothing written.
//   pnpm exec tsx packages/contracts/PROTOTYPE-cli-experience/walkthrough.ts [scenario|all]
//     --progress outline|line|phases   three takes on the generation wait (default outline)
//     --speed N                        replay speed (default 12; 1 is real time)
import { existsSync, globSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { emitKeypressEvents } from "node:readline";
import { fileURLToPath } from "node:url";

const argv = process.argv.slice(2);
const opt = (n: string, d: string) => { const i = argv.indexOf(`--${n}`); return i < 0 ? d : argv.splice(i, 2)[1]; };
const SPEED = Number(opt("speed", "12"));
const PROGRESS = opt("progress", "outline");
const tty = Boolean(process.stdout.isTTY && process.stdin.isTTY);
const here = dirname(fileURLToPath(import.meta.url));
const replay = JSON.parse(readFileSync(join(here, "replay.json"), "utf8"));

const c = (n: number) => (s: string) => (tty ? `\x1b[${n}m${s}\x1b[0m` : s);
const [bold, dim, red, green, yellow, cyan] = [1, 2, 31, 32, 33, 36].map(c);
const say = (s = "") => console.log(s);
const wait = (ms: number) => new Promise((r) => setTimeout(r, tty ? ms : 0));
const cols = () => process.stdout.columns ?? 80;
const fit = (s: string, n = cols() - 1) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const SPIN = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏";
let live = 0;
const clear = () => { if (tty && live) process.stdout.write(`\x1b[${live}A\x1b[J`); live = 0; };
const draw = (ls: string[]) => { if (!tty) return; clear(); process.stdout.write(`${ls.join("\n")}\n`); live = ls.length; };
const spin = async (label: string, ms: number, done?: string) => {
	const t = Date.now();
	while (tty && Date.now() - t < ms) { draw([`${cyan(SPIN[Math.floor(Date.now() / 80) % 10])} ${label}`]); await wait(80); }
	clear();
	if (done) say(`${green("✓")} ${done}`);
};
const ask = async (q: string, scripted: string) => {
	if (!tty) { say(`${q} (y/N) ${scripted}`); return scripted === "y"; }
	const rl = createInterface({ input: process.stdin, output: process.stdout });
	const a = await rl.question(`${bold(q)} ${dim("(y/N)")} `);
	rl.close();
	return /^y/i.test(a);
};
const exit = (n: number) => say(dim(`[exit ${n}]`));

// ── picker ──────────────────────────────────────────────────────────────────
type Row = { name: string; from: string; description: string };
function discover(): Row[] {
	const H = homedir();
	const by = new Map<string, Row & { agents: Set<string>; where: string }>();
	const add = (dir: string, where: string, agent: string, plugin?: string) => {
		const f = join(dir, "SKILL.md");
		if (!existsSync(f)) return;
		const real = realpathSync(f);
		const had = by.get(real);
		if (had) { had.agents.add(agent); return; }
		const t = readFileSync(f, "utf8").slice(0, 4000);
		const get = (k: string) => t.match(new RegExp(`^${k}:[ \\t]*[>|]?-?[ \\t]*\\n?[ \\t]*(.*)$`, "m"))?.[1]?.replace(/^["']|["']$/g, "") ?? "";
		const n = get("name") || basename(dir);
		by.set(real, { name: plugin ? `${plugin}:${n}` : n, description: get("description"), agents: new Set([agent]), where, from: "" });
	};
	for (const d of globSync(join(process.cwd(), ".claude/skills/*"))) add(d, "this project", "Claude Code");
	for (const d of globSync(join(process.cwd(), ".agents/skills/*"))) add(d, "this project", "Codex");
	for (const d of globSync(join(H, ".claude/skills/*"))) add(d, "personal", "Claude Code");
	for (const d of [...globSync(join(H, ".agents/skills/*")), ...globSync(join(H, ".codex/skills/*"))]) add(d, "personal", "Codex");
	try {
		const p = JSON.parse(readFileSync(join(H, ".claude/plugins/installed_plugins.json"), "utf8")).plugins;
		for (const [id, v] of Object.entries<any>(p)) for (const i of [v].flat())
			for (const f of globSync(join(i.installPath, "skills/**/SKILL.md"))) add(dirname(f), "plugin", "Claude Code", id.split("@")[0]);
	} catch {}
	return [...by.values()].map((r) => ({ ...r, from: `${r.where} · ${[...r.agents].join(" + ")}` }));
}
async function picker(): Promise<string | null> {
	const all = discover();
	let q = "", at = 0;
	const list = () => {
		const w = q.toLowerCase().split(/\s+/).filter(Boolean);
		const hit = all.filter((r) => w.every((x) => `${r.name} ${r.from} ${r.description}`.toLowerCase().includes(x)));
		return w.length ? hit.sort((a, b) => Number(b.name.toLowerCase().includes(w[0])) - Number(a.name.toLowerCase().includes(w[0]))) : hit;
	};
	const frame = () => {
		const rows = list(), h = Math.max(4, Math.min(10, (process.stdout.rows ?? 24) - 8));
		at = Math.max(0, Math.min(at, rows.length - 1));
		const top = Math.max(0, Math.min(at - Math.floor(h / 2), rows.length - h));
		const nw = Math.min(38, Math.floor(cols() * 0.5));
		const body = rows.slice(top, top + h).map((r, i) => {
			const on = top + i === at, n = fit(r.name, nw).padEnd(nw);
			return `${on ? cyan("❯") : " "} ${on ? bold(n) : n} ${dim(fit(r.from, cols() - nw - 5))}`;
		});
		return [`${bold("Which Skill do you want to learn?")} ${dim(`${rows.length} of ${all.length}`)}`, `${cyan("›")} ${q || dim("type to filter")}`, "",
			...(body.length ? body : [dim("  No Skill matches. You can also run: skillcast <path>")]), "",
			dim(fit(rows[at]?.description || " ", cols() - 1)), dim("↑↓ move · enter choose · esc quit")];
	};
	if (!tty) { say(frame().join("\n")); say("[picks tdd]"); return "tdd"; }
	emitKeypressEvents(process.stdin);
	process.stdin.setRawMode(true); process.stdin.resume();
	draw(frame());
	return new Promise((done) => {
		const end = (v: string | null) => { process.stdin.off("keypress", on); process.stdin.setRawMode(false); process.stdin.pause(); clear(); done(v); };
		const on = (s: string, k: any) => {
			if (k.name === "escape" || (k.ctrl && k.name === "c")) return end(null);
			if (k.name === "return") { const r = list()[at]; if (r) end(r.name); return; }
			if (k.name === "up") at--; else if (k.name === "down") at++;
			else if (k.name === "backspace") { q = q.slice(0, -1); at = 0; }
			else if (s && !k.ctrl && !k.meta && s >= " ") { q += s; at = 0; }
			draw(frame());
		};
		process.stdin.on("keypress", on);
	});
}

// ── the wait ────────────────────────────────────────────────────────────────
const mmss = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
async function generate(run: "tdd" | "shadcn", estimate: string, o: { failAt?: number; redraftAt?: number; mode?: string } = {}) {
	const steps: any[] = replay[run], mode = o.mode ?? PROGRESS, t0 = Date.now(), last = steps.at(-1).t;
	let i = 0, rules = 0, lessons = 0, now = "", module = "", redrafted = false;
	const total = steps.filter((s) => s.kind === "rule").length;
	for (;;) {
		const t = tty ? (Date.now() - t0) * SPEED : (steps[i]?.t ?? last);
		while (i < steps.length && steps[i].t <= t) {
			const s = steps[i++];
			if (s.kind === "rule") rules++;
			if (s.kind === "course" && mode === "outline") { clear(); say(`  ${bold(s.title)}`); }
			if (s.kind === "module") { module = s.title; if (mode === "outline") { clear(); if (!lessons) say(dim(`  ${rules} Rules`)); say(`\n  ${bold(s.title)}`); } }
			if (s.kind === "lesson") { lessons++; now = s.title; if (mode === "outline") { clear(); say(`    ${String(lessons).padStart(2)}  ${s.title}`); } }
		}
		if (o.redraftAt && !redrafted && t >= o.redraftAt) {
			clear(); say(yellow("  The first draft didn't fit the Course format. Writing it again, so this will take longer."));
			redrafted = true; i = 0; rules = 0; lessons = 0; now = "";
			o.redraftAt = undefined; if (!tty) continue;
			return generate(run, estimate, { mode });
		}
		if (o.failAt && t >= o.failAt) { clear(); return { ms: t, lessons, rules }; }
		if (i >= steps.length) break;
		const time = dim(`${mmss(t)} · usually ${estimate}`), sp = cyan(SPIN[Math.floor(Date.now() / 80) % 10]);
		const doing = lessons ? `Writing Lesson ${lessons}` : rules ? `Finding the Rules (${rules})` : "Reading the Skill";
		if (mode === "outline") draw(["", `${sp} ${doing}  ${time}`]);
		if (mode === "line") draw([`${sp} ${doing}${now ? `: ${fit(now, Math.max(10, cols() - 55))}` : ""}  ${time}`]);
		if (mode === "phases") draw([
			`${rules ? green("✓") : sp} Read the Skill`,
			`${lessons ? green("✓") : rules ? sp : dim("·")} Find the Rules  ${rules ? dim(String(rules)) : ""}`,
			`${lessons ? sp : dim("·")} Write the Lessons  ${lessons ? dim(`${lessons} so far, in "${fit(module, 40)}"`) : ""}`,
			`${dim("·")} Check and send to your Library`, "", `  ${time}`]);
		await wait(80);
	}
	clear();
	if (mode === "outline") say();
	return { ms: last, lessons, rules: total };
}

// ── pieces shared by scenarios ──────────────────────────────────────────────
const TDD = ["Behavior tests versus implementation tests", "Choosing the seam to test at", "Anti-patterns: coupled and tautological tests", "When to mock, and when not to", "The red → green loop in vertical slices"];
const SHADCN = ["Semantic colors and variants", "Spacing and class utilities", "Theming with CSS variables", "Building forms with Field", "Composing compound components", "Icons", "Base versus Radix", "Projects, presets and registries", "Updating components without losing edits"];
const topics = (t: string[]) => { for (const x of t) say(`  • ${x}`); };
const summary = (t: string[], files: string, est: string, usage = "on your Claude Team plan") => {
	say(); say("The Course will cover:"); topics(t); say();
	say(dim(`${files} · usually ${est} · ${usage}`)); say(dim("Ctrl-C stops it. Nothing is sent until the Course is finished.")); say();
};
const handoff = (r: { ms: number; lessons: number; rules: number }, title: string, listen: number, verb = "is in your Library") => {
	say(`${green("✓")} ${bold(title)} ${verb}`);
	say(dim(`  ${r.lessons} Lessons · ${r.rules} Rules · about ${listen} min of listening · made in ${mmss(r.ms)}`));
	say(); say("Open Skillcast on your phone to read or listen.");
};
const topicCheck = () => spin("Looking for what you can learn from it", 1800);
const upload = () => spin("Sending it to your Library", 900);

const S: Record<string, [string, () => Promise<void>]> = {
	first: ["First run: sign in, pick, generate, hand off", async () => {
		say("$ skillcast\n");
		say("Sign in to Skillcast to send Courses to your phone.\n");
		say(`  Open  ${cyan("https://skillcast.example/device")}`); say(`  Code  ${bold("WDJB-MJHT")}\n`);
		await spin("Waiting for you to approve it in the browser (expires in 10 min)", 2000, "Signed in as octocat"); say();
		const p = await picker(); if (!p) return exit(130);
		say(`${green("✓")} ${p}${p === "tdd" ? "" : dim("  (the prototype replays tdd from here)")}`);
		await topicCheck(); summary(TDD, "3 Source files", "1 to 2 min");
		const r = await generate("tdd", "1 to 2 min"); await upload(); handoff(r, "Test-Driven Development: Tests Worth Keeping", 14); exit(0);
	}],
	large: ["A large Skill named directly (shadcn, 6 min for real)", async () => {
		say("$ skillcast shadcn\n"); await topicCheck(); summary(SHADCN, "8 Source files", "5 to 7 min");
		const r = await generate("shadcn", "5 to 7 min"); await upload(); handoff(r, "Building UI with shadcn/ui", 40); exit(0);
	}],
	redraft: ["The first draft fails the schema and is rewritten", async () => {
		say("$ skillcast tdd\n"); const r = await generate("tdd", "1 to 2 min", { redraftAt: 60000 }); await upload(); handoff(r, "Test-Driven Development: Tests Worth Keeping", 14); exit(0);
	}],
	ambiguous: ["Two Skills share a name; and a disabled one", async () => {
		say("$ skillcast deploy\n"); say("Two Skills are called `deploy`:\n"); say(`${cyan("❯")} deploy            ${dim("this project · Claude Code")}`); say(`  vercel:deploy     ${dim("plugin · Claude Code")}\n`);
		say("$ skillcast revenuecat:revenuecat-status\n"); say(dim("The `revenuecat` plugin is turned off in Claude Code. Using its Skill anyway.")); 
	}],
	sizes: ["Skipped files, a very large Skill, and one that is too large", async () => {
		say("$ skillcast instrument-feature-flags\n");
		say(yellow("Skipped 1 Source file over 100,000 characters: references/adding-feature-flag-code.md"));
		say(yellow("This Skill is very large (214,000 characters). The Course may be cut off, and the plan usage would be lost."));
		if (!(await ask("Generate it anyway?", "N"))) { say("No Course was generated."); exit(0); }
		say("\n$ skillcast instrument-integration\n"); say(red("This Skill is too large for one Course: 1,485,000 characters, and the limit is 400,000.")); exit(1);
	}],
	unchanged: ["Run again, nothing changed", async () => {
		say("$ skillcast tdd\n"); say("Your Course for `tdd` is up to date (generated 3 Dec).");
		if (!(await ask("Generate it again?", "N"))) return exit(0);
		await topicCheck(); summary(TDD, "3 Source files", "1 to 2 min"); say(dim("…"));
	}],
	changed: ["Run again after the Skill changed", async () => {
		say("$ skillcast tdd\n"); await topicCheck(); say(); say("The Course will cover:"); topics(TDD); say();
		say("This replaces your Course for `tdd` from 3 Dec. 2 of 3 Source files differ: SKILL.md, mocking.md."); say("Lessons you play again will count towards this month's listening.\n");
		say(dim("3 Source files · usually 1 to 2 min · on your Claude Team plan\n"));
		const r = await generate("tdd", "1 to 2 min"); await upload(); handoff(r, "Test-Driven Development: Tests Worth Keeping", 14, "is updated in your Library"); exit(0);
	}],
	topics: ["Few Topics, no Topics, and a failed Topic check", async () => {
		say("$ skillcast freeze\n"); await topicCheck();
		say("`freeze` is mostly instructions for your agent. You could learn 3 things from it:"); topics(["Trailing slashes in path-prefix checks", "Guardrails versus security boundaries", "How a PreToolUse hook can deny edits"]);
		if (!(await ask("Generate a short Course anyway?", "N"))) { say("No Course was generated."); exit(0); }
		say("\n$ skillcast argent-ios-simulator-setup\n"); await topicCheck(); say("There is nothing here for you to learn: it only tells your agent which setup commands to run."); say("No Course was generated."); exit(1);
		say("\n$ skillcast tdd\n"); await topicCheck(); say(red("Claude Code stopped before the Course was started:")); say("  API Error: 529 Overloaded"); say("Nothing was generated. Try again in a few minutes."); exit(1);
	}],
	setup: ["Claude Code missing, old, signed out or API-billed; not in the beta; old CLI", async () => {
		say("$ skillcast\n"); say(red("Skillcast writes Courses with Claude Code, and it isn't installed.")); say(`  Install it:  ${bold("npm install -g @anthropic-ai/claude-code")}`); exit(1);
		say("\n$ skillcast\n"); say(red("Skillcast needs Claude Code 2.1.205 or later. You have 2.1.143.")); say(`  Update it:  ${bold("claude update")}`); exit(1);
		say("\n$ skillcast\n"); say(red("Claude Code isn't signed in.")); say(`  Sign in:  ${bold("claude auth login")}`); exit(1);
		say("\n$ skillcast tdd\n"); say(yellow("Claude Code is using an API key (ANTHROPIC_API_KEY), not a subscription.")); say("This Course will be billed to that account: roughly $0.20 to $0.50.");
		if (!(await ask("Continue?", "N"))) { say("No Course was generated."); exit(0); }
		say("\n$ skillcast\n"); say(red("`octocat` isn't in the Skillcast beta yet.")); say("Ask the person who invited you to add this GitHub account."); exit(1);
		say("\n$ skillcast\n"); say(red("This version of Skillcast is too old to send Courses.")); say(`  Update it:  ${bold("npm install -g @xolace/skillcast@latest")}`); exit(1);
	}],
	script: ["No terminal: what a script or CI sees", async () => {
		say("$ skillcast < /dev/null\n"); say("Name a Skill: there is no terminal to show the picker in."); exit(1);
		say("\n$ skillcast deploy < /dev/null\n"); say("2 Skills match `deploy`. Name one:"); say("  deploy         this project"); say("  vercel:deploy  plugin"); exit(1);
		say("\n$ skillcast freeze < /dev/null\n"); say("`freeze` is mostly instructions for your agent. You could learn 3 things from it."); say("No Course was generated. Pass --yes to generate a short one anyway."); exit(1);
		say("\n$ skillcast tdd < /dev/null\n"); say("Your Course for `tdd` is up to date (generated 3 Dec). Pass --regenerate to generate it again."); exit(0);
	}],
	resend: ["Sending a Course that was saved when sending failed", async () => {
		say("$ skillcast shadcn\n"); say("You already generated this Course, but it couldn't be sent. Sending it now."); await upload();
		handoff({ ms: 351000, lessons: 18, rules: 43 }, "Building UI with shadcn/ui", 40); exit(0);
	}],
	failures: ["Cut off, plan limit hit, repair fails, upload fails, signed out", async () => {
		const files = "instrument-llm-analytics";
		say(`$ skillcast ${files}\n`); const a = await generate("shadcn", "5 to 7 min", { failAt: 240000 }); say(red(`The Course was cut off after ${a.lessons} Lessons: this Skill needs a longer answer than Claude Code allows.`)); say("Nothing was sent. Running it again will probably end the same way."); exit(1);
		say("\n$ skillcast shadcn\n"); const b = await generate("shadcn", "5 to 7 min", { failAt: 130000, mode: "line" }); say(red(`You reached your Claude plan's 5-hour limit after ${b.lessons} Lessons.`)); say("Nothing was sent. The limit resets at 15:10; run it again then."); exit(1);
		say("\n$ skillcast shadcn\n"); await spin("Checking the Course", 700); say(yellow("2 problems found. Fixing them, usually 5 to 7 min.")); await spin("Fixing the Course", 1500); say(red("The Course still has a problem after one fix, so it wasn't sent:")); say("  Lesson `theming`: cites customization.md lines 210–230, but the file has 202 lines"); say("Try again with: skillcast shadcn"); exit(1);
		say("\n$ skillcast shadcn\n"); await upload(); say(red("Couldn't reach Skillcast, so the Course wasn't sent.")); say("It's saved on this computer. Run `skillcast shadcn` again to send it without generating it again."); exit(1);
		say("\n$ skillcast shadcn\n"); say(red("You were signed out of Skillcast.")); say(`  Sign in:  ${bold("skillcast login")}`); exit(1);
	}],
};

async function main() {
	let k = argv[0];
	if (!k) {
		Object.entries(S).forEach(([n, [d]], i) => say(`${String(i + 1).padStart(2)}  ${n.padEnd(10)} ${dim(d)}`));
		if (!tty) return;
		const rl = createInterface({ input: process.stdin, output: process.stdout });
		k = await rl.question("\nScenario (number, name or all): "); rl.close();
		k = Object.keys(S)[Number(k) - 1] ?? k; say();
	}
	const run = k === "all" ? Object.keys(S) : [k];
	for (const n of run) {
		if (!S[n]) throw new Error(`no scenario ${n}`);
		if (run.length > 1) say(dim(`\n━━ ${n}: ${S[n][0]} ${"━".repeat(20)}`));
		await S[n][1]();
	}
}
main();
