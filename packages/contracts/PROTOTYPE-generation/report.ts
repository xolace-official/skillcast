// PROTOTYPE — throwaway (wayfinder #11). Builds report.html from out/runs/*.json: every run's metrics
// and failure modes, and a browser for each generated Course with its cited Source lines.
// Run: pnpm exec tsx packages/contracts/PROTOTYPE-generation/report.ts, then open report.html.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const runsDir = join(here, "out/runs");
const runs = readdirSync(runsDir)
	.filter((f) => f.endsWith(".json"))
	.map((f) => JSON.parse(readFileSync(join(runsDir, f), "utf8")))
	.sort((a, b) => a.source.chars - b.source.chars || a.tag.localeCompare(b.tag));

// Source text per Skill, read again from disk, for the citation pane.
const sources: Record<string, Record<string, string>> = {};
for (const r of runs) {
	if (sources[r.skill] || !r.generated) continue;
	sources[r.skill] = {};
	const paths = new Set<string>();
	const walk = (x: any) => {
		if (Array.isArray(x)) x.forEach(walk);
		else if (x && typeof x === "object") {
			if (typeof x.file === "string" && typeof x.fromLine === "number") paths.add(x.file);
			Object.values(x).forEach(walk);
		}
	};
	walk(r.generated);
	for (const p of paths) {
		try {
			sources[r.skill][p] = readFileSync(resolve(r.dir, p), "utf8");
		} catch {}
	}
}

const data = { runs: runs.map(({ dir, ...r }) => r), sources };
const html = readFileSync(join(here, "report.template.html"), "utf8").replace(
	"/*__DATA__*/null",
	JSON.stringify(data).replace(/</g, "\\u003c"),
);
writeFileSync(join(here, "report.html"), html);
console.log(`Wrote ${join(here, "report.html")} (${runs.length} runs)`);
