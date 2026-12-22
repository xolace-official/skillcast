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

---

# Visual design direction (#22)

> **Decided: look 5, "Mix · Studio type"** (`looks/mix.tsx`, `makeMix("studio")`). The Editorial palette with the Native and Studio parts listed under "Mix" below, set in Geist and Geist Mono. Lime is not the default: it becomes one of the colour themes users can pick later.

**Question** ([wayfinder ticket #22](https://github.com/xolace-official/skillcast/issues/22)): what does the accepted variant D flow look like? That covers type and fonts (code in Listings included), colour (Skill type accents, Listing verdicts, light and dark), the Library tile and Course cover, spacing and density, the player controls and mini-player, and how much is HeroUI Native's default theme.

**Plan:** three *looks* on variant D. The flow and behaviour are unchanged, and each look redraws the screens through one slot contract, `looks/kit.tsx`. On variant D the pink bar's arrows cycle the looks, and ☀︎ / ☾ toggles light and dark. Every look has both schemes.

![contact sheet](shots/contact-sheet.jpg)

| | **1 · Native** (`looks/native.tsx`) | **2 · Editorial** (`looks/editorial.tsx`) | **3 · Studio** (`looks/studio.tsx`) |
| --- | --- | --- | --- |
| Idea | A first-party iOS app, like Podcasts or Books. Lean on HeroUI and the system. | A literary journal. Courses are books, Lessons are chapters. | A developer tool, like Linear or a terminal. The Skill is code, so show it. |
| HeroUI | Default light / dark themes, Tabs and Button unchanged | Custom `editorial-*` themes: warm paper `#F5F0E6` / ink `#16130F`, oxblood accent | Custom `studio-*` themes: near-black `#0B0B0C`, lime accent `#C8F560` |
| Type | SF Pro plus `ui-monospace` | Sentient (serif, headings and transcript) plus Satoshi (UI), from Fontshare | Geist plus Geist Mono, with mono labels and kickers |
| Library tile | Gradient artwork with a soft radial highlight and an SF Symbol per Skill type | Matted book cover in a per-type ink, titled in serif | Bordered card with a type tag and a seeded waveform |
| Course header | Centred artwork, title and blue "Play all" | Tracked eyebrow, 38 pt serif title, italic lede, ink "Play all" | Mono path `~/.claude/skills/tdd`, a stats grid, lime "PLAY ALL" |
| Lesson rows | Numbered tiles plus a ▶ circle | "Part I" headings, serif numerals, hairlines | `// 01 —` headings, "LESSON 01" kicker, progress waveform, square ▶ with live bars |
| Listing | Card with verdict pill, GitHub palette | Figure with a 3 px verdict rule, Vitesse palette | Editor frame (`listing_01.ts`, verdict tag, copy, gutter), GitHub palette |
| Listen mode | Artwork, scrubber that grows while dragged, 72 pt play | Large serif clock, hairline seek, teleprompter transcript | 48-bar waveform scrubber, square ±15, glowing lime play |
| Mini-player | Floating capsule, artwork plus "−remaining" | Inverted ink bar | Bordered 60 pt bar with live bars |

Polish shared by all three (`looks/polish.tsx`): press scale 0.97 on a 120 ms ease-out, a spring-sliding segmented thumb, haptics, a transcript whose active paragraph follows playback (tap to seek), and a small regex highlighter. These were borrowed from the sample apps surveyed for this ticket (clarity, Oyelo, Mora, t3code and others).

## Run

```sh
xcrun simctl openurl booted "skillcast://prototype-screens?variant=D&look=native&scheme=light"
#                                                         look = native | editorial | studio
#                                                         scheme = light | dark
```

The fonts load at runtime (`useFonts`), so the existing dev build works and no rebuild is needed.

## Findings for the build

- RN 0.88's `backgroundImage` style (CSS `linear-gradient` / `radial-gradient`) gives cover artwork without `expo-linear-gradient`.
- Uniwind `className` didn't reliably style a Reanimated `Animated.View`. Animate an outer view and put the classes on a plain inner `View`.
- Custom HeroUI themes are `@variant` blocks in `global.css`, registered with `extraThemes` in `metro.config.js` and switched with `Uniwind.setTheme`. Navigation headers still need hex colours, through `ThemeProvider` (see #14's finding).
- The variable Satoshi and Sentient TTFs take `fontWeight` directly on iOS. Geist from `@expo-google-fonts` needs one family name per weight.
- The Listen labels show estimated durations (such as 2:00) while the real audio is 1:06, because every Lesson plays the one file.

## Mix (looks 4 and 5)

After reviewing looks 1–3, the picks were combined into one layout (`looks/mix.tsx`). It comes in two type settings so the fonts can be compared directly: **look 4** uses Editorial type (Sentient and Satoshi), **look 5** uses Studio type (Geist and Geist Mono). Everything else is identical.

![mix contact sheet](shots/mix-contact-sheet.jpg)

| Screen | Taken from |
| --- | --- |
| Palette | Editorial: paper and ink, oxblood accent, light and dark |
| Library | Editorial matted book covers, plus Native's SF Symbol per Skill type on the cover and Studio's dotted type pill under it |
| Course header | Native's centred cover (the book cover without its title), Editorial's text (eyebrow, title, italic lede), then Studio's stats card, Play all button and full-width segment |
| Lessons tab | Studio's rows: `// 01 —` Module headings, "LESSON 01" kicker, waveform progress, square ▶ with live bars |
| Rules tab | Editorial's pull-quote Rules |
| Lesson, Read | Studio's full-width segment, Native's Rule callout, Studio's Listing frame with Native's verdict symbols (✓ Good, ✕ Avoid) |
| Lesson, Listen | Native's player (cover, scrubber that grows while dragged, transport, Listing chips) and the highlighted transcript |
| Not specified, chosen to fit | Editorial's Lesson title block, Studio's Sources line, Previous / Next and mini-player (with a small cover thumbnail) |

```sh
xcrun simctl openurl booted "skillcast://prototype-screens?variant=D&look=mix-studio&scheme=light"   # or look=mix-editorial
```

**Colour decision:** the Mix keeps the Editorial accent (oxblood light, salmon dark) on every button. Studio's lime was tried on the Studio buttons and set aside for later, as one of the colour themes users will be able to pick.
