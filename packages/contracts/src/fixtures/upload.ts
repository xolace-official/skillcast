import type { CourseUpload } from "../course";

/** What the CLI would send for `skillFiles`: a valid Course with no errors or warnings. */
export const validUpload: CourseUpload = {
	schemaVersion: 1,
	skill: {
		name: "release-notes",
		description:
			"Write release notes that readers can act on. Use when preparing a release or editing a changelog.",
		origin: { kind: "personal" },
		contentHash:
			"81998ca27ffd806f09c3ff44cf63909322387f2235fad834c579c30368818b76",
		sourceFiles: [
			{
				path: "SKILL.md",
				sha256:
					"b7fa13c7765cd5893602b401b3d2be6252cea2c7665a672fa9b419646e910080",
				lineCount: 18,
				bytes: 590,
			},
			{
				path: "references/examples.md",
				sha256:
					"5160ff7f74a230ef017ef975a2608188881307f90fd93a78adddeec3197007b9",
				lineCount: 24,
				bytes: 346,
			},
		],
	},
	generator: {
		provider: "claude-code",
		providerVersion: "2.1.358",
		model: "claude-made-up-1",
		cliVersion: "0.1.0",
		generatedAt: "2026-12-29T09:00:00.000Z",
	},
	course: {
		title: "Release notes people act on",
		summary:
			"Write release notes that tell readers what changed for them and what to do about it.",
		skillType: "best-practices",
		rules: [
			{
				id: "lead-with-the-reader",
				statement: "Lead with what the reader can now do.",
				rationale:
					"Readers scan for what affects them, and an internal change tells them nothing.",
				sources: [
					{ file: "SKILL.md", fromLine: 12, toLine: 12 },
					{ file: "references/examples.md", fromLine: 3, toLine: 15 },
				],
			},
			{
				id: "breaking-changes-first",
				statement: "Put breaking changes first.",
				rationale:
					"They are the only entries that hurt a reader who skips them.",
				sources: [{ file: "SKILL.md", fromLine: 13, toLine: 13 }],
			},
			{
				id: "give-a-migration-step",
				statement: "Give every breaking change a step the reader can copy.",
				rationale:
					"A warning without a fix leaves each reader to work it out alone.",
				sources: [{ file: "SKILL.md", fromLine: 14, toLine: 14 }],
			},
		],
		modules: [
			{
				id: "start-here",
				title: "Start here",
				summary: "What the Skill does and when your agent uses it.",
				lessons: [
					{
						id: "orientation",
						title: "What this Skill does",
						summary: "Your agent drafts release notes with it.",
						blocks: [
							{
								kind: "prose",
								markdown:
									"Your agent uses this Skill when you **prepare a release** or edit a changelog.",
								sources: [{ file: "SKILL.md", fromLine: 1, toLine: 8 }],
							},
						],
						listeningScript: {
							sections: [
								"When you prepare a release, your agent can draft the notes for you. This Course covers the ideas it follows, so you can judge the draft yourself.",
							],
						},
					},
				],
			},
			{
				id: "writing-entries",
				title: "Writing entries",
				summary: "Say what changed for the reader, and what to do about it.",
				lessons: [
					{
						id: "write-for-the-reader",
						title: "Write for the reader",
						summary: "Describe the effect, not the work.",
						blocks: [
							{
								kind: "prose",
								markdown:
									"Leave out refactors, dependency bumps and test changes, unless the reader would notice them.",
								sources: [{ file: "SKILL.md", fromLine: 16, toLine: 18 }],
							},
							{
								kind: "code",
								language: "text",
								code: "Refactored ExportService to support streaming.",
								verdict: "bad",
								caption: "Describes the team's work",
								sources: [
									{ file: "references/examples.md", fromLine: 7, toLine: 9 },
								],
							},
							{
								kind: "code",
								language: "text",
								code: "Exports of any size now finish without running out of memory.",
								verdict: "good",
								caption: "Describes the reader's gain",
								sources: [
									{ file: "references/examples.md", fromLine: 13, toLine: 15 },
								],
							},
							{ kind: "rule", ruleId: "lead-with-the-reader" },
						],
						listeningScript: {
							sections: [
								"Imagine you rebuilt how exports work. You could say you refactored the export service. Nobody outside your team knows what that means for them.",
								"Now say that exports of any size finish without running out of memory. Same work, but this time the reader knows why they should care.",
							],
						},
					},
					{
						id: "breaking-changes",
						title: "Breaking changes",
						summary: "Put them first, with a way through.",
						blocks: [
							{ kind: "rule", ruleId: "breaking-changes-first" },
							{
								kind: "code",
								language: "diff",
								code: '- app.export({ format: "csv" })\n+ app.export({ type: "csv" })',
								verdict: "neutral",
								caption: null,
								sources: [
									{ file: "references/examples.md", fromLine: 19, toLine: 22 },
								],
							},
							{
								kind: "prose",
								markdown:
									"Rename `format` to `type` in every call to `app.export`.",
								sources: [
									{ file: "references/examples.md", fromLine: 24, toLine: 24 },
								],
							},
							{ kind: "rule", ruleId: "give-a-migration-step" },
						],
						listeningScript: {
							sections: [
								"Some changes break things for the people who upgrade. Put those at the top, where nobody can miss them. Then tell the reader exactly what to do, such as which option was renamed and what it is called now.",
							],
						},
					},
				],
			},
		],
	},
};
