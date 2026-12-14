// PROTOTYPE — run: pnpm tsx packages/contracts/PROTOTYPE-course-schema/build.ts
// Plays the CLI's part (manifest + envelope), validates with the real Zod schema and checks,
// runs the "broken Course" scenarios, emits the draft-7 JSON Schema, and writes viewer.html.

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
	type CourseUpload,
	CourseUpload as CourseUploadSchema,
	checkCourse,
	type Finding,
	GeneratedCourse,
	lessonStats,
} from "./course";
import { tddCourse } from "./tdd.course";

const here = dirname(fileURLToPath(import.meta.url));
const skillDir = join(here, "fixtures/tdd");
// Discovery scope (#17) decides this list; agents/openai.yaml is Codex metadata, not teaching content.
const SOURCE_FILES = ["SKILL.md", "tests.md", "mocking.md"];

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const files = SOURCE_FILES.map((path) => {
	const text = readFileSync(join(skillDir, path), "utf8");
	return {
		path,
		text,
		sha256: sha(text),
		lineCount: text.replace(/\n$/, "").split("\n").length,
		bytes: Buffer.byteLength(text),
	};
});
const skillMd = files[0].text;
const front = (k: string) =>
	skillMd.match(new RegExp(`^${k}: (.*)$`, "m"))?.[1] ?? "";

const upload: CourseUpload = {
	schemaVersion: 1,
	skill: {
		name: front("name"),
		description: front("description"),
		contentHash: sha(
			files
				.map((f) => `${f.path}\0${f.sha256}`)
				.sort()
				.join("\n"),
		),
		sourceFiles: files.map(({ path, sha256, lineCount, bytes }) => ({
			path,
			sha256,
			lineCount,
			bytes,
		})),
	},
	generator: {
		provider: "claude-code",
		providerVersion: "2.1.347",
		model: "hand-written-prototype",
		cliVersion: "0.0.0-prototype",
		generatedAt: new Date().toISOString(),
	},
	course: tddCourse,
};

type Outcome = { zod: string[]; findings: Finding[] };
function validate(u: unknown): Outcome {
	const parsed = CourseUploadSchema.safeParse(u);
	if (!parsed.success)
		return {
			zod: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
			findings: [],
		};
	return { zod: [], findings: checkCourse(parsed.data) };
}

// ── Broken Courses: each mutates a copy of the good one ─────────────────────
const clone = (): any => structuredClone(upload);
const scenarios: { title: string; what: string; mutate: (u: any) => void }[] = [
	{
		title: "A Rule cites past the end of its file",
		what: "The model cites tests.md lines 70–95, but tests.md has 77 lines. Line numbers are the anchor, so the CLI must catch this before upload.",
		mutate: (u) =>
			(u.course.rules[4].sources[1] = {
				file: "tests.md",
				fromLine: 70,
				toLine: 95,
			}),
	},
	{
		title: "A Rule cites a file outside the Skill",
		what: "Real Skills link into sibling Skills (../code-review/SKILL.md). Only files in the manifest may be cited.",
		mutate: (u) =>
			(u.course.rules[12].sources = [
				{ file: "../code-review/SKILL.md", fromLine: 1, toLine: 5 },
			]),
	},
	{
		title: "A Rule is never taught",
		what: "Rules are a Course-level registry. Every Rule must show up in at least one Lesson as a rule block, or the reader never meets it.",
		mutate: (u) =>
			(u.course.modules[2].lessons[1].blocks =
				u.course.modules[2].lessons[1].blocks.filter(
					(b: any) => b.ruleId !== "refactor-outside-the-loop",
				)),
	},
	{
		title: "A Lesson points at a Rule that doesn't exist",
		what: "Rule blocks hold an id, not a copy, so the id must resolve.",
		mutate: (u) =>
			u.course.modules[0].lessons[0].blocks.push({
				kind: "rule",
				ruleId: "always-use-jest",
			}),
	},
	{
		title: "Prose smuggles in a fenced code block",
		what: "Code must be a code block (language, verdict, its own source) so the reader styles it and the Listening script knows not to read it aloud.",
		mutate: (u) =>
			(u.course.modules[0].lessons[0].blocks[0].markdown +=
				"\n\n```ts\nexpect(1).toBe(1)\n```"),
	},
	{
		title: "A Listening script section is too long",
		what: "Sections are the unit of audio generation and checkpointing: 4,000 characters at most.",
		mutate: (u) =>
			(u.course.modules[1].lessons[1].listeningScript.sections = [
				u.course.modules[1].lessons[1].listeningScript.sections[0].repeat(4),
			]),
	},
	{
		title: "Two Lessons share an id",
		what: "Slugs must be unique per kind. Stable slugs are what a later regeneration could diff against.",
		mutate: (u) => (u.course.modules[1].lessons[0].id = "test-behavior"),
	},
	{
		title: "A prose block has no source",
		what: "Every piece of content must link back to a Source file. This one fails in Zod itself, before the checks run.",
		mutate: (u) => (u.course.modules[0].lessons[1].blocks[0].sources = []),
	},
	{
		title: "Unknown Skill type",
		what: "Skill type is a closed enum; anything else is rejected by the schema (and by the JSON Schema the model sees).",
		mutate: (u) => (u.course.skillType = "testing"),
	},
];

const good = validate(upload);
const results = scenarios.map((s) => {
	const u = clone();
	s.mutate(u);
	return { title: s.title, what: s.what, ...validate(u) };
});

const jsonSchema = z.toJSONSchema(GeneratedCourse, { target: "draft-7" });
const jsonSchemaText = JSON.stringify(jsonSchema, null, 2);
const generatedJson = JSON.stringify(tddCourse, null, 2);
writeFileSync(join(here, "course.schema.json"), jsonSchemaText);
writeFileSync(join(here, "tdd.course.generated.json"), generatedJson);
writeFileSync(join(here, "tdd.upload.json"), JSON.stringify(upload, null, 2));

const lessons = tddCourse.modules.flatMap((m) => m.lessons);
const stats = Object.fromEntries(lessons.map((l) => [l.id, lessonStats(l)]));
const totals = {
	modules: tddCourse.modules.length,
	lessons: lessons.length,
	rules: tddCourse.rules.length,
	listeningChars: lessons.reduce((n, l) => n + stats[l.id].listeningChars, 0),
	generatedJsonChars: generatedJson.length,
	approxOutputTokens: Math.round(generatedJson.length / 3.5),
	jsonSchemaChars: JSON.stringify(jsonSchema).length,
	sourceChars: files.reduce((n, f) => n + f.text.length, 0),
};

console.log(
	`Good Course: ${good.zod.length} Zod issues, ${good.findings.filter((f) => f.level === "error").length} errors, ${good.findings.filter((f) => f.level === "warning").length} warnings`,
);
for (const f of good.findings)
	console.log(`  ${f.level}: ${f.where}: ${f.message}`);
for (const r of results) {
	const caught =
		r.zod.length + r.findings.filter((f) => f.level === "error").length;
	console.log(`${caught ? "CAUGHT" : "MISSED"}  ${r.title}`);
	for (const z of r.zod) console.log(`    zod: ${z}`);
	for (const f of r.findings.filter((f) => f.level === "error"))
		console.log(`    ${f.where}: ${f.message}`);
}
console.log(totals);

const data = {
	upload,
	good,
	results,
	stats,
	totals,
	sources: Object.fromEntries(files.map((f) => [f.path, f.text])),
	jsonSchema: jsonSchemaText,
};
const html = readFileSync(join(here, "viewer.template.html"), "utf8").replace(
	"/*__DATA__*/null",
	JSON.stringify(data).replace(/</g, "\\u003c"),
);
writeFileSync(join(here, "viewer.html"), html);
console.log(`Wrote ${join(here, "viewer.html")}`);
