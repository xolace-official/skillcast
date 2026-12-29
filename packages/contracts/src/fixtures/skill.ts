/**
 * A made-up Skill, as Source file path → text. It lives in code rather than on disk so
 * tests without a file system (Convex's edge runtime) can use it too.
 */
export const skillFiles = {
	"SKILL.md": lines(
		"---",
		"name: release-notes",
		"description: Write release notes that readers can act on. Use when preparing a release or editing a changelog.",
		"---",
		"",
		"# Release notes",
		"",
		"Read [the examples](references/examples.md) first. Save the draft to `RELEASE_NOTES.md`.",
		"",
		"## Principles",
		"",
		"- Lead with what the reader can now do, not with what the team changed.",
		"- Put breaking changes first. They are the only entries that hurt a reader who skips them.",
		"- Give every breaking change a migration step the reader can copy.",
		"",
		"## Leave out",
		"",
		"Refactors, dependency bumps and test changes, unless the reader would notice them.",
	),
	"references/examples.md": lines(
		"# Examples",
		"",
		"## An entry about the reader",
		"",
		"Avoid:",
		"",
		"```text",
		"Refactored ExportService to support streaming.",
		"```",
		"",
		"Good:",
		"",
		"```text",
		"Exports of any size now finish without running out of memory.",
		"```",
		"",
		"## A breaking change",
		"",
		"```diff",
		'- app.export({ format: "csv" })',
		'+ app.export({ type: "csv" })',
		"```",
		"",
		"Rename `format` to `type` in every call to `app.export`.",
	),
};

function lines(...all: string[]) {
	return `${all.join("\n")}\n`;
}
