import type { Block, CourseUpload, Lesson } from "../course";
import { validUpload } from "./upload";

export type BrokenCourse = {
	title: string;
	/** Not a `CourseUpload`: some cases break the schema itself. */
	upload: unknown;
	/** Which of the two checks catches it, and the place it must name. */
	caughtBy: "schema" | "checkCourse";
	where: string;
};

/** `validUpload` broken in one way each. Every upload here must be refused. */
export const brokenCourses: BrokenCourse[] = [
	{
		title: "a Rule cites past the end of its Source file",
		caughtBy: "checkCourse",
		where: 'Rule "lead-with-the-reader", source 2',
		upload: broken(({ course }) => {
			at(course.rules, 0).sources[1] = {
				file: "references/examples.md",
				fromLine: 20,
				toLine: 25,
			};
		}),
	},
	{
		title: "a Rule cites a file outside the Skill",
		caughtBy: "checkCourse",
		where: 'Rule "breaking-changes-first", source 1',
		upload: broken(({ course }) => {
			at(course.rules, 1).sources = [
				{ file: "../code-review/SKILL.md", fromLine: 1, toLine: 5 },
			];
		}),
	},
	{
		title: "a Rule is never taught",
		caughtBy: "checkCourse",
		where: 'Rule "give-a-migration-step"',
		upload: broken((upload) => {
			lesson(upload, "breaking-changes").blocks.pop();
		}),
	},
	{
		title: "a Lesson points at a Rule that doesn't exist",
		caughtBy: "checkCourse",
		where: 'Lesson "write-for-the-reader", block 5',
		upload: broken((upload) => {
			lesson(upload, "write-for-the-reader").blocks.push({
				kind: "rule",
				ruleId: "always-thank-contributors",
			});
		}),
	},
	{
		title: "prose contains fenced code",
		caughtBy: "checkCourse",
		where: 'Lesson "orientation", block 1',
		upload: broken((upload) => {
			prose(upload, "orientation").markdown += "\n\n```sh\ngit tag v2\n```";
		}),
	},
	{
		title: "a Listening script section is too long",
		caughtBy: "checkCourse",
		where: 'Lesson "write-for-the-reader", Listening script section 2',
		upload: broken((upload) => {
			lesson(upload, "write-for-the-reader").listeningScript.sections[1] =
				"a".repeat(4001);
		}),
	},
	{
		title: "two Lessons share an id",
		caughtBy: "checkCourse",
		where: "Module 2, Lesson 2",
		upload: broken((upload) => {
			lesson(upload, "breaking-changes").id = "orientation";
		}),
	},
	{
		title: "a prose block has no source",
		caughtBy: "schema",
		where: "course.modules.0.lessons.0.blocks.0.sources",
		upload: broken((upload) => {
			prose(upload, "orientation").sources = [];
		}),
	},
	{
		title: "the Skill type is unknown",
		caughtBy: "schema",
		where: "course.skillType",
		upload: broken(({ course }) => {
			Object.assign(course, { skillType: "testing" });
		}),
	},
];

function broken(breakIt: (upload: CourseUpload) => void): CourseUpload {
	const upload = structuredClone(validUpload);
	breakIt(upload);
	return upload;
}

function lesson(upload: CourseUpload, id: string): Lesson {
	const lessons = upload.course.modules.flatMap((module) => module.lessons);
	return at(
		lessons.filter((candidate) => candidate.id === id),
		0,
	);
}

function prose(upload: CourseUpload, lessonId: string) {
	const isProse = (block: Block) => block.kind === "prose";
	return at(lesson(upload, lessonId).blocks.filter(isProse), 0);
}

function at<T>(items: T[], index: number): T {
	const item = items[index];
	if (item === undefined) throw new Error(`The fixture has no item ${index}`);
	return item;
}
