import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { z } from "zod";
import { skillFiles, validUpload } from "./fixtures";
import {
	CourseUpload,
	GeneratedCourse,
	generatedCourseJsonSchema,
} from "./index";

const sha256 = (text: string) =>
	createHash("sha256").update(text).digest("hex");

/** Every object schema inside a JSON Schema, with the path to it. */
function objectSchemas(
	node: unknown,
	path = "$",
): { path: string; schema: Record<string, unknown> }[] {
	if (typeof node !== "object" || node === null) return [];
	const schema = node as Record<string, unknown>;
	const nested = Object.entries(schema).flatMap(([key, value]) =>
		objectSchemas(value, `${path}.${key}`),
	);
	return schema.type === "object" ? [{ path, schema }, ...nested] : nested;
}

describe.each([
	["the exported GeneratedCourse JSON Schema", generatedCourseJsonSchema],
	["CourseUpload", z.toJSONSchema(CourseUpload, { io: "input" })],
])("%s", (_name, jsonSchema) => {
	const objects = objectSchemas(jsonSchema);

	test("requires every property", () => {
		expect(objects.length).toBeGreaterThan(5);
		for (const { path, schema } of objects)
			expect(schema.required, path).toEqual(
				Object.keys(schema.properties as object),
			);
	});

	test("closes every object", () => {
		for (const { path, schema } of objects)
			expect(schema.additionalProperties, path).toBe(false);
	});
});

test("the JSON Schema is plain data that `claude --json-schema` can take", () => {
	expect(JSON.parse(JSON.stringify(generatedCourseJsonSchema))).toEqual(
		generatedCourseJsonSchema,
	);
	expect(generatedCourseJsonSchema.$schema).toBe(
		"http://json-schema.org/draft-07/schema#",
	);
});

test("a property the schema doesn't know is rejected, not dropped", () => {
	expect(
		GeneratedCourse.safeParse({ ...validUpload.course, author: "me" }).success,
	).toBe(false);
});

describe("CourseUpload", () => {
	const withOrigin = (origin: unknown) =>
		CourseUpload.safeParse({
			...validUpload,
			skill: { ...validUpload.skill, origin },
		}).success;

	test("accepts the valid fixture unchanged", () => {
		expect(CourseUpload.parse(validUpload)).toEqual(validUpload);
	});

	test("takes a personal, plugin or project Origin", () => {
		expect(withOrigin({ kind: "personal" })).toBe(true);
		expect(withOrigin({ kind: "plugin", name: "release-tools" })).toBe(true);
		expect(withOrigin({ kind: "project", name: "webshop" })).toBe(true);
	});

	test("refuses a plugin or project without a name", () => {
		expect(withOrigin({ kind: "plugin" })).toBe(false);
		expect(withOrigin({ kind: "project", name: "" })).toBe(false);
	});

	test("takes a null model, for a provider that doesn't report one", () => {
		const generator = { ...validUpload.generator, model: null };
		expect(CourseUpload.safeParse({ ...validUpload, generator }).success).toBe(
			true,
		);
	});
});

test("the fixture's manifest describes the fixture's Source files", () => {
	const { sourceFiles, contentHash } = validUpload.skill;
	expect(sourceFiles).toEqual(
		Object.entries(skillFiles).map(([path, text]) => ({
			path,
			sha256: sha256(text),
			lineCount: text.trimEnd().split("\n").length,
			bytes: Buffer.byteLength(text),
		})),
	);
	expect(contentHash).toBe(
		sha256(
			sourceFiles
				.map((file) => `${file.path}\0${file.sha256}`)
				.sort()
				.join("\n"),
		),
	);
});
