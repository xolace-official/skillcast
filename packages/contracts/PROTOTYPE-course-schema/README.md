# PROTOTYPE: Course schema (throwaway, never merged)

Answers the wayfinder ticket "Course schema: what is the shape of a Course?" (xolace-official/skillcast#2).

- `course.ts`: draft Zod schema (`GeneratedCourse`, `CourseUpload`) plus `checkCourse()`, the checks JSON Schema can't express.
- `tdd.course.ts`: a Course hand-generated from the real `tdd` Skill in `fixtures/tdd/`.
- `build.ts`: plays the CLI's part (Source file manifest, upload envelope), validates, runs the broken-Course scenarios, writes
  `course.schema.json` (draft-7, what `--json-schema` gets), `tdd.course.generated.json`, `tdd.upload.json` and `viewer.html`.

Run: `pnpm exec tsx packages/contracts/PROTOTYPE-course-schema/build.ts`, then open `viewer.html`.
