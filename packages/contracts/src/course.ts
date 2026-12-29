import { z } from "zod";

// The descriptions below are part of the prompt: the model sees them in the JSON Schema.
// Every property is required and every object is closed, because Codex needs both. Use
// `.nullable()` for a value that can be missing, never `.optional()`.

export const SCHEMA_VERSION = 1;

export const MAX_LISTENING_SECTION_CHARACTERS = 4000;

const Id = z
	.string()
	.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
	.describe("kebab-case, unique among its kind in this Course");

const Sha256 = z.string().regex(/^[0-9a-f]{64}$/);

export const SourceRef = z
	.strictObject({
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

export const SkillType = z
	.enum(["best-practices", "workflow", "reference", "design", "other"])
	.describe(
		"best-practices: principles for doing something well. workflow: steps to run a process. reference: facts/APIs to look up. design: aesthetic or product judgement. other: none fit.",
	);
export type SkillType = z.infer<typeof SkillType>;

export const Rule = z.strictObject({
	id: Id,
	statement: z.string().describe("The principle as one imperative sentence"),
	rationale: z
		.string()
		.describe("Why it holds, 1–3 sentences, faithful to the Skill"),
	sources: Sources,
});
export type Rule = z.infer<typeof Rule>;

const ProseBlock = z.strictObject({
	kind: z.literal("prose"),
	markdown: z
		.string()
		.describe(
			"Paragraphs, lists, **bold**, `inline code`. Never fenced code: use a code block.",
		),
	sources: Sources,
});

/** A Listing. Its number comes from the order of code blocks in the Lesson and is never stored. */
const CodeBlock = z.strictObject({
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

const RuleBlock = z.strictObject({
	kind: z.literal("rule"),
	ruleId: Id.describe(
		"id of a Rule in course.rules; its sources are the Rule's",
	),
});

export const Block = z.discriminatedUnion("kind", [
	ProseBlock,
	CodeBlock,
	RuleBlock,
]);
export type Block = z.infer<typeof Block>;

export const Lesson = z.strictObject({
	id: Id,
	title: z.string(),
	summary: z.string().describe("One sentence for the course overview"),
	blocks: z.array(Block).min(1),
	listeningScript: z.strictObject({
		sections: z
			.array(z.string())
			.min(1)
			.describe(
				`The Lesson rewritten to be heard, split at paragraph boundaries into sections of at most ${MAX_LISTENING_SECTION_CHARACTERS} characters. Plain spoken text: no markdown, no code read out symbol by symbol.`,
			),
	}),
});
export type Lesson = z.infer<typeof Lesson>;

export const Module = z.strictObject({
	id: Id,
	title: z.string(),
	summary: z.string(),
	lessons: z.array(Lesson).min(1),
});
export type Module = z.infer<typeof Module>;

/** What the model returns. */
export const GeneratedCourse = z.strictObject({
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

/** `GeneratedCourse` as plain draft-7 JSON Schema, for a provider's structured output. */
export const generatedCourseJsonSchema = z.toJSONSchema(GeneratedCourse, {
	target: "draft-7",
	io: "input",
});

/** Where the Skill is installed from. Names only: no local path is ever uploaded (ADR 0004). */
export const Origin = z.discriminatedUnion("kind", [
	z.strictObject({ kind: z.literal("personal") }),
	z.strictObject({ kind: z.literal("plugin"), name: z.string().min(1) }),
	z.strictObject({ kind: z.literal("project"), name: z.string().min(1) }),
]);
export type Origin = z.infer<typeof Origin>;

/** One Source file in the manifest. Its text is never uploaded. */
export const SourceFile = z.strictObject({
	path: z.string(),
	sha256: Sha256,
	lineCount: z.number().int().min(1),
	bytes: z.number().int().min(0),
});
export type SourceFile = z.infer<typeof SourceFile>;

/** What the CLI sends: the Course plus what the CLI knows about where it came from. */
export const CourseUpload = z.strictObject({
	schemaVersion: z.literal(SCHEMA_VERSION),
	skill: z.strictObject({
		name: z.string(),
		description: z.string(),
		origin: Origin,
		/** sha256 of the sorted `path\0sha256` pairs of `sourceFiles`, joined with newlines. */
		contentHash: Sha256,
		sourceFiles: z.array(SourceFile).min(1),
	}),
	generator: z.strictObject({
		provider: z.enum(["claude-code"]),
		providerVersion: z.string(),
		/** As the provider reports it; null when it doesn't. */
		model: z.string().nullable(),
		cliVersion: z.string(),
		generatedAt: z.iso.datetime(),
	}),
	course: GeneratedCourse,
});
export type CourseUpload = z.infer<typeof CourseUpload>;
