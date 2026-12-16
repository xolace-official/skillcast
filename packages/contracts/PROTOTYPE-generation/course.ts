// PROTOTYPE — copied unchanged from prototype/course-schema (wayfinder #2) so the generation spike (#11) validates against the accepted schema.
// The validated shape lifts into packages/contracts/src/course.ts; this folder never merges.
//
// Two layers:
//   GeneratedCourse  what the model returns from `claude -p --json-schema` (no ids it can't know, no hashes)
//   CourseUpload     what the CLI sends to Convex: GeneratedCourse + a Skill manifest the CLI computed + generator info
// Zod checks that JSON Schema can't express live in checkCourse(), run by the CLI (and again by Convex).

import { z } from "zod";

export const SCHEMA_VERSION = 1;

const Slug = z
	.string()
	.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
	.describe(
		"kebab-case slug, unique among its kind in this Course, stable across regenerations if the content is the same",
	);

// ── Source links ────────────────────────────────────────────────────────────
// A line range is the anchor: it works for any file type (a script has no headings),
// the CLI can check it exactly, and with the file's sha256 in the manifest `skillcast check`
// can tell when the range has gone stale. The CLI numbers every line in the prompt so the model can cite.
export const SourceRef = z
	.object({
		file: z
			.string()
			.describe(
				"Source file path relative to the Skill folder, exactly as given in the prompt, e.g. 'SKILL.md' or 'references/mocking.md'",
			),
		fromLine: z.number().int(),
		toLine: z.number().int(),
	})
	.describe(
		"Where in a Source file this content comes from (1-based, inclusive line numbers as numbered in the prompt)",
	);
export type SourceRef = z.infer<typeof SourceRef>;

const Sources = z.array(SourceRef).min(1);

// ── Skill type ──────────────────────────────────────────────────────────────
// Classified and stored; the MVP renders one generic Course shape regardless.
export const SkillType = z
	.enum(["best-practices", "workflow", "reference", "design", "other"])
	.describe(
		"best-practices: principles for doing something well. workflow: steps to run a process. reference: facts/APIs to look up. design: aesthetic or product judgement. other: none fit.",
	);

// ── Rule (first-class, Course-level registry) ───────────────────────────────
export const Rule = z.object({
	id: Slug,
	statement: z.string().describe("The principle as one imperative sentence"),
	rationale: z
		.string()
		.describe("Why it holds, 1–3 sentences, faithful to the Skill"),
	sources: Sources,
});
export type Rule = z.infer<typeof Rule>;

// ── Lesson content: typed blocks, each traceable ────────────────────────────
const ProseBlock = z.object({
	kind: z.literal("prose"),
	markdown: z
		.string()
		.describe(
			"Paragraphs, lists, **bold**, `inline code`. Never fenced code: use a code block.",
		),
	sources: Sources,
});
const CodeBlock = z.object({
	kind: z.literal("code"),
	language: z.string().describe("e.g. typescript, bash, yaml"),
	code: z.string(),
	verdict: z
		.enum(["good", "bad", "neutral"])
		.describe(
			"Whether the Skill presents this as an example to follow, to avoid, or neither",
		),
	caption: z.string().nullable(),
	sources: Sources,
});
const RuleBlock = z.object({
	kind: z.literal("rule"),
	ruleId: Slug.describe(
		"id of a Rule in course.rules; its sources are the Rule's",
	),
});
export const Block = z.discriminatedUnion("kind", [
	ProseBlock,
	CodeBlock,
	RuleBlock,
]);
export type Block = z.infer<typeof Block>;

export const ListeningScript = z.object({
	sections: z
		.array(z.string())
		.min(1)
		.describe(
			"The Lesson rewritten to be heard, split at paragraph boundaries into sections of at most 4,000 characters. Plain spoken text: no markdown, no code read out symbol by symbol.",
		),
});

export const Lesson = z.object({
	id: Slug,
	title: z.string(),
	summary: z.string().describe("One sentence for the course overview"),
	blocks: z.array(Block).min(1),
	listeningScript: ListeningScript,
});
export type Lesson = z.infer<typeof Lesson>;

export const Module = z.object({
	id: Slug,
	title: z.string(),
	summary: z.string(),
	lessons: z.array(Lesson).min(1),
});

// What the model returns.
export const GeneratedCourse = z.object({
	title: z.string(),
	summary: z
		.string()
		.describe(
			"Two or three sentences: what someone will be able to do after this Course",
		),
	skillType: SkillType,
	rules: z.array(Rule).min(1),
	modules: z.array(Module).min(1),
});
export type GeneratedCourse = z.infer<typeof GeneratedCourse>;

// ── What the CLI uploads and Convex validates ───────────────────────────────
export const SourceFileManifest = z.object({
	path: z.string(),
	sha256: z.string().regex(/^[0-9a-f]{64}$/),
	lineCount: z.number().int().min(1),
	bytes: z.number().int().min(0),
});

export const CourseUpload = z.object({
	schemaVersion: z.literal(SCHEMA_VERSION),
	skill: z.object({
		name: z.string().describe("frontmatter name"),
		description: z.string().describe("frontmatter description"),
		contentHash: z
			.string()
			.regex(/^[0-9a-f]{64}$/)
			.describe("sha256 over the sorted (path, sha256) pairs of sourceFiles"),
		sourceFiles: z
			.array(SourceFileManifest)
			.min(1)
			.describe(
				"Only the files the Course was generated from. Hashes and line counts, never the file text.",
			),
	}),
	generator: z.object({
		provider: z.enum(["claude-code"]),
		providerVersion: z.string(),
		model: z.string(),
		cliVersion: z.string(),
		generatedAt: z.iso.datetime(),
	}),
	course: GeneratedCourse,
});
export type CourseUpload = z.infer<typeof CourseUpload>;

// ── Checks across the Course (don't survive JSON Schema conversion) ─────────
export const MAX_LISTENING_SECTION_CHARS = 4000;

export type Finding = {
	level: "error" | "warning";
	where: string;
	message: string;
};

export function checkCourse(upload: CourseUpload): Finding[] {
	const out: Finding[] = [];
	const err = (where: string, message: string) =>
		out.push({ level: "error", where, message });
	const warn = (where: string, message: string) =>
		out.push({ level: "warning", where, message });
	const files = new Map(upload.skill.sourceFiles.map((f) => [f.path, f]));
	const cited = new Set<string>();
	const { course } = upload;

	const checkRef = (where: string, r: SourceRef) => {
		const f = files.get(r.file);
		if (!f)
			return err(
				where,
				`cites "${r.file}", which is not a Source file of this Skill`,
			);
		cited.add(r.file);
		if (r.fromLine < 1 || r.toLine < r.fromLine || r.toLine > f.lineCount)
			err(
				where,
				`cites ${r.file} lines ${r.fromLine}–${r.toLine}, but the file has ${f.lineCount} lines`,
			);
	};

	const uniq = (kind: string, ids: string[]) => {
		const seen = new Set<string>();
		for (const id of ids) {
			if (seen.has(id)) err(`${kind} ${id}`, `duplicate ${kind} id "${id}"`);
			seen.add(id);
		}
	};
	const lessons = course.modules.flatMap((m) => m.lessons);
	uniq(
		"module",
		course.modules.map((m) => m.id),
	);
	uniq(
		"lesson",
		lessons.map((l) => l.id),
	);
	uniq(
		"rule",
		course.rules.map((r) => r.id),
	);

	const ruleIds = new Set(course.rules.map((r) => r.id));
	const taught = new Set<string>();
	for (const r of course.rules)
		r.sources.forEach((s, i) => checkRef(`rule ${r.id} source ${i + 1}`, s));

	for (const l of lessons) {
		l.blocks.forEach((b, i) => {
			const where = `lesson ${l.id} block ${i + 1}`;
			if (b.kind === "rule") {
				if (!ruleIds.has(b.ruleId))
					err(where, `refers to Rule "${b.ruleId}", which doesn't exist`);
				taught.add(b.ruleId);
				return;
			}
			b.sources.forEach((s) => checkRef(where, s));
			if (b.kind === "prose" && b.markdown.includes("```"))
				err(where, "prose contains a fenced code block; use a code block");
		});
		l.listeningScript.sections.forEach((s, i) => {
			if (s.length > MAX_LISTENING_SECTION_CHARS)
				err(
					`lesson ${l.id} listening section ${i + 1}`,
					`${s.length} characters; the limit is ${MAX_LISTENING_SECTION_CHARS}`,
				);
			if (/```|\*\*|^#/m.test(s))
				err(
					`lesson ${l.id} listening section ${i + 1}`,
					"contains markdown; a Listening script is plain spoken text",
				);
		});
	}
	for (const r of course.rules)
		if (!taught.has(r.id))
			err(`rule ${r.id}`, "is never taught: no Lesson has a rule block for it");
	for (const f of upload.skill.sourceFiles)
		if (!cited.has(f.path))
			warn(`file ${f.path}`, "is never cited by any Rule or block");
	return out;
}

// ── Derived, never stored ───────────────────────────────────────────────────
export function lessonStats(l: Lesson) {
	const words = l.blocks
		.map((b) => (b.kind === "prose" ? b.markdown : b.kind === "code" ? "" : ""))
		.join(" ")
		.split(/\s+/)
		.filter(Boolean).length;
	const listeningChars = l.listeningScript.sections.reduce(
		(n, s) => n + s.length,
		0,
	);
	return {
		readingMinutes: Math.max(1, Math.round(words / 200)),
		listeningChars,
		listeningMinutes: Math.max(1, Math.round(listeningChars / 900)),
	};
}
