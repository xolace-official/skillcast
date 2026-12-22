// PROTOTYPE — throwaway. Real Course data for the mobile screens prototype (wayfinder ticket #14).
// The tdd Course is the real CourseUpload from the Course schema prototype. The other Library
// entries are stubs so the Library isn't a one-row vacuum; they open the tdd Course.
import upload from "./data/tdd.upload.json";

export type SourceRef = { file: string; fromLine: number; toLine: number };
export type ProseBlock = { kind: "prose"; markdown: string; sources: SourceRef[] };
export type CodeBlock = {
  kind: "code";
  language: string;
  code: string;
  verdict: "good" | "bad" | "neutral";
  caption: string;
  sources: SourceRef[];
};
export type RuleBlock = { kind: "rule"; ruleId: string };
export type Block = ProseBlock | CodeBlock | RuleBlock;
export type Rule = { id: string; statement: string; rationale: string; sources: SourceRef[] };
export type Lesson = {
  id: string;
  title: string;
  summary: string;
  blocks: Block[];
  listeningScript: { sections: string[] };
};
export type Module = { id: string; title: string; summary: string; lessons: Lesson[] };
export type Course = {
  title: string;
  summary: string;
  skillType: string;
  rules: Rule[];
  modules: Module[];
};

export const tdd = upload.course as unknown as Course;
export const tddSkill = upload.skill as { name: string; description: string; sourceFiles: { path: string }[] };

export type LibraryEntry = {
  id: string;
  skillName: string;
  title: string;
  summary: string;
  skillType: string;
  lessons: number;
  modules: number;
  readMinutes: number;
  listenMinutes: number;
  addedAgo: string;
  stub?: boolean;
};

export const flatLessons = (c: Course) =>
  c.modules.flatMap((m, mi) => m.lessons.map((l, li) => ({ lesson: l, module: m, moduleIndex: mi, lessonIndex: li })));

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
export const readMinutes = (l: Lesson) =>
  Math.max(
    1,
    Math.round(
      l.blocks.reduce((n, b) => n + (b.kind === "prose" ? words(b.markdown) : b.kind === "code" ? words(b.code) / 2 : 25), 0) / 200,
    ),
  );
// ~870 characters a minute (Listening script ticket).
export const listenSeconds = (l: Lesson) =>
  Math.round((l.listeningScript.sections.join("").length / 870) * 60);

export const fmtDuration = (s: number) => {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
};

export const rule = (id: string) => tdd.rules.find((r) => r.id === id)!;

const all = flatLessons(tdd);
export const library: LibraryEntry[] = [
  {
    id: "tdd",
    skillName: tddSkill.name,
    title: tdd.title,
    summary: tdd.summary,
    skillType: tdd.skillType,
    lessons: all.length,
    modules: tdd.modules.length,
    readMinutes: all.reduce((n, x) => n + readMinutes(x.lesson), 0),
    listenMinutes: Math.round(all.reduce((n, x) => n + listenSeconds(x.lesson), 0) / 60),
    addedAgo: "Today",
  },
  {
    id: "expo-router",
    skillName: "expo-router",
    title: "Navigation with Expo Router",
    summary: "File-based routes, groups, stacks and tabs, and the conventions that keep the app directory clean.",
    skillType: "reference",
    lessons: 9,
    modules: 3,
    readMinutes: 31,
    listenMinutes: 24,
    addedAgo: "2 days ago",
    stub: true,
  },
  {
    id: "app-store-preflight",
    skillName: "app-store-preflight",
    title: "App Store Preflight",
    summary: "Catch the rejections before Apple does: the checklists, the metadata, and how to read a guideline.",
    skillType: "workflow",
    lessons: 7,
    modules: 2,
    readMinutes: 22,
    listenMinutes: 18,
    addedAgo: "Last week",
    stub: true,
  },
  // More stubs for #22, so the grid shows every Skill type accent.
  {
    id: "frontend-design",
    skillName: "frontend-design",
    title: "Distinctive Frontend Design",
    summary: "Aesthetic direction, typography and colour choices that don't read as templated defaults.",
    skillType: "design",
    lessons: 8,
    modules: 3,
    readMinutes: 26,
    listenMinutes: 19,
    addedAgo: "Last week",
    stub: true,
  },
  {
    id: "domain-modeling",
    skillName: "domain-modeling",
    title: "Domain Modeling",
    summary: "A shared language for the codebase: glossaries, ADRs, and the words that should mean one thing.",
    skillType: "other",
    lessons: 5,
    modules: 2,
    readMinutes: 14,
    listenMinutes: 11,
    addedAgo: "2 weeks ago",
    stub: true,
  },
  {
    id: "convex",
    skillName: "convex",
    title: "Convex Functions and Schema",
    summary: "Queries, mutations and actions, validators, indexes, and how data flows to the client.",
    skillType: "reference",
    lessons: 12,
    modules: 4,
    readMinutes: 38,
    listenMinutes: 29,
    addedAgo: "Last month",
    stub: true,
  },
];

export const lessonById = (id: string) => all.find((x) => x.lesson.id === id)!;
export const nextLesson = (id: string) => all[all.findIndex((x) => x.lesson.id === id) + 1];
export const prevLesson = (id: string) => all[all.findIndex((x) => x.lesson.id === id) - 1];
export const lessonNumber = (id: string) => all.findIndex((x) => x.lesson.id === id) + 1;
export const lessonCount = all.length;

// Listing numbers are derived, never stored: Nth code block in the Lesson.
export const listingNumbers = (l: Lesson) => {
  const map = new Map<number, number>();
  let n = 0;
  l.blocks.forEach((b, i) => b.kind === "code" && map.set(i, ++n));
  return map;
};
