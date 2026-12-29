import { expect, test } from "vitest";
import type { GeneratedCourse, Lesson } from "./index";
import { minutes } from "./index";

const sources = [{ file: "SKILL.md", fromLine: 1, toLine: 1 }];
const words = (count: number) => Array(count).fill("word").join(" ");

function lesson(id: string, blocks: Lesson["blocks"], ...sections: string[]) {
	return {
		id,
		title: "",
		summary: "",
		blocks,
		listeningScript: { sections },
	} satisfies Lesson;
}

function course(...lessons: Lesson[]): GeneratedCourse {
	return {
		title: "",
		summary: "",
		skillType: "other",
		rules: [
			{ id: "a-rule", statement: words(50), rationale: words(150), sources },
		],
		modules: lessons.map((each) => ({
			id: `module-${each.id}`,
			title: "",
			summary: "",
			lessons: [each],
		})),
	};
}

const prose = (count: number) =>
	({ kind: "prose", markdown: words(count), sources }) as const;
const code = (lineCount: number) =>
	({
		kind: "code",
		language: "text",
		code: Array(lineCount).fill("x").join("\n"),
		verdict: "neutral",
		caption: null,
		sources,
	}) as const;

test("listening is 870 characters a minute, over every section", () => {
	const long = lesson("long", [prose(1)], "a".repeat(870), "a".repeat(1740));
	expect(minutes(course(long), long).listening).toBe(3);
});

test("reading is 200 words a minute", () => {
	const long = lesson("long", [prose(400), prose(200)], "a");
	expect(minutes(course(long), long).reading).toBe(3);
});

test("a code line counts as three words", () => {
	const long = lesson("long", [prose(100), code(100)], "a");
	expect(minutes(course(long), long).reading).toBe(2);
});

test("a trailing newline in code isn't another line", () => {
	const block = { ...code(1), code: "x\n" };
	const long = lesson("long", [prose(295), block], "a");
	// 298 words is 1.49 minutes; a second code line would make it 1.505.
	expect(minutes(course(long), long).reading).toBe(1);
});

test("a rule block counts the Rule's statement and rationale", () => {
	const long = lesson(
		"long",
		[prose(200), { kind: "rule", ruleId: "a-rule" }],
		"a",
	);
	expect(minutes(course(long), long).reading).toBe(2);
});

test("a short Lesson is one minute, never zero", () => {
	const short = lesson("short", [prose(5)], "Hi.");
	expect(minutes(course(short), short)).toEqual({ reading: 1, listening: 1 });
});

test("a Course adds up its Lessons before rounding", () => {
	const each = (id: string) => lesson(id, [prose(280)], "a".repeat(1218));
	const whole = course(each("one"), each("two"), each("three"));
	// 1.4 minutes each: 4.2 in all, not three times a rounded 1.
	expect(minutes(whole)).toEqual({ reading: 4, listening: 4 });
});
