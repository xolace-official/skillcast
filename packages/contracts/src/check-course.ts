import {
	type CourseUpload,
	MAX_LISTENING_SECTION_CHARACTERS,
	type SourceRef,
} from "./course";

export type Finding = {
	/** Errors make a Course unusable. Warnings never stop or repair one. */
	level: "error" | "warning";
	/** The place in the Course, worded for a person and for the repair prompt. */
	where: string;
	message: string;
};

/**
 * Checks what the schema can't express. It needs only the Source file manifest and the
 * Course, so the CLI can call it before the rest of the upload exists.
 */
export function checkCourse({
	skill,
	course,
}: {
	skill: Pick<CourseUpload["skill"], "sourceFiles">;
	course: CourseUpload["course"];
}): Finding[] {
	const findings: Finding[] = [];
	const error = (where: string, message: string) =>
		findings.push({ level: "error", where, message });

	const files = new Map(skill.sourceFiles.map((file) => [file.path, file]));
	const cited = new Set<string>();
	const checkSources = (where: string, sources: SourceRef[]) => {
		for (const [i, { file: path, fromLine, toLine }] of sources.entries()) {
			const whereSource = `${where}, source ${i + 1}`;
			const file = files.get(path);
			if (!file) {
				error(
					whereSource,
					`cites "${path}", which is not a Source file of this Skill`,
				);
				continue;
			}
			cited.add(path);
			if (fromLine < 1 || toLine < fromLine || toLine > file.lineCount)
				error(
					whereSource,
					`cites ${path} lines ${fromLine}–${toLine}, but the file has ${file.lineCount} lines`,
				);
		}
	};

	// Duplicates are located by position, because their id names two places.
	const checkUnique = (
		kind: string,
		items: { id: string; where: string }[],
	) => {
		const seen = new Set<string>();
		for (const { id, where } of items) {
			if (seen.has(id)) error(where, `repeats the ${kind} id "${id}"`);
			seen.add(id);
		}
	};
	checkUnique(
		"Module",
		course.modules.map(({ id }, i) => ({ id, where: `Module ${i + 1}` })),
	);
	checkUnique(
		"Lesson",
		course.modules.flatMap((module, m) =>
			module.lessons.map(({ id }, l) => ({
				id,
				where: `Module ${m + 1}, Lesson ${l + 1}`,
			})),
		),
	);
	checkUnique(
		"Rule",
		course.rules.map(({ id }, i) => ({ id, where: `Rule ${i + 1}` })),
	);

	const ruleIds = new Set(course.rules.map((rule) => rule.id));
	const taught = new Set<string>();
	for (const lesson of course.modules.flatMap((module) => module.lessons)) {
		for (const [i, block] of lesson.blocks.entries()) {
			const where = `Lesson "${lesson.id}", block ${i + 1}`;
			if (block.kind === "rule") {
				taught.add(block.ruleId);
				if (!ruleIds.has(block.ruleId))
					error(
						where,
						`refers to the Rule "${block.ruleId}", which doesn't exist`,
					);
				continue;
			}
			checkSources(where, block.sources);
			if (block.kind === "prose" && hasFencedCode(block.markdown))
				error(where, "has fenced code in prose; use a code block instead");
		}
		for (const [i, section] of lesson.listeningScript.sections.entries()) {
			const where = `Lesson "${lesson.id}", Listening script section ${i + 1}`;
			if (section.length > MAX_LISTENING_SECTION_CHARACTERS)
				error(
					where,
					`has ${section.length} characters; the limit is ${MAX_LISTENING_SECTION_CHARACTERS}`,
				);
			const markdown = findMarkdown(section);
			if (markdown)
				error(
					where,
					`contains Markdown (${markdown}); a Listening script is plain spoken text`,
				);
		}
	}

	for (const rule of course.rules) {
		const where = `Rule "${rule.id}"`;
		checkSources(where, rule.sources);
		if (!taught.has(rule.id))
			error(where, "is never taught: no Lesson has a rule block for it");
	}

	for (const { path } of skill.sourceFiles)
		if (!cited.has(path))
			findings.push({
				level: "warning",
				where: `Source file "${path}"`,
				message: "is never cited",
			});

	return findings;
}

const FENCE = /```|~~~/;

function hasFencedCode(markdown: string) {
	return FENCE.test(markdown);
}

// Each pattern needs Markdown's own spacing, so that spoken text such as "3 * 4", "#1"
// or "__init__" passes. A false match would cost the user a repair or the whole run.
const MARKDOWN: [name: string, pattern: RegExp][] = [
	["fenced code", FENCE],
	["code marks", /`/],
	["bold", /\*\*[^\s*][^\n]*?\*\*|(?<!\w)__[^\s_][^_\n]*\s[^_\n]*__(?!\w)/],
	[
		"italics",
		/(?<![\w*])\*[^\s*](?:[^*\n]*[^\s*])?\*(?![\w*])|(?<!\w)_[^\s_](?:[^_\n]*[^\s_])?_(?!\w)/,
	],
	["strikethrough", /~~[^\s~]/],
	["a horizontal rule", /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/m],
	["a heading", /^\s*#{1,6}\s/m],
	["a list", /^\s*[-*+]\s/m],
	// Two items, because one line of speech can start with "12. ".
	["a numbered list", /^\s*\d{1,3}[.)]\s[\s\S]*^\s*\d{1,3}[.)]\s/m],
	["a link", /\[[^\]\n]+\]\([^)\n]+\)/],
	["a quote", /^\s*>/m],
	["a table", /^\s*\|/m],
];

function findMarkdown(text: string) {
	return MARKDOWN.find(([, pattern]) => pattern.test(text))?.[0];
}
