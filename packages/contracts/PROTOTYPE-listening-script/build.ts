// PROTOTYPE — throwaway. Builds listen.html: each Lesson as the reader shows it, next to its
// Listening scripts per policy, with audio where it was voiced.
// Run: pnpm exec tsx packages/contracts/PROTOTYPE-listening-script/build.ts, then open listen.html.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadLessons } from "./generate";
import { policies } from "./policies";

const here = dirname(fileURLToPath(import.meta.url));
const data = {
  lessons: loadLessons(),
  scripts: JSON.parse(readFileSync(join(here, "out/scripts.json"), "utf8")),
  audio: JSON.parse(readFileSync(join(here, "out/audio.json"), "utf8")),
  policies: Object.fromEntries(Object.entries(policies).map(([k, v]) => [k, { label: v.label, blurb: v.blurb }])),
};
const html = readFileSync(join(here, "listen.template.html"), "utf8").replace(
  "/*DATA*/null",
  JSON.stringify(data).replace(/</g, "\\u003c"),
);
writeFileSync(join(here, "listen.html"), html);
console.log("wrote listen.html");
