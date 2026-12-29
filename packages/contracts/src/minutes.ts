import type { GeneratedCourse, Lesson } from "./course";

const LISTENING_CHARACTERS_PER_MINUTE = 870;
const READING_WORDS_PER_MINUTE = 200;
const READING_WORDS_PER_CODE_LINE = 3;

/** Whole minutes, never below 1. */
export type Minutes = { reading: number; listening: number };

/** The minutes for one Lesson of a Course, or for the whole Course when no Lesson is given. */
export function minutes(course: GeneratedCourse, lesson?: Lesson): Minutes {
	const lessons = lesson
		? [lesson]
		: course.modules.flatMap((module) => module.lessons);
	const rules = new Map(course.rules.map((rule) => [rule.id, rule]));

	let words = 0;
	let characters = 0;
	for (const { blocks, listeningScript } of lessons) {
		for (const block of blocks) {
			if (block.kind === "prose") {
				words += countWords(block.markdown);
			} else if (block.kind === "code") {
				words +=
					block.code.trimEnd().split("\n").length * READING_WORDS_PER_CODE_LINE;
			} else if (block.kind === "rule") {
				const rule = rules.get(block.ruleId);
				if (rule) words += countWords(`${rule.statement} ${rule.rationale}`);
			}
		}
		for (const section of listeningScript.sections)
			characters += section.length;
	}

	return {
		reading: wholeMinutes(words / READING_WORDS_PER_MINUTE),
		listening: wholeMinutes(characters / LISTENING_CHARACTERS_PER_MINUTE),
	};
}

function countWords(text: string) {
	return text.split(/\s+/).filter(Boolean).length;
}

function wholeMinutes(exact: number) {
	return Math.max(1, Math.round(exact));
}
