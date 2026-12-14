# ElevenLabs for Lessons

Research for [#6](https://github.com/xolace-official/skillcast/issues/6) on the [Wayfinder map #1](https://github.com/xolace-official/skillcast/issues/1). Checked against ElevenLabs and Convex docs on 2026-12-14. ElevenLabs changes models and prices often, so check the linked pages again before building.

Standing constraints from the map: audio is generated server-side in Convex actions on the first play of a Lesson, cached by content hash in Convex file storage, paid for by Xolace during the beta, with a per-user monthly cap on audio characters. The input is the Lesson's **Listening script** (see `GLOSSARY.md`), not the reader text.

## Answer in brief

- **Model:** `eleven_multilingual_v2` as the default. It is the API's default model, ElevenLabs calls it "most stable on long-form generations", and it supports request stitching. `eleven_v4` is the quality alternative at the same price, but it is three months old, is documented mainly through the Text to Dialogue API, and has no documented stitching support. Use `eleven_flash_v2_5` only if cost matters more than quality: it costs half as much. Do not use `eleven_v3`: it caps requests at 5,000 characters and does not support request stitching.
- **Price:** $0.08 per 1,000 characters for v2, v3 and v4, and $0.04 for Flash and Turbo. Every self-serve plan works out to the same $0.08 rate.
- **Cost per Lesson:** a Lesson of 800 to 1,500 words is about 4,800 to 9,000 characters. That costs **about $0.38 to $0.72 (about $0.55 typical)** on Multilingual v2 or v4, or $0.19 to $0.36 on Flash v2.5. This assumes about 6 characters per word, counting spaces and punctuation.
- **Limits per request:** 10,000 characters on Multilingual v2, 40,000 on Flash v2.5, 100,000 on v4 and 5,000 on v3. A typical Lesson fits in one Multilingual v2 request. Split it anyway: into sections of about 2,500 to 4,000 characters, cut at paragraph boundaries. Shorter sections cost less to retry, and shorter generations drift less.
- **Stitching:** generate the sections one after another. Pass the `request-id` response headers of up to the last 3 sections as `previous_request_ids`. The IDs must be under 2 hours old, and each request must finish before its ID can be used. Then join the MP3 bytes.
- **Format:** `mp3_44100_128` (the default; about 0.96 MB a minute, so 5 to 10 MB per Lesson) or `mp3_44100_64` for half the size. Both play in AVPlayer and `expo-audio`. Opus saves space but is a poor fit for iOS playback.
- **Concurrency:** Multilingual v2 and v4 allow 5 concurrent requests on Creator, 10 on Pro and 15 on Scale or Business. Flash allows twice that. Exceeding the limit returns HTTP 429 `too_many_concurrent_requests`. The JS SDK retries 408, 429 and 5xx errors twice by default.
- **Streaming:** `/v1/text-to-speech/{voice_id}/stream` returns audio as it is generated, so playback could start in about a second. But the MVP stores audio and plays it from Convex storage. Convex actions cannot stream a response to the phone and save it at the same stage without an HTTP-action proxy. The simplest MVP: generate the whole Lesson, store it, and show a "Preparing audio" state for the 10 to 40 seconds this takes. A middle ground is to store and publish section by section, so playback starts after the first section.
- **Convex:** run the generation in an action. The Convex runtime allows 30 minutes, Node actions allow 10 minutes, and a Lesson takes well under a minute. Save the result with `ctx.storage.store(blob)`. The `_storage` table records `sha256`, `size` and `contentType`. Free plans include 1 GB of storage and 1 GB of egress a month. Professional plans include 100 GB and 50 GB. A 7 MB Lesson played 150 times uses about 1 GB of egress.

## 1. Models

Source: [Models](https://elevenlabs.io/docs/models), [Text to Speech capabilities](https://elevenlabs.io/docs/overview/capabilities/text-to-speech), [Eleven v4](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/eleven-v4), [v4 changelog, 2026-09-28](https://elevenlabs.io/docs/changelog/2026/9/28).

| model_id | Characters per request | Latency (median) | Price per 1K characters | Fit for spoken Lessons |
|---|---|---|---|---|
| `eleven_multilingual_v2` | 10,000 | not stated (higher than Flash) | $0.08 | **Default.** "Most stable on long-form generations", meant for "professional and e-learning content". It is the API's default `model_id`. Its number normalization is good, which helps with versions and figures in Lessons. |
| `eleven_v4` | 100,000 | not stated | $0.08 | Highest quality, 90+ languages, with "reliable speaker preservation across long text generations". The changelog positions it for "content creation and long-form audio" through the **Text to Dialogue API**. The launch page shows it on the plain TTS endpoint. It has no Style or Speed settings and no SSML, and the docs note its behavior "may shift after launch". The stitching guide's code uses `eleven_v4`, but no page states that v4 supports stitching. **Run a listening test before choosing it.** |
| `eleven_flash_v2_5` | 40,000 | ~100 ms | $0.04 | Half the price. Built for agents and bulk conversion, with lower quality than v2 or v4. Text normalization is off by default, so set `apply_text_normalization: "on"`. |
| `eleven_v3` | 5,000 | not stated | $0.08 | Previous generation, for dramatic delivery. "Request Stitching is not available for the `eleven_v3` model." **Avoid.** |
| `eleven_v4_turbo`, `eleven_v3_conversational`, `eleven_flash_v2` | (see the docs) | ~100 to 165 ms | $0.04 | Real-time and agent models. Not needed: Lesson audio is generated once and cached. |
| `eleven_turbo_v2_5`, `eleven_turbo_v2` | | | | Deprecated. Use the Flash models instead. |

Latency matters little here: Lesson audio is generated once per content hash, so quality and cost should decide the model. Multilingual v2 is the low-risk default, and v4 is worth an A/B listening test on one real Lesson. They cost the same, so the choice comes down to quality and stitching support.

**Voice:** the voice library holds 10,000+ shared voices, but the free tier cannot use them through the API. Pick one stock or library narrator voice for the beta and fix its `voice_id` in server config. The map lists bring-your-own voice keys (rakazo) as out of scope for the MVP. Pin `voice_settings`: `stability` defaults to 0.5, `similarity_boost` to 0.75, `style` to 0 (non-zero values add latency) and `speed` to 1. Make `model_id`, `voice_id` and `voice_settings` part of the content hash, so that changing any of them generates new audio. Output is nondeterministic. `seed` makes it repeatable on a best-effort basis only.

## 2. Pricing and cost per Lesson

Source: [API pricing](https://elevenlabs.io/pricing/api).

| Plan | Monthly price | Characters included (v2, v3, v4) | Characters included (Flash or Turbo) | Effective $ per 1K characters (v2, v3, v4) |
|---|---|---|---|---|
| Free | $0 | 10,000 | 20,000 | — (no commercial rights) |
| Starter | $6 | 75,000 | 150,000 | $0.080 |
| Creator | $22 | 275,000 | 550,000 | $0.080 |
| Pro | $99 | 1,238,000 | 2,475,000 | $0.080 |
| Scale | $299 | 3,738,000 | 7,475,000 | $0.080 |
| Business | $990 | 12,375,000 | 24,750,000 | $0.080 |

The included allowance on every plan works out to the list price: **$0.08 per 1K characters** for v2, v3 and v4, and **$0.04** for Flash. Plans differ in concurrency, output formats and seats, not in unit price. Extra usage is bought as pay-as-you-go credits "at your plan's rate", which expire after 12 months. The page gives no separate overage price. The `character-cost` response header reports what each request actually cost, so log it per Lesson.

**Estimate for a typical Lesson.** Assumptions: 800 to 1,500 words, with 1,150 as the midpoint, and about 6 characters per English word, counting spaces and punctuation. The Listening script rewrite turns code into speech, which can make it slightly longer than the reader text.

| Lesson length | Characters | Listening time (~150 wpm) | Multilingual v2 or v4 | Flash v2.5 |
|---|---|---|---|---|
| 800 words | ~4,800 | ~5.3 min | ~$0.38 | ~$0.19 |
| 1,150 words | ~6,900 | ~7.7 min | **~$0.55** | ~$0.28 |
| 1,500 words | ~9,000 | ~10 min | ~$0.72 | ~$0.36 |

How many Lessons each plan's allowance voices at about 6,900 characters each: Creator about 40, Pro about 180, Scale about 540 and Business about 1,790. A Course of 10 to 20 Lessons that someone listens to in full costs about **$5.50 to $11** on Multilingual v2. Caching by content hash means each unique Lesson is paid for once, however many times it is played. If Courses are shared across users, which is still an open question, the cost per user falls further.

A per-user cap of 100,000 characters a month allows about 14 typical Lessons and costs at most $8 per user per month. Count characters at the point of generation. A cache hit should not count against the cap. Whether it should is a product decision.

## 3. Long scripts: chunking and stitching

Source: [Create speech API reference](https://elevenlabs.io/docs/api-reference/text-to-speech/convert), [Request stitching guide](https://elevenlabs.io/docs/developers/guides/cookbooks/text-to-speech/request-stitching).

The `POST /v1/text-to-speech/{voice_id}` body accepts:

- `previous_text` and `next_text`: the text on either side of this request, used for continuity. `previous_text` is ignored if `previous_request_ids` is also sent.
- `previous_request_ids` and `next_request_ids`: "A maximum of 3 request_ids can be sent". More than 3 returns a 400 error.

Stitching rules from the guide:

1. Generate the chunks **in order, one at a time**. Read the `request-id` response header. In the JS SDK, call `elevenlabs.textToSpeech.convert(voiceId, {...}).withRawResponse()` and read `response.rawResponse.headers.get("request-id")`.
2. Send the next request with `previousRequestIds: requestIds.slice(-3)`, the nearest ID last.
3. IDs "should be no older than two hours". When streaming, read the whole response body before using its ID.
4. Stitching does not work with `enable_logging: false` (zero-retention mode, which is for Enterprise only).
5. Not available on `eleven_v3`.
6. To regenerate one bad section, send `previous_request_ids` and `next_request_ids` from its neighbours, as long as they are under 2 hours old. After that, fall back to `previous_text` and `next_text`.

Recommended chunking for Lessons:

- Split the Listening script at paragraph boundaries into sections of about 2,500 to 4,000 characters, never cutting a sentence. A typical Lesson becomes 2 or 3 sections. Ideally the Listening script already has its own sections. Then they can be the unit of the "audio per section with checkpoints" design, matching oyelo (see §7).
- Do not run sections of one Lesson in parallel: stitching needs each previous ID before the next request. Parallelism comes from running different Lessons at once, capped below the plan's concurrency limit.
- Checkpoint each finished section by storing its blob and saving `{storageId, requestId, characterCost, index}`. A retry then resumes from the first missing section. Request IDs expire after 2 hours, so a resume after that uses `previous_text`.
- Join the sections into one file by concatenating the MP3 byte streams, as the stitching guide does with its buffers. MP3 frames stand alone, so the result plays. Keep the output format and bitrate the same across sections. Alternatively, keep the sections as separate files and queue them in the player.

## 4. Output format for iOS

Source: SDK enum `TextToSpeechConvertRequestOutputFormat` in [`elevenlabs-js` v2.82.0](https://github.com/elevenlabs/elevenlabs-js) (released 2026-12-08), and the API reference.

The available formats are `mp3_22050_32`, `mp3_24000_48`, `mp3_44100_32/64/96/128/192`, `opus_48000_32/64/96/128/192`, `pcm_*`, `wav_*`, `ulaw_8000` and `alaw_8000`. The default is `mp3_44100_128`. MP3 at 192 kbps needs Creator or above. PCM or WAV at 44.1 kHz needs Pro or above.

- **Use MP3.** AVPlayer, and therefore `expo-audio`, plays it natively, including progressive download from a URL. `mp3_44100_128` is about 0.96 MB a minute, so a typical Lesson is about 7 MB. `mp3_44100_64` is about 0.48 MB a minute (about 3.7 MB) and still sounds fine for a single narrator. Either is reasonable. 64 kbps halves storage and egress.
- Opus would be smaller, but AVPlayer does not play Ogg Opus files natively. PCM and WAV files are about 10 times larger.

## 5. Streaming, and whether playback can start early

Source: [Stream speech API reference](https://elevenlabs.io/docs/api-reference/text-to-speech/stream). SDK: `textToSpeech.stream(voiceId, request)` returns `ReadableStream<Uint8Array>`. `streamWithTimestamps` also exists.

- `POST /v1/text-to-speech/{voice_id}/stream` returns audio as it is generated. ElevenLabs recommends it for "real-time playback". So yes, the endpoint lets playback start before a section is finished.
- The catch is the architecture. Skillcast plays audio from Convex file storage, but the ElevenLabs stream reaches the Convex action, not the phone. Early playback would need one of these:
  - **(a)** An HTTP action that proxies the stream to the phone while saving a copy. HTTP action responses can be up to 100 MiB and can stream. This is harder to build: the app has to play a live response while the server saves it, and a reconnect partway through is hard to handle.
  - **(b)** Publish section by section. Store section 1, give the app its URL, and keep generating. Playback starts after the first section, about 3,000 characters, which takes a few seconds. The app plays the sections as a queue. This fits the checkpoint design well.
  - **(c)** Generate the whole Lesson, then publish it. The simplest option, with a wait of about 10 to 40 seconds. Not measured, so time it in a spike.
- Recommendation for the MVP: (c), or (b) if the wait proves too long in testing. Leave (a) until later.
- `/with-timestamps` returns character-level timing alongside the audio. It could later drive read-along highlighting in the Lesson reader. It is not needed for the MVP.

## 6. Convex storage and action limits

Source: [Convex limits](https://docs.convex.dev/production/state/limits), [Storing files](https://docs.convex.dev/file-storage/store-files), [Serving files](https://docs.convex.dev/file-storage/serve-files), [File metadata](https://docs.convex.dev/file-storage/file-metadata).

| Limit | Value | Effect on Lesson audio |
|---|---|---|
| Action timeout | 30 min (Convex runtime), 10 min (Node runtime) | Plenty. A Lesson takes well under a minute. |
| Action memory | 64 MiB (Convex runtime), 512 MiB by default (Node) | A 7 to 10 MB MP3 buffered in memory fits in either. Buffering sections one at a time keeps memory use low. |
| Concurrent actions | 64 (Free or Starter), 256 to 512 (Professional) | Not the bottleneck. ElevenLabs allows 5 to 15 concurrent requests. |
| HTTP action response size | 100 MiB | Matters only for the proxy option (a). |
| Function arguments and return values | 16 MiB (5 MiB for Node action arguments) | Never pass audio bytes through mutations. Store the blob in the action and pass the `Id<"_storage">`. |
| Included file storage | 1 GB (Free), 100 GB (Professional) | About 140 Lessons at 7 MB on Free, or about 280 at 64 kbps. |
| Included file egress per month | 1 GB (Free), 50 GB (Professional) | Each full play downloads the whole file. **This is the first limit the Free plan will hit.** |

- `ctx.storage.store(blob)` in an action returns an `Id<"_storage">`. Store it on the Lesson's audio record from a mutation. Set the blob type to `audio/mpeg`.
- `_storage` documents record `sha256` (of the file bytes), `size` and `contentType`. The cache key must be a hash of the *inputs* (Listening script text, `model_id`, `voice_id`, `voice_settings`, `output_format`), because audio generated twice from the same text differs. The `sha256` field is useful only for checking files.
- `ctx.storage.getUrl(id)` URLs have no expiry and work for anyone who has them. To revoke access, delete the file. The Convex docs do not say whether these URLs support HTTP Range requests, which AVPlayer uses to seek. **Check this in the spike.** If Range is unsupported, seeking in long files may suffer.
- Concurrency control: before generating, take a per-content-hash "generating" lock in a mutation. Then two first plays of the same Lesson do not pay twice.

## 7. Reference repos

### oyelo (`~/Developer/XolaceInc/sample apps/oyelo-main`, Swift, bring-your-own-key, calls ElevenLabs from the device)

**Request** (`Oyelo/Providers/SpeechProviders.swift:129-168`):

- Plain `POST /v1/text-to-speech/{voice}?output_format=mp3_44100_128`. The body holds only `text`, `model_id`, `previous_text` and `next_text`.
- No `voice_settings`, no `seed` and no `previous_request_ids`. `docs/API-NOTES.md:21` says: "No request-ID stitching or remote-history recovery is implemented."
- It reads the `request-id` and `character-cost` headers and checks that the bytes really are MP3.
- Default model `eleven_multilingual_v2`, marked "Recommended" in `ProviderCatalog.swift:81-90`. Default voice George (`JBFqnCBsd6RMkjVDRZzb`, `Shared/Article.swift:28-47`).

**Sections** (`Oyelo/Core/TextChunker.swift:6-101`):

- Hard limit of 3,000 UTF-8 bytes. The section sizes ramp up: `opening: [400, 900, 1_800], steady: 3_000`, so the first section is small and playback can start soon.
- Splits into sentences with `NLTokenizer` and packs them greedily. A sentence is cut only if it is longer than the hard limit.
- Markdown headings start new sections (`ArticleChapterPlanner.swift`).
- A "fewer sections" mode uses a flat 3,000-byte budget.
- Continuity: `previous_text` and `next_text` carry the full text of the sections on either side (`GenerationController.swift:260-279`). The usage log counts those context characters separately.

**Checkpoints** (`GenerationController.swift`):

- Before each request it writes `pending-request.json` (lines 306-312).
- After the response it:
  1. writes `chunk-NNNNN.mp3`
  2. checks the file opens with `AVAudioFile` and has a positive duration
  3. writes `chunk-NNNNN.json` with the input hash, audio SHA-256, duration, `requestID`, byte count and reported character cost
  4. deletes the journal.
- The input hash is SHA-256 of the voice configuration JSON with sorted keys, a 0 byte, then the section text (lines 503-510).
- When the job restarts, it checks every checkpoint again and keeps the sections that pass.
- If a journal exists but its section has no audio, the request is "ambiguous": ElevenLabs may already have charged for it. The job stops until the user agrees to a retry.
- If the text or configuration changes, the job throws `changedNarration` rather than splitting the text again silently.

**Retries and concurrency:**

- There are no automatic retries.
- 4xx responses and 429 stop the job. Network errors and 5xx responses are "ambiguous".
- One request at a time, one article at a time, with a 180 s watchdog on each section.

**Joining:** never. Each section stays its own MP3. `AVQueuePlayer` plays them in order on a timeline built from each section's duration (`Oyelo/Playback/PlaybackController.swift:35, 739-753`).

**Cost estimate** (`Oyelo/Core/NarrationPricing.swift:58-153`, rates checked 2026-10-01 against the API pricing page):

- Characters are counted as `text.unicodeScalars.count`.
- Rate per 1,000 characters: $0.08 for `eleven_multilingual_v2`, `eleven_v3` and `eleven_v4`. $0.04 for the Flash, Turbo, `v4_turbo` and `v3_conversational` models.
- It prices only the sections that have no audio yet.
- It excludes the context characters, retries and taxes.
- These rates match the current pricing page (§2).

**Prepare for listening** (`Oyelo/Core/NarrationPreparation.swift`): an LLM rewrites the article with `gpt-4.1-mini` or `gemini-2.5-flash`, or with Apple's on-device Foundation Models. The prompt asks for faithful narration, keeps headings, smooths lists and links, and turns code listings into one or two spoken sentences. This is the counterpart of Skillcast's Listening script, which Skillcast generates on the user's machine.

**Lessons for Skillcast:**

- Copy the shape: input hash per section, checkpoint after a verified write, resume from the first missing section, never re-split silently, and store and play sections separately.
- Server-side, add what oyelo lacks: `previous_request_ids` stitching, fixed `voice_settings`, and bounded retries of 429 and 5xx errors with backoff.
- The "ambiguous request" guard matters less when Xolace pays, but log `character-cost` for every request.

### rakazo (`~/Developer/XolaceInc/sample apps/rakazo-main`, TypeScript, bring-your-own voice keys)

- **ElevenLabs adapter** (`packages/adapters/src/elevenlabs-voice.ts:22-83`):
  - Hard-codes `MODEL = "eleven_flash_v2_5"` and `FORMAT = "mp3_44100_64"`.
  - Sends a plain `POST /v1/text-to-speech/{voiceId}` with `{ text, model_id }` and a 60 s deadline.
  - Has no voice settings, no continuity parameters and no streaming. That suits short chat replies, not Lessons.
- **Voices:**
  - `GET /v1/voices` checks the key and lists the voices, each mapped to `{id, label: name, description: accent · description}`.
  - When a user connects a key, the server checks it, picks the first voice if none was chosen, encrypts the key and stores a per-user credential with a default voice preference (`apps/api/src/voice.ts:112-225`).
  - The voice comes from the request, else the bot's voice, else the default (`resolveVoiceTarget`).
- **Text cleanup** (`packages/core/src/speech-text.ts`):
  - `speakable()` turns code blocks into "(a TypeScript code block)", URLs into "a link" and table rows into comma-separated cells.
  - `toUtterances()` splits text into pieces of 12 to 320 characters, and the web player fetches one piece ahead of playback.
  - Skillcast's Listening script should do this cleanup upstream, so the server gets clean text.
- **Lessons for Skillcast:** the bring-your-own-key and voice-picker pattern applies only after the MVP. For the beta, use one voice chosen by Xolace. rakazo's 64 kbps MP3 is evidence that 64 kbps is acceptable for speech.

## 8. JS SDK notes

[`@elevenlabs/elevenlabs-js`](https://github.com/elevenlabs/elevenlabs-js) v2.82.0, Node 18 or later. It reads `ELEVENLABS_API_KEY` from the environment.

- `textToSpeech.convert(voiceId, body)` and `textToSpeech.stream(voiceId, body)` both return `HttpResponsePromise<ReadableStream<Uint8Array>>`. Add `.withRawResponse()` to read the `request-id` and `character-cost` headers.
- Defaults: a timeout of **240 s** per request (`timeoutInSeconds`) and **2 retries** (`maxRetries`) on 408, 429 and 5xx errors, with exponential backoff from 1 s that honours `Retry-After`.
- An action that uses the SDK may need `"use node"`, which limits it to 10 minutes. A plain `fetch` to the REST endpoint works in the default Convex runtime.

## Open questions for the spike

1. Listening test of `eleven_multilingual_v2` against `eleven_v4` on a real Listening script. Does v4 accept `previous_request_ids` on `/v1/text-to-speech`?
2. Measure the time to generate a 7,000-character Lesson, which decides between option (b) and (c).
3. Do Convex storage URLs serve HTTP Range requests, so that AVPlayer can seek?
4. Which plan for the beta: Creator ($22, concurrency 5, about 40 Lessons) or Pro ($99, concurrency 10, about 180 Lessons)? Add pay-as-you-go credits on top as needed.
