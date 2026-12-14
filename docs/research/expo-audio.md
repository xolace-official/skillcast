# Can expo-audio play Lessons in the background with lock-screen controls on Expo 58?

Research for [#7](https://github.com/xolace-official/skillcast/issues/7) (map [#1](https://github.com/xolace-official/skillcast/issues/1)). Researched 2026-12-14.

## Answer

**Yes.** `expo-audio` 58.0.x (the SDK 58 version) covers everything the mobile MVP's audio player needs. That includes background playback, Now Playing metadata and lock-screen controls, streaming from a remote HTTPS URL with optional headers, playback rate, and seeking. It needs a dev build with the config plugin. No third-party player is needed.

One thing must be checked during the build: **Convex storage URLs must answer HTTP Range requests** so that iOS can stream and seek. Plain `ctx.storage.getUrl` URLs are the likely path. An HTTP-action proxy that returns the whole blob probably fails this check.

## Sources

- `expo-audio@58.0.12` package source (TypeScript, Swift, Kotlin, config plugin, CHANGELOG), read from a local install. Upstream: [`expo/expo/packages/expo-audio`](https://github.com/expo/expo/tree/main/packages/expo-audio). Files are cited below as `pkg:<path>`.
- [Expo SDK 58 Audio docs](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)
- [Convex docs: Serving files](https://docs.convex.dev/file-storage/serve-files)
- [react-native-track-player README](https://github.com/doublesymmetry/react-native-track-player)
- This repo: `apps/native/package.json`, `apps/native/app.json`
- Reference repo: `~/Developer/XolaceInc/sample apps/t3code-main/apps/mobile`

## Current state of this repo

- `apps/native` is on `expo ~58.1.0`, `react-native 0.88.1`, with `expo-dev-client` installed. **`expo-audio` is not installed yet.** Install it with `npx expo install expo-audio`, which resolves to 58.0.x.
- `app.json` has no `expo-audio` plugin entry and no `ios.infoPlist.UIBackgroundModes`.

## 1. Background playback

Setup takes two parts: build-time config and a runtime audio mode.

**Build-time (config plugin).** `expo-audio` ships a config plugin with these options: `microphonePermission`, `recordAudioAndroid`, `enableBackgroundPlayback` (default `true`) and `enableBackgroundRecording` (default `false`) (`pkg:plugin/src/withAudio.ts`).
- iOS: when background playback is on, the plugin appends `audio` to `UIBackgroundModes` in Info.plist. You don't need to add it by hand.
- Android: the plugin adds `FOREGROUND_SERVICE` and `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, and declares `expo.modules.audio.service.AudioControlsService` with `foregroundServiceType="mediaPlayback"`.
- By default the plugin also writes `NSMicrophoneUsageDescription` and the Android `RECORD_AUDIO` permission. Skillcast doesn't record, so turn both off. Otherwise App Review may ask why the app wants the microphone.

Recommended `app.json` plugin entry:

```json
["expo-audio", {
  "enableBackgroundPlayback": true,
  "enableBackgroundRecording": false,
  "microphonePermission": false,
  "recordAudioAndroid": false
}]
```

Then run `expo prebuild` or a new dev build. A JS reload is not enough, because this changes native config.

**Runtime (audio session).** Call `setAudioModeAsync` before playing:

```ts
await setAudioModeAsync({
  playsInSilentMode: true,          // default true; Lessons should play with the ringer switch off
  shouldPlayInBackground: true,     // default false; keeps the session active when backgrounded
  interruptionMode: 'doNotMix',     // or 'doNotMixPersistent'; required for lock-screen controls
});
```

- `shouldPlayInBackground` is documented as "Whether the audio session stays active when the app moves to the background", default `false` (`pkg:src/Audio.types.ts` `AudioMode`).
- `interruptionMode` defaults to `mixWithOthers`. The docs say lock-screen controls require `doNotMix` or `doNotMixPersistent`: "Without this, the OS might not associate lock screen controls with your player" (`pkg:src/AudioModule.types.ts` `setActiveForLockScreen`). `doNotMixPersistent` (new in 58.0.0) stops other apps from resuming on their own when Skillcast pauses, which fits podcast-style listening (`pkg:CHANGELOG.md` 58.0.0).
- Android (not in the MVP, but relevant later): without `setActiveForLockScreen`, background audio "will stop after approximately 3 minutes" because of an OS limit (`pkg:src/Audio.types.ts`).

## 2. Lock screen and Now Playing

This is supported natively on iOS through `MPNowPlayingInfoCenter` and `MPRemoteCommandCenter` (`pkg:ios/MediaController.swift`).

- `player.setActiveForLockScreen(active, metadata?, options?)`, `player.updateLockScreenMetadata(metadata)` and `player.clearLockScreenControls()`. Only one player or playlist can own the lock screen at a time (`pkg:src/AudioModule.types.ts`).
- `AudioMetadata`: `title`, `artist`, `albumTitle`, `artworkUrl`. The native side downloads and caches the artwork (`pkg:ios/MediaController.swift`). A natural mapping is Lesson title to `title`, Course name to `artist` or `albumTitle`, and a Course image (if any) to `artworkUrl`.
- `AudioLockScreenOptions`: `showSeekForward`, `showSeekBackward`, `showNextTrack`, `showPreviousTrack`, `isLiveStream`, and (new in 58.0.10) `seekForwardIntervalSeconds` / `seekBackwardIntervalSeconds`. The intervals default to 10 s, and iOS draws the number into the skip glyph (`pkg:src/AudioConstants.ts`, `pkg:CHANGELOG.md` 58.0.10).
- The remote commands are handled in native code, so they work while JS is suspended. Play, pause and toggle are always enabled. The scrubber (`changePlaybackPositionCommand`) is enabled unless the stream is live. Skip ±N s and next/previous are enabled by the options (`pkg:ios/MediaController.swift` `enableRemoteCommands`).
- Now Playing info includes elapsed time, duration, and the current playback rate. So the lock-screen scrubber stays accurate at 1.5x (`pkg:ios/MediaController.swift` `MPNowPlayingInfoPropertyPlaybackRate`).
- Two limits on iOS:
  - Next and previous work only on an `AudioPlaylist`. A single `AudioPlayer` reports `supportsNextTrack = false`.
  - When next/previous are shown, the skip-interval buttons are turned off, because iOS shows one or the other. A single-file Lesson with ±15 s skip buttons is the simplest lock-screen layout.

## 3. Streaming from a remote URL (Convex storage)

- `AudioSource` accepts `{ uri, headers?, name? }`. `uri` can be an HTTPS URL (`pkg:src/Audio.types.ts`).
- iOS passes `headers` to `AVURLAsset` as `AVURLAssetHTTPHeaderFieldsKey` (`pkg:ios/AudioUtils.swift`). Android sets them as default request properties on the HTTP data source (`pkg:android/.../AudioModule.kt`). So a bearer token can be sent if the URL is private.
- **Gotcha:** `downloadFirst: true` downloads the file through `expo-asset` `downloadAsync()`, which does not forward `headers` (`pkg:src/utils/resolveSource.ts` `resolveSourceWithDownload`). Either don't combine `downloadFirst` with headers, or download the file yourself first.
- `preferredForwardBufferDuration` (seconds) can be set per player to tune buffering (`pkg:src/Audio.types.ts`).
- **What Convex gives us:** URLs from `ctx.storage.getUrl` are capability URLs: "anyone with the URL can access the file without further authentication". They are revoked only by deleting the file. For per-request authorization, Convex recommends HTTP actions instead, but "HTTP action responses are currently limited to 100 MiB", and their example returns the whole blob (Convex docs, *Serving files*).
- **Open risk:** iOS `AVPlayer` streams and seeks progressive files (MP3/M4A) with byte-range requests. Convex's docs don't say whether storage URLs or HTTP-action responses support `Range`. Checking this takes one `curl -r 0-99 -I <url>` against a real storage URL. It belongs to the server audio pipeline ticket. If `getUrl` supports Range, plain `getUrl` URLs (no headers, unguessable, scoped by the query that returns them) are the simplest MVP path.

## 4. Playback rate and seeking

- `player.setPlaybackRate(rate, pitchCorrectionQuality?)` or `player.playbackRate = x`. The iOS range is 0.0 to 2.0 and the Android range is 0.1 to 2.0. `shouldCorrectPitch` and `PitchCorrectionQuality` (`'low' | 'medium' | 'high'`) keep the voice natural at 1.25x, 1.5x and 2x (`pkg:src/AudioModule.types.ts`, `pkg:src/Audio.types.ts`). Rates above 2x are not possible.
- `player.seekTo(seconds, toleranceMillisBefore?, toleranceMillisAfter?): Promise<void>`. The tolerances apply on iOS only and allow exact seeks (`pkg:src/AudioModule.types.ts`).
- `useAudioPlayerStatus(player)` reports `currentTime`, `duration`, `playing`, `isBuffering`, `isLoaded` and `didJustFinish`. Events arrive every `updateInterval` ms (default 500) (`pkg:src/Audio.types.ts`).

## 5. One file per Lesson or chunked audio

expo-audio supports both.

- **One file per Lesson** (recommended): use a single `AudioPlayer`. You get a true Lesson-length scrubber on the lock screen, ±N s skip buttons, and one seek timeline. This is the simplest option and matches "the smallest part of a Course that someone reads or listens to on its own" (GLOSSARY: Lesson).
- **Several files per Lesson** (for example, one file per section, voiced with checkpoints in the oyelo style): use `useAudioPlaylist` / `createAudioPlaylist`, backed by `AVQueuePlayer` on iOS. The docs describe it as gapless. Lock-screen support for playlists is new in 58.0.0 (`pkg:CHANGELOG.md`). Methods are `next`, `previous`, `skipTo`, `seekTo`, `add`, `insert`, `remove` and `clear`, with a `trackChanged` event (`pkg:src/AudioModule.types.ts`, `pkg:ios/AudioPlaylist.swift`). Trade-offs:
  - The lock-screen elapsed time and duration cover the **current chunk**, not the whole Lesson. A whole-Lesson progress bar in the app has to be computed in JS from known chunk durations.
  - `seekTo` works within the current track. Seeking across the Lesson means `skipTo(i)` plus `seekTo(offset)`.
  - Lock-screen metadata is set once per playlist. To change the title per section, call `updateLockScreenMetadata` from a `trackChanged` listener. That requires JS to run in the background, which it does while audio is playing, but it is one more thing that can go wrong.
- Recommendation for the server audio pipeline: voice in chunks if that helps retries, then **concatenate into one file per Lesson before storing**. The player stays a single `AudioPlayer`, and the content hash covers one asset.

## 6. How t3code uses expo-audio

t3code (`apps/mobile`, `expo-audio` 58.0.11) uses it for **foreground** playback of voice recordings and audio file previews, so it is not a model for background playback:

- In its plugin config, `enableBackgroundPlayback: false`. It sets `UIBackgroundModes: ["audio"]` by hand, but only for video picture-in-picture (`app.config.ts`).
- `setAudioModeAsync({ interruptionMode: 'doNotMix', playsInSilentMode: true, shouldPlayInBackground: false, allowsRecording })`, followed by `setIsAudioActiveAsync(true)` (`src/lib/audioSession.ts`).
- It pauses on any `AppState` change away from `active` (`src/features/files/AudioFilePreview.tsx`). It does not use `setActiveForLockScreen`.
- Patterns worth copying:
  - `createAudioPlayer(uri, { updateInterval: 500 })`, wrapped in `useReleasingSharedObjectWithLifecycle` so the native player is released on unmount (`src/features/voice-input/usePlaybackAudioPlayer.ts`).
  - A ±15 s seek UI driven by `useAudioPlayerStatus`.
  - Seeking back to 0 when replaying after `didJustFinish`.
  - A single owner for the shared iOS audio session. The owner calls `player.pause(false)` so expo-audio does not deactivate the session 100 ms after pause while another media owner holds it (`src/lib/audioSession.ts`). Skillcast has only one audio owner, so it probably doesn't need this machinery.

## 7. Alternative if expo-audio falls short

Nothing found requires an alternative. If one is needed later (for example, for built-in offline caching), the candidate is **react-native-track-player v5** (`@rntp/player`):
- It is a ground-up rewrite that requires React Native 0.76 or later with the New Architecture and bridgeless mode. SDK 58 (RN 0.88, New Architecture always on) meets that on paper, but nothing confirms it has been tested on SDK 58.
- It offers background playback, lock-screen and notification controls, and built-in caching.
- **Licensing:** "Free for non-commercial use. Commercial use requires a license." v4 (Apache-2.0) is frozen.
- That license cost and risk is another reason to stay on expo-audio.

## Suggested player recipe for the MVP (iOS)

```ts
// once, at player startup
await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMixPersistent' });

const player = useAudioPlayer({ uri: lessonAudioUrl }, { updateInterval: 500 });
const status = useAudioPlayerStatus(player);

// when the Lesson starts playing
player.setActiveForLockScreen(true,
  { title: lesson.title, artist: course.title },
  { showSeekForward: true, showSeekBackward: true, seekForwardIntervalSeconds: 15, seekBackwardIntervalSeconds: 15 });
player.shouldCorrectPitch = true;
player.setPlaybackRate(1.5, 'high');
```

## Open questions handed on

- Does Convex storage serve `Range` requests? This decides whether plain `getUrl` streaming works, and belongs to the server audio pipeline ticket.
- One file per Lesson or chunks: this research recommends concatenating to one file on the server. The final call belongs to the server audio pipeline ticket.
