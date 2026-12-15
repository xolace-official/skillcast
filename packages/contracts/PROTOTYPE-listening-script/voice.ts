// PROTOTYPE — throwaway. Voices a chosen set of Listening scripts with ElevenLabs and records
// timing, request ids and character cost in out/audio.json. Budget-aware: the prototype key is on
// the free tier (10K characters a month).
// Run: pnpm exec tsx packages/contracts/PROTOTYPE-listening-script/voice.ts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const env = Object.fromEntries(
  readFileSync(join(root, ".env.local"), "utf8")
    .split("\n")
    .filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
);
const KEY = env.ELEVENLABS_API_KEY;
const VOICE = { id: "XrExE9yKIg1WjnnlVkGX", name: "Matilda" }; // premade, informative_educational

const scripts: any[] = JSON.parse(readFileSync(join(here, "out/scripts.json"), "utf8"));
const script = (lesson: string, policy: string) => scripts.find((s) => s.lesson === lesson && s.policy === policy);
const paras = (lesson: string, policy: string) => script(lesson, policy).sections.join("\n\n").split(/\n\n+/);

// Each clip is one or more sections voiced in order; later sections are stitched to earlier ones
// with previous_request_ids, as the product would do for a long Lesson.
type Clip = { id: string; label: string; model: string; sections: string[] };
const excerpt = paras("dynamic-and-group-routes", "conversational").slice(2, 4).join("\n\n");
const tdd = paras("test-behavior", "conversational");
const half = Math.ceil(tdd.length / 2);

const plan: Clip[] = [
  {
    id: "routes.conversational.v2",
    label: "Dynamic routes · Conversational · multilingual v2",
    model: "eleven_multilingual_v2",
    sections: [script("dynamic-and-group-routes", "conversational").sections.join("\n\n")],
  },
  {
    id: "preflight.hybrid.v2",
    label: "Checklist and metadata · Hybrid · multilingual v2",
    model: "eleven_multilingual_v2",
    sections: [script("load-checklist-and-pull-metadata", "hybrid").sections.join("\n\n")],
  },
  {
    id: "tdd.conversational.v4.stitched",
    label: "Test behavior · Conversational · v4, two stitched sections",
    model: "eleven_v4",
    sections: [tdd.slice(0, half).join("\n\n"), tdd.slice(half).join("\n\n")],
  },
  { id: "excerpt.v4", label: "Excerpt · v4", model: "eleven_v4", sections: [excerpt] },
  { id: "excerpt.v4turbo", label: "Excerpt · v4 turbo (half price)", model: "eleven_v4_turbo", sections: [excerpt] },
  {
    id: "excerpt.literal.v2",
    label: "Literal excerpt (code read line by line) · multilingual v2",
    model: "eleven_multilingual_v2",
    sections: [paras("dynamic-and-group-routes", "literal").slice(9, 13).join("\n\n")],
  },
];

async function tts(text: string, model: string, previous: string[]) {
  const t0 = Date.now();
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE.id}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": KEY, "content-type": "application/json", accept: "audio/mpeg" },
      body: JSON.stringify({
        text,
        model_id: model,
        ...(previous.length ? { previous_request_ids: previous.slice(-3) } : {}),
      }),
    },
  );
  const ms = Date.now() - t0;
  if (!res.ok) return { ok: false as const, status: res.status, error: await res.text(), ms };
  const audio = Buffer.from(await res.arrayBuffer());
  return {
    ok: true as const,
    audio,
    ms,
    requestId: res.headers.get("request-id"),
    characterCost: res.headers.get("character-cost"),
  };
}

async function main() {
  const only = process.argv[2];
  mkdirSync(join(here, "out/audio"), { recursive: true });
  const logPath = join(here, "out/audio.json");
  let log: any[] = [];
  try {
    log = JSON.parse(readFileSync(logPath, "utf8"));
  } catch {}
  const total = plan.filter((c) => !only || c.id === only).flatMap((c) => c.sections).join("").length;
  console.log(`Voicing about ${total} characters (before model discounts)`);

  for (const clip of plan.filter((c) => !only || c.id === only)) {
    const ids: string[] = [];
    const parts: any[] = [];
    const buffers: Buffer[] = [];
    for (const [i, text] of clip.sections.entries()) {
      const r = await tts(text, clip.model, ids);
      if (!r.ok) {
        console.log(`  ${clip.id} section ${i + 1}: HTTP ${r.status} ${r.error.slice(0, 300)}`);
        parts.push({ chars: text.length, ms: r.ms, error: `${r.status} ${r.error.slice(0, 500)}` });
        break;
      }
      ids.push(r.requestId ?? "");
      buffers.push(r.audio);
      parts.push({ chars: text.length, ms: r.ms, requestId: r.requestId, characterCost: r.characterCost, bytes: r.audio.length, stitchedTo: ids.slice(0, -1).slice(-3) });
      console.log(`  ${clip.id} section ${i + 1}: ${text.length} chars, ${(r.ms / 1000).toFixed(1)} s, cost ${r.characterCost}, ${(r.audio.length / 1024).toFixed(0)} KB`);
    }
    const file = `out/audio/${clip.id}.mp3`;
    if (buffers.length) writeFileSync(join(here, file), Buffer.concat(buffers));
    log = log.filter((l) => l.id !== clip.id);
    log.push({ ...clip, voice: VOICE.name, file: buffers.length ? file : null, parts });
  }
  writeFileSync(logPath, JSON.stringify(log, null, 2));
}

main();
