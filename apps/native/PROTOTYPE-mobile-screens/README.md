# PROTOTYPE: Mobile MVP screens

Throwaway. It lives on the `prototype/mobile-screens` branch and is never merged.

**Question** ([wayfinder ticket #14](https://github.com/xolace-official/skillcast/issues/14)): what do the four MVP screens look like, and how do they flow? The screens are the Library, the course overview, the Lesson reader (with code blocks) and the audio player with background playback.

**Plan:** three whole-app flows, each built from a different idea of how reading and listening relate. They run on one throwaway route group, `app/prototype-screens/`, and a floating pink bar switches between them.

| Variant | Idea | Library | Course overview | Lesson | Player |
| --- | --- | --- | --- | --- | --- |
| **A: Reader-first** | Reading is the main act, and audio is an option inside a Lesson. | A list of cards | Modules with numbered Lessons, plus a "13 Rules" index | Reader. Long-press a block to see its Source file lines. | A bar docked at the foot of the Lesson. It expands into controls. There's no global player and no auto-advance. |
| **B: Podcast-style** | A Course is a show and each Lesson is an episode. | Covers with a Play button | A flat episode list. Tapping a row plays it, and a book icon opens the reader. | Reader with a "Now playing" chip | A global mini-player and a full-screen sheet, with "Read along" and "Up next". Auto-advances through the Course. |
| **C: Read / Listen toggle** | One Lesson screen with two modes. | A two-column grid | "Lessons \| Rules" tabs. Each Rule links to the Lesson that teaches it. | Read / Listen tabs. The mode sticks across Lessons. Sources show under every block. | Listen mode shows the controls, the Listening script as captions and Listing chips. |

**D: Combined** came out of reviewing A, B and C:

- **Library:** C's grid.
- **Course overview:** B's episode list without the big cover. Tapping a row opens the Lesson, and the round ▶ plays it without leaving the list. There are also "Lessons | Rules" tabs.
- **Lesson:** C's Read / Listen tabs, with the sticky Previous / Next bar.
- **Player:** audio auto-plays the next Lesson, and in Listen mode the screen follows it. The mini-player shows everywhere except Listen mode. Tapping it opens the playing Lesson in Listen mode, which serves as the full player, so there's no separate player sheet.

## Data

- `data/tdd.upload.json` is the real `CourseUpload` from the Course schema prototype: the tdd Course, with 3 Modules, 6 Lessons and 13 Rules. The other two Library entries are stubs, and both open the tdd Course.
- `data/tdd-lesson.mp3` is one real voiced tdd Lesson (`eleven_v4`, about 66 s) from the Listening script prototype. **Every Lesson plays this one file.**
- The first play of each Lesson simulates on-demand generation with 3.5 s of "Preparing audio". Later plays start at once, as if cached by content hash.
- Playback runs on real `expo-audio`: background playback, Now Playing on the lock screen, ±15 s, and rates from 0.75× to 2×.

## Run

```sh
cd apps/native
npx expo run:ios            # first time only: a dev build that includes expo-audio
# .env still holds the example Convex URL, which varlock rejects. The prototype never calls Convex:
EXPO_PUBLIC_CONVEX_URL=https://prototype-placeholder-123.convex.cloud npx expo start --dev-client
xcrun simctl openurl booted "skillcast://prototype-screens?variant=A"   # or B / C / D
```

## Departures from the decided stack

- The prose renderer is a 40-line stand-in, not `react-native-enriched-markdown`. That package's asset vendoring step wasn't run here, and the renderer was already decided in the Course schema ticket.

## Findings for the build

- Passing HeroUI's `useThemeColor("background")` to a native Stack's `headerStyle` / `headerLargeStyle` hid the large title completely, while `contentStyle` accepted it. Wrap navigation in `ThemeProvider` (DarkTheme / DefaultTheme, chosen by the Uniwind theme) and leave the header background to the system.
- Navigating away from a Lesson doesn't stop the shared player in any variant. B makes that visible with its mini-player. A and C leave it reachable only from the lock screen.
