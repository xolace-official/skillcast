import { describe, expect, test } from "vitest";
import { brokenCourses, validUpload } from "./fixtures";
import { CourseUpload, checkCourse } from "./index";

/** The findings for `validUpload` after one change. */
function findingsAfter(change: (upload: CourseUpload) => void) {
	const upload = structuredClone(validUpload);
	change(upload);
	return checkCourse(upload);
}

function findingsForScript(section: string) {
	return findingsAfter(({ course }) => {
		const lesson = course.modules[0]?.lessons[0];
		if (lesson) lesson.listeningScript.sections = [section];
	});
}

test("the valid Course has no findings", () => {
	expect(checkCourse(validUpload)).toEqual([]);
});

describe("the nine broken Courses", () => {
	test("are all here", () => {
		expect(brokenCourses).toHaveLength(9);
	});

	test.each(brokenCourses)("$title", ({ upload, caughtBy, where }) => {
		const parsed = CourseUpload.safeParse(upload);
		if (caughtBy === "schema") {
			expect(parsed.error?.issues.map((i) => i.path.join("."))).toEqual([
				where,
			]);
		} else {
			expect(checkCourse(CourseUpload.parse(upload))).toEqual([
				{ level: "error", where, message: expect.any(String) },
			]);
		}
	});
});

describe("duplicate ids", () => {
	test("are found among Modules and among Rules", () => {
		const findings = findingsAfter(({ course }) => {
			const [first, second] = course.modules;
			if (first && second) second.id = first.id;
			const [rule] = course.rules;
			if (rule) course.rules.push(rule);
		});
		expect(findings.map((f) => f.where)).toEqual(["Module 2", "Rule 4"]);
	});

	test("are fine between different kinds", () => {
		const findings = findingsAfter(({ course }) => {
			const [module] = course.modules;
			if (module) module.id = "orientation";
		});
		expect(findings).toEqual([]);
	});
});

describe("citations", () => {
	test.each([
		["starts before line 1", 0, 3],
		["ends before it starts", 5, 4],
		["ends one line past the file", 1, 19],
	])("a range that %s is an error", (_name, fromLine, toLine) => {
		const findings = findingsAfter(({ course }) => {
			course.modules[0]?.lessons[0]?.blocks.push({
				kind: "prose",
				markdown: "More.",
				sources: [
					{ file: "SKILL.md", fromLine: 1, toLine: 18 },
					{ file: "SKILL.md", fromLine, toLine },
				],
			});
		});
		expect(findings).toEqual([
			{
				level: "error",
				where: 'Lesson "orientation", block 2, source 2',
				message: `cites SKILL.md lines ${fromLine}–${toLine}, but the file has 18 lines`,
			},
		]);
	});
});

test("a Source file that is never cited is only a warning", () => {
	const findings = findingsAfter(({ skill }) => {
		skill.sourceFiles.push({
			path: "references/tone.md",
			sha256: "a".repeat(64),
			lineCount: 3,
			bytes: 40,
		});
	});
	expect(findings).toEqual([
		{
			level: "warning",
			where: 'Source file "references/tone.md"',
			message: "is never cited",
		},
	]);
});

test("every problem is reported, not just the first", () => {
	const findings = findingsAfter(({ course }) => {
		for (const rule of course.rules)
			rule.sources = [{ file: "gone.md", fromLine: 1, toLine: 1 }];
	});
	expect(findings).toHaveLength(3);
});

test.each([
	["on its own lines", "Run:\n\n~~~\nls\n~~~"],
	["inside a list item", "- ~~~\n  ls\n  ~~~"],
])("a tilde fence %s counts as fenced code", (_name, markdown) => {
	const findings = findingsAfter(({ course }) => {
		const block = course.modules[0]?.lessons[0]?.blocks[0];
		if (block?.kind === "prose") block.markdown = markdown;
	});
	expect(findings.map((f) => f.where)).toEqual([
		'Lesson "orientation", block 1',
	]);
});

describe("Listening script", () => {
	test("a section of exactly 4,000 characters is allowed", () => {
		expect(findingsForScript("a".repeat(4000))).toEqual([]);
	});

	test.each([
		["a fence", "Run this.\n```\nls\n```"],
		["inline code", "Call `render` first."],
		["bold", "This is **important**."],
		["italics", "This is *important* too."],
		["a tilde fence", "Run this.\n~~~\nls\n~~~"],
		["underscore bold", "This is __very important__."],
		["underscore italics", "This is _important_ too."],
		["strikethrough", "This is ~~wrong~~ right."],
		["a horizontal rule", "One part.\n\n---\n\nAnother."],
		["a heading", "Intro.\n\n## Next"],
		["a bullet list", "Remember:\n- first\n- second"],
		["a numbered list", "Remember:\n1. first\n2. second"],
		["a link", "See [the guide](https://example.com)."],
		["a quote", "They said:\n> stop"],
		["a table", "| a | b |\n| - | - |"],
	])("%s is Markdown", (_name, section) => {
		expect(findingsForScript(section)).toEqual([
			{
				level: "error",
				where: 'Lesson "orientation", Listening script section 1',
				message: expect.stringContaining("Markdown"),
			},
		]);
	});

	test.each([
		"It's 3 * 4 * 5, roughly. That's the #1 mistake - and a common one.",
		"In 2024. Then again, version 2.0 came later (and it was better).",
		"2 ** 3 is eight, and so is 2**3.",
		"The answer was\n12. That surprised everyone.",
		"Open the snake_case_name file, or __init__, and look at A > B.",
	])("plain speech is not Markdown: %s", (section) => {
		expect(findingsForScript(section)).toEqual([]);
	});
});
