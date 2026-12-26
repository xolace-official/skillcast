# Do Convex storage URLs answer HTTP Range requests, so iOS can stream and seek a Lesson?

Research for [#29](https://github.com/xolace-official/skillcast/issues/29) (map [#1](https://github.com/xolace-official/skillcast/issues/1)). Researched 2026-12-26.

## Answer

**Yes, confirmed on the dev deployment and in Convex's source.** The storage route parses `Range`, answers `206` with `Content-Range`, and always sends `Accept-Ranges: bytes`. That covers what Apple asks of a server. In the live test below, AVPlayer on macOS streamed a real Lesson and seeked in it without trouble.

**The Free plan's 1 GB a month is confirmed**, and it is a hard cap covering all data egress, not only files. Range requests are metered by the bytes delivered, not the whole file.

**Recommendation:** keep the MP3s in Convex storage and use plain `getUrl` URLs. To save egress, download each Lesson once to a file on the phone with `expo-file-system` and play that file on replay. Don't proxy audio through an HTTP action. Move to R2 only if first plays alone approach 1 GB a month.

## Sources

- [`get-convex/convex-backend`](https://github.com/get-convex/convex-backend/tree/632fb26de891414644a512ea7a9f03566ed4e7d3) at commit `632fb26` (2026-12-26). Files are cited below as `cvx:<path>:<lines>`. It also holds the source of the Convex docs.
- Convex docs: [Limits](https://docs.convex.dev/production/state/limits), [Usage limits](https://docs.convex.dev/production/usage-limits), [Serving files](https://docs.convex.dev/file-storage/serve-files), [HTTP actions](https://docs.convex.dev/functions/http-actions#limits), [Log streams](https://docs.convex.dev/production/integrations/log-streams/). Also the [pricing FAQ](https://www.convex.dev/pricing/faq).
- Apple: [`AVError.Code.serverIncorrectlyConfigured`](https://developer.apple.com/documentation/avfoundation/averror-swift.struct/code/serverincorrectlyconfigured), [`isByteRangeAccessSupported`](https://developer.apple.com/documentation/avfoundation/avassetresourceloadingcontentinformationrequest/isbyterangeaccesssupported), [Safari Web Content Guide (archived)](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/CreatingVideoforSafarioniPhone/CreatingVideoforSafarioniPhone.html).
- Cloudflare: [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [S3 API compatibility](https://developers.cloudflare.com/r2/api/s3/api/), [presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/). Also the [Convex R2 component](https://github.com/get-convex/r2) README and source at `f15c830`.
- Package source from a local install: `expo-audio@58.0.12`, `expo-asset@58.0.21`, `expo-file-system@58.0.18`, cited as `pkg:<package>/<path>`. Also the [Expo SDK 58 FileSystem docs](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/).
- Earlier notes: `docs/research/expo-audio.md` (branch `research/expo-audio`) and `docs/research/elevenlabs.md` (branch `research/elevenlabs`).

## Live test on the dev deployment

Run on 2026-12-26 against the hosted dev deployment, with a real prototype Lesson (`routes.conversational.v2.mp3` on `prototype/listening-script`): 180.7 seconds, 128 kbps, 2,891,484 bytes. The file and the temporary functions were deleted afterwards.

| Request (`curl`, HTTP/2) | Result |
| --- | --- |
| No `Range` | `200`, `accept-ranges: bytes`, whole file, bytes match |
| `HEAD` | `200`, `accept-ranges: bytes`, correct `content-length` |
| `bytes=0-1` | `206`, `content-range: bytes 0-1/2891484`, bytes match |
| `bytes=1000000-1999999` | `206`, correct `content-range`, bytes match |
| `bytes=2000000-` | `206`, `content-range: bytes 2000000-2891483/2891484`, bytes match |
| `bytes=-128` (suffix) | **`500`** `InternalServerError` |
| `bytes=2891484-` (starts past the end) | `206` with an empty body, where the HTTP spec asks for `416` |
| `bytes=0-9,100-109` | `416` |

`cache-control` was `private, max-age=2592000`, there was no `ETag`, and Cloudflare reported `cf-cache-status: DYNAMIC` (not cached at the edge). After the file was deleted, the URL returned `404`.

**AVPlayer** (a small Swift program on macOS, two runs, streaming the storage URL):

| | Run 1 | Run 2 |
| --- | --- | --- |
| Ready to play | 1.06 s | 0.96 s |
| Playing | 1.79 s | 1.59 s |
| Exact seek to 2:30, playing again | 0.61 s | 0.74 s |
| Bytes transferred (access log) | 2,891,484 | 2,891,484 |

The seekable range was the whole Lesson. Each run transferred exactly one file, including the seek, and the second run (a new process) transferred it all again. Not tested: a physical iPhone, `expo-audio` itself, and replay within one process.

## 1. What Convex storage URLs do

The *Serving files* page says nothing about ranges. The *Log streams* page does: for "Range requests: When a client requests a specific byte range (e.g. `Range: bytes=0-1023`), only the bytes in that range are reported" in `storage_api_bandwidth` events. The code settles the rest.

| Request | Response in `storage_get` (`cvx:crates/local_backend/src/storage.rs`) |
| --- | --- |
| No `Range` | `200`, `Content-Type`, `Content-Length`, `Cache-Control`, `Accept-Ranges: bytes`, `Digest` (lines 206-226) |
| One range | `206`, `Content-Range`, `Content-Length` of the part, `Content-Type`, `Cache-Control`, `Accept-Ranges: bytes` (lines 158-204) |
| Several ranges | `416`: "Convex only supports a single range because underlying AWS S3 only supports a single range" |
| A `Range` header that doesn't parse | Treated as no range: `200` with the whole file |

- **Caching.** `Cache-Control` is `private` with a `max-age` of 30 days: "Storage GETs are immutable. Browser can cache for a long time" (`storage.rs:57-58`). The handler sets no `ETag` or `Last-Modified`, and does not read `If-Range` or `If-None-Match`. So there is no `304` path. A layer in front of the hosted service could add headers.
- **URL lifetime.** The URL is `{origin}/api/storage/{uuid}`, with no signature or expiry (`cvx:crates/file_storage/src/core.rs:191-206`). Docs: "anyone with the URL can access the file" and "To revoke a shared URL, delete the file". The same file keeps the same URL unless the deployment's canonical origin changes.
- **Content type.** The response repeats the type saved at upload. The URL has no `.mp3` extension, so store the blob as `audio/mpeg`.
- **Two edge cases, inferred from the code:**
  - Suffix ranges (`bytes=-500`) look broken. The handler passes `u64::MAX` as the file length, so the start lands far past the end of the file. From the code, the result should be an empty `206`. The hosted service returned a `500`.
  - A range that ends past the file (`bytes=0-99999999`) should return the right bytes, but `Content-Range` repeats the requested end instead of the real last byte. Not tested (`core.rs:307-318`, [`headers` 0.4.0](https://github.com/hyperium/headers/blob/headers-v0.4.0/src/common/content_range.rs)).
  - Neither stopped AVPlayer from playing and seeking in the live test.

## 2. What Apple needs from the server

- **The rule.** "HTTP servers hosting media files for iOS must support byte-range requests, which iOS uses to perform random access in media playback" (*Safari Web Content Guide*). The page is archived and written for Safari. I found no current AVFoundation page that states the rule for `AVURLAsset` as directly.
- **Apple's own check** (same page): `curl --range 0-99 <url> -o /dev/null` should report 100 bytes. "If it downloads the entire file, you may need to update the media server."
- **Without ranges.** `AVError.serverIncorrectlyConfigured` (-11850) means "The configuration of the HTTP server that streams the media resource isn't correct", and "might indicate that the server doesn't support byte range requests". The resource-loader docs agree: without byte-range access for incrementally loaded media, "loading of the resource may fail". So the documented risk is that playback fails, not only that seeking gets slow. Apple says "might" and "may", so failure isn't guaranteed for every file.
- **Request pattern.** Apple doesn't document it. One [Apple forum post](https://developer.apple.com/forums/thread/125943) (by a developer, not Apple staff) logs `bytes=0-1`, then the full length, then an overlapping tail range, for an MP4. In our live test an MP3 cost exactly one file per play, seek included.

## 3. Free plan limits and what counts as egress

The ticket's 1 GB a month is **correct**. From *Limits*, applied per team across all its projects:

| | Free | Starter |
| --- | --- | --- |
| File storage | 1 GB total | 1 GB, then $0.033 per GB a month |
| Data egress | 1 GB a month total | 1 GB a month, then $0.132 per GB |
| Function calls | 1,000,000 a month total | 1,000,000 a month, then $2.20 per million |

Prices are for US regions. Other regions cost 1.3x.

**Going over on Free.** "Free has hard resource caps" (*Limits*). In practice: "we'll send you notification emails as you approach a resource limit. If you exceed the resource limit for an extended period of time, your deployment may return HTTP errors in response to function calls" (pricing FAQ). So too much audio could take down the **whole backend**, not only playback. Convex doesn't define "extended period", and I found no statement of the plan's reset day.

**What counts:**

| Traffic | Counted? | Source |
| --- | --- | --- |
| Serving a storage URL | Yes, plus one function call per request | *Limits*: egress "Includes serving user files", and "file accesses count as function calls" |
| A `Range` request | Only the bytes delivered | *Log streams*; metered per chunk of at most 32 KiB (`core.rs:107`, `335-378`) |
| An abandoned download | Only the bytes delivered before it closed | *Log streams* |
| `ctx.storage.get()` in a function | Yes | *Limits*: "accessing user files inside functions" |
| Outgoing `fetch` bodies from actions | Yes | *Usage limits*: "outgoing fetch requests"; `cvx:crates/isolate/src/environment/action/fetch.rs:108` |
| Generating and restoring backups | Yes | *Limits* |
| `ctx.storage.store()` | No: tracked as ingress, which isn't in the data-egress metric | `cvx:crates/isolate/src/environment/action/storage.rs:84-88`, `cvx:crates/model/src/usage_limits/types.rs:156-158` |

**Does an HTTP action that returns a file count twice?** It counts at least once, for the storage read. The docs suggest a second count: `network_egress_bytes` is "the bytes sent to clients or external services", and it "contributes to Data egress" (*Log streams*). But in the open-source code that figure is filled only by outgoing `fetch` calls, and I found nothing that meters HTTP action responses. Hosted billing isn't public, so **plan for twice, but treat it as unconfirmed**.

**What 1 GB buys.** A 2.5-minute Lesson at 128 kbps is 2.4 MB, so 1 GB is about **415 full plays a month** (about 345 at 3 minutes). At 64 kbps it is about 830. These figures use 10^9 bytes and ignore overlapping ranges, backups and everything else that uses egress. They replace the 150 plays in the ElevenLabs note, which assumed 7 MB Lessons.

## 4. Alternatives, and ways to save egress

| Option | Convex egress | Replay | Complexity |
| --- | --- | --- | --- |
| Plain `getUrl` streaming | About one file per play | Assume it costs again | None |
| (a) HTTP action serving ranges | One to two times the bytes sent | Costs again | Medium |
| (b) R2 component | One upload per Lesson, then none | Free | Medium: second vendor and four environment variables |
| (c) Download, then play the local file | One file per Lesson per device | **Free** | Low |

### (a) HTTP action that serves ranges

- It is possible: the action reads `Range` and returns its own `206`. Responses are limited to 100 MiB and the runtime has 64 MiB of memory (*HTTP actions*), so a 2 to 4 MB Lesson fits.
- `ctx.storage.get()` takes no range. It always opens the file from byte 0 (`cvx:crates/isolate/src/environment/action/storage.rs:144-147`). `blob.slice()` works, but it reads and discards everything before the start (`cvx:npm-packages/udf-runtime/src/09_file.ts:57-86`), and those bytes are metered. A seek near the end therefore reads almost the whole file.
- Forwarding the `Range` header in a `fetch` to the storage URL avoids that. It only repeats what the storage URL already does, with extra action compute.
- The one real gain is an auth check on every request. It never saves egress.

### (b) Cloudflare R2 component

- **Price.** Free each month: 10 GB of storage, 1 million Class A operations and 10 million Class B operations (`GetObject` is Class B). "There are no charges for egress for any storage class." Paid Standard storage is $0.0185 per GB a month.
- **Range.** R2's `GetObject` supports `Range`.
- **URLs.** `r2.getUrl()` returns a signed URL that lasts 15 minutes by default and 7 days at most. A URL that expires while a Lesson is paused could break later range requests, so set `expiresIn` well above the Lesson length. Permanent URLs need a public custom domain. The README warns against `r2.dev` in production.
- **Convex egress.** Playback costs none. Each `r2.store()` from an action uploads the file with an outgoing `PUT`, which should count once as fetch egress (inferred, not tested). That puts the cap at about 415 *newly voiced* Lessons a month, instead of 415 plays.
- **Work.** A Cloudflare account, a bucket and an API token, four environment variables, and changes to the store and serve code.

### (c) Download the whole file before playing

**`downloadFirst: true` (one option in expo-audio):**

- It saves the file through `expo-asset` as `ExponentAsset-{md5 of the URL}.mp3` in the app's caches directory (`pkg:expo-asset/ios/AssetModule.swift`). If that file exists, no request is made. Convex URLs are stable, so **replay costs no egress**, even after an app restart, until iOS clears the cache. `expo-asset` documents "no guarantee" that files persist between sessions.
- It would not work as a cache with R2 signed URLs, because each new signature is a new cache key.
- **Gotcha:** the iOS code ignores the HTTP status. An error response would be saved as the `.mp3` and reused on every later play.
- If the download fails, it falls back to streaming the original URL, with only a console warning (`pkg:expo-audio/src/utils/resolveSource.ts`).
- It gives no progress, and playback waits for the whole file.

**`expo-file-system` (recommended):**

- `File.downloadFileAsync(url, destination, options)` rejects on any non-2xx status, and on iOS moves the file into place only after success (`pkg:expo-file-system/src/File.ts`). It has `onProgress` and `signal`.
- The app picks the file name, so key it by storage ID or audio content hash instead of the URL, and give it an `.mp3` extension. That also works with R2.
- `Paths.cache` "can be deleted by the system when the device runs low on storage". `Paths.document` is "safe from being deleted by the system", but the app must then clean up. `Paths.cache` fits the MVP.
- Seeking in a local file needs no network and doesn't depend on Range support at all. Downloaded Lessons also play offline.

**First play.** Either wait for the file (2 to 4 MB), or stream and download at the same time, which costs egress twice. Waiting is cheaper and simpler. The trade-off is that a Lesson abandoned after 10 seconds costs a full download.

**Plain streaming and replay.** The 30-day `Cache-Control` permits caching, but I found no Apple statement that `AVURLAsset` keeps progressive media between plays. Assume it doesn't until measured.

## Recommendation

1. Store Lessons in Convex as `audio/mpeg` and return `getUrl` from an authorized query.
2. Before playing, look for the local file. If it is missing, download it with `File.downloadFileAsync` to `Paths.cache`, then play it. If the download fails, fall back to streaming the `getUrl` URL, which relies on Range support.
3. Consider 64 kbps, which halves both storage and egress.
4. Watch data egress in the Convex dashboard. If first plays approach 1 GB a month, compare Starter ($0.132 per extra GB, no code change) with R2.

## Not confirmed

- Whether an HTTP action response is billed on top of the storage read.
- How long a Free team can stay over the cap before errors start, and when the monthly allowance resets.
- The exact ranges AVPlayer requests for an MP3, and whether it caches between plays within one app session.
- The same behaviour on a physical iPhone through `expo-audio`.
