// PROTOTYPE — throwaway. Looks 4 and 5: "Mix", the combination picked after reviewing looks 1–3
// (wayfinder ticket #22). One layout, two type settings, so the only difference between the two
// looks is the fonts: Editorial type (Sentient + Satoshi) or Studio type (Geist + Geist Mono).
//
// What comes from where:
//   Palette ............ Editorial: paper and ink, oxblood accent (the Library's base look)
//   Library ............ Editorial book covers + Native's SF Symbol per Skill type + Studio's type pill
//   Course header ...... Native's centred cover, Editorial's text (eyebrow, title, lede),
//                        Studio's stats card, Play all button and full-width segment
//   Buttons from Studio keep Studio's lime (Play all / Listen, row ▶, mini-player ▶)
//   Lessons tab ........ Studio's rows ("// 01 —" headings, kicker, waveform, square ▶)
//   Rules tab .......... Editorial's pull-quote rules
//   Lesson, Read ....... Studio's segment, Native's Rule callout, Studio's Listing frame with
//                        Native's verdict symbols (✓ seal for Good, ✕ octagon for Avoid)
//   Lesson, Listen ..... Native's player (cover, growing scrubber, transport, Listing chips,
//                        highlighted transcript)
//   Not specified, chosen to match: Editorial Lesson title block, Studio Sources, Previous / Next
//   and mini-player.
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Spinner } from "heroui-native";
import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, type TextStyle, View } from "react-native";

import { fmtDuration, listenSeconds, readMinutes, tdd, tddSkill } from "../course-data";
import { usePlayer } from "../player";
import { BAR_HEIGHT, BAR_PAD_BOTTOM, type LookKit, ProseBase, SeekTrack, useScheme, waveform } from "./kit";
import { Code, LiveBars, PALETTES, PressScale, Script, Segmented, tap } from "./polish";

type Type = "editorial" | "studio";

// ---- Type: the only thing that differs between the two looks ----

const G = { r: "Geist_400Regular", m: "Geist_500Medium", s: "Geist_600SemiBold", b: "Geist_700Bold" };
const GM = { r: "GeistMono_400Regular", m: "GeistMono_500Medium", s: "GeistMono_600SemiBold" };

type TypeSet = {
  serifish: boolean;
  nav: Pick<LookKit, "navTitle" | "navLargeTitle">;
  mono: TextStyle;
  monoMedium: TextStyle;
  T: Record<
    | "hero"
    | "title"
    | "listenTitle"
    | "rowTitle"
    | "coverTitle"
    | "quote"
    | "calloutTitle"
    | "reading"
    | "lede"
    | "body"
    | "bodyStrong"
    | "caption"
    | "label"
    | "button"
    | "statNum"
    | "transcript",
    TextStyle
  >;
};

const TYPES: Record<Type, TypeSet> = {
  editorial: {
    serifish: true,
    nav: { navTitle: { fontFamily: "Satoshi", fontWeight: "700" }, navLargeTitle: { fontFamily: "Sentient", fontWeight: "500" } },
    mono: { fontFamily: "ui-monospace" },
    monoMedium: { fontFamily: "ui-monospace", fontWeight: "500" },
    T: {
      hero: { fontFamily: "Sentient", fontSize: 36, lineHeight: 42, fontWeight: "500", letterSpacing: -0.6 },
      title: { fontFamily: "Sentient", fontSize: 30, lineHeight: 36, fontWeight: "500", letterSpacing: -0.4 },
      listenTitle: { fontFamily: "Sentient", fontSize: 23, lineHeight: 28, fontWeight: "500", letterSpacing: -0.3 },
      rowTitle: { fontFamily: "Sentient", fontSize: 18, lineHeight: 23, fontWeight: "500" },
      coverTitle: { fontFamily: "Sentient", fontWeight: "500", letterSpacing: -0.3 },
      quote: { fontFamily: "Sentient-Italic", fontSize: 20, lineHeight: 27 },
      calloutTitle: { fontFamily: "Sentient", fontSize: 18, lineHeight: 24, fontWeight: "500" },
      reading: { fontFamily: "Sentient", fontSize: 18, lineHeight: 29, fontWeight: "400" },
      lede: { fontFamily: "Sentient-Italic", fontSize: 18, lineHeight: 27 },
      body: { fontFamily: "Satoshi", fontSize: 14, lineHeight: 21, fontWeight: "400" },
      bodyStrong: { fontFamily: "Satoshi", fontSize: 14, lineHeight: 20, fontWeight: "600" },
      caption: { fontFamily: "Satoshi", fontSize: 12, lineHeight: 17, fontWeight: "500" },
      label: { fontFamily: "Satoshi", fontSize: 10.5, fontWeight: "700", letterSpacing: 1.8, textTransform: "uppercase" },
      button: { fontFamily: "Satoshi", fontSize: 13, fontWeight: "700", letterSpacing: 1.6, textTransform: "uppercase" },
      statNum: { fontFamily: "Sentient", fontSize: 24, lineHeight: 28, fontWeight: "500" },
      transcript: { fontFamily: "Sentient", fontSize: 21, lineHeight: 31, fontWeight: "400", letterSpacing: -0.2 },
    },
  },
  studio: {
    serifish: false,
    nav: { navTitle: { fontFamily: G.s }, navLargeTitle: { fontFamily: G.b } },
    mono: { fontFamily: GM.r },
    monoMedium: { fontFamily: GM.m },
    T: {
      hero: { fontFamily: G.s, fontSize: 31, lineHeight: 35, letterSpacing: -1 },
      title: { fontFamily: G.s, fontSize: 26, lineHeight: 31, letterSpacing: -0.7 },
      listenTitle: { fontFamily: G.s, fontSize: 21, lineHeight: 26, letterSpacing: -0.5 },
      rowTitle: { fontFamily: G.m, fontSize: 16, lineHeight: 21, letterSpacing: -0.2 },
      coverTitle: { fontFamily: G.s, letterSpacing: -0.6 },
      quote: { fontFamily: G.m, fontSize: 18, lineHeight: 25, letterSpacing: -0.3 },
      calloutTitle: { fontFamily: G.s, fontSize: 16, lineHeight: 22, letterSpacing: -0.2 },
      reading: { fontFamily: G.r, fontSize: 16, lineHeight: 26, letterSpacing: -0.1 },
      lede: { fontFamily: G.r, fontSize: 16, lineHeight: 24 },
      body: { fontFamily: G.r, fontSize: 14, lineHeight: 20 },
      bodyStrong: { fontFamily: G.m, fontSize: 14, lineHeight: 20 },
      caption: { fontFamily: GM.r, fontSize: 11, lineHeight: 16 },
      label: { fontFamily: GM.m, fontSize: 10.5, letterSpacing: 1.2, textTransform: "uppercase" },
      button: { fontFamily: GM.s, fontSize: 12.5, letterSpacing: 1.2, textTransform: "uppercase" },
      statNum: { fontFamily: G.s, fontSize: 20, lineHeight: 24, letterSpacing: -0.4 },
      transcript: { fontFamily: G.m, fontSize: 19, lineHeight: 28, letterSpacing: -0.3 },
    },
  },
};

// ---- Palette: Editorial's paper and ink, plus the few values Studio's components needed ----

const C = {
  light: { bg: "#F5F0E6", fg: "#1E1A15", muted: "#7B7166", accent: "#A23A2C", onAccent: "#FBF8F2", paper: "#FBF8F2", border: "#E2D9C8", codeBg: "#FDFBF6", good: "#3E7B4F", bad: "#B03A2E" },
  dark: { bg: "#16130F", fg: "#EEE6D8", muted: "#A39887", accent: "#E5937A", onAccent: "#16130F", paper: "#1F1B16", border: "#2F2A22", codeBg: "#1A1612", good: "#8CC29A", bad: "#EE8A7E" },
};
const useC = () => C[useScheme()];
// Studio's lime, kept for the buttons taken from Studio (Play all / Listen, the row ▶, the mini-player ▶).
const LIME = "#C8F560";
const ON_LIME = "#0B0B0C";
const limeGlow = (scheme: "light" | "dark") => (scheme === "dark" ? "0 0 22px rgba(200,245,96,0.22)" : "0 1px 0 rgba(60,80,0,0.25), 0 6px 14px -6px rgba(90,120,0,0.45)");

// Per Skill type: Editorial's cover ink, Native's symbol, and a pill colour readable on the page.
const KIND: Record<string, { ink: { light: string; dark: string }; tag: { light: string; dark: string }; symbol: SymbolViewProps["name"]; label: string }> = {
  "best-practices": { ink: { light: "#8E2F25", dark: "#9B3B2F" }, tag: { light: "#8E2F25", dark: "#EE9A86" }, symbol: "checkmark.seal.fill", label: "Best practices" },
  reference: { ink: { light: "#2F5D46", dark: "#35664D" }, tag: { light: "#2F5D46", dark: "#8CC29A" }, symbol: "books.vertical.fill", label: "Reference" },
  workflow: { ink: { light: "#A06A17", dark: "#9C6A1E" }, tag: { light: "#8F5E12", dark: "#E2B86B" }, symbol: "arrow.triangle.branch", label: "Workflow" },
  design: { ink: { light: "#6E3A63", dark: "#7A4470" }, tag: { light: "#6E3A63", dark: "#D9A3CC" }, symbol: "paintpalette.fill", label: "Design" },
  other: { ink: { light: "#3F4A57", dark: "#4A5563" }, tag: { light: "#3F4A57", dark: "#A9B4C2" }, symbol: "square.stack.3d.up.fill", label: "Other" },
};
const kind = (t: string) => KIND[t] ?? KIND.other;
const pad2 = (n: number) => String(n).padStart(2, "0");

export function makeMix(type: Type): LookKit {
  const { T, mono, monoMedium, nav, serifish } = TYPES[type];
  const clock = (s: number) => (serifish ? fmtDuration(s) : `${pad2(Math.floor(s / 60))}:${pad2(Math.floor(s % 60))}`);

  function Cover({ type: t, skill = tddSkill.name, title, width, height, glyph = 0.2 }: { type: string; skill?: string; title?: string; width: number; height: number; glyph?: number }) {
    const scheme = useScheme();
    const k = kind(t);
    if (width < 60) {
      // Thumbnail (mini-player): just the ink and the symbol.
      return (
        <View style={{ width, height, borderRadius: 6, borderCurve: "continuous", backgroundColor: k.ink[scheme], alignItems: "center", justifyContent: "center" }}>
          <SymbolView name={k.symbol} size={width * glyph} tintColor="rgba(251,248,242,0.92)" />
        </View>
      );
    }
    return (
      <View
        style={{
          width,
          height,
          borderRadius: Math.max(10, width * 0.08),
          borderCurve: "continuous",
          backgroundColor: k.ink[scheme],
          padding: width * 0.085,
          justifyContent: "space-between",
          overflow: "hidden",
          backgroundImage: "linear-gradient(90deg, rgba(0,0,0,0.18) 0%, rgba(255,255,255,0.06) 6%, rgba(0,0,0,0) 12%)",
        }}
      >
        <View style={{ gap: 8 }}>
          <Text numberOfLines={1} style={[T.label, { fontSize: Math.max(8.5, width * 0.052), letterSpacing: 1.6, color: "rgba(251,248,242,0.72)" }]}>
            Skillcast · {skill}
          </Text>
          <View style={{ height: 1, backgroundColor: "rgba(251,248,242,0.35)" }} />
        </View>
        <View style={{ gap: width * 0.06 }}>
          <SymbolView name={k.symbol} size={width * glyph} tintColor="rgba(251,248,242,0.92)" />
          {title ? (
            <Text numberOfLines={3} style={[T.coverTitle, { fontSize: width > 140 ? 20 : 17, lineHeight: width > 140 ? 23 : 20, color: "#FBF8F2" }]}>
              {title}
            </Text>
          ) : null}
        </View>
      </View>
    );
  }

  // amber's mat: paper border, concentric radius, a soft double shadow.
  function Matted({ children, radius }: { children: ReactNode; radius: number }) {
    return (
      <View className="bg-surface" style={{ padding: 5, borderRadius: radius, borderCurve: "continuous", boxShadow: "0 1px 2px rgba(40,28,10,0.05), 0 14px 30px -10px rgba(40,28,10,0.28)" }}>
        {children}
      </View>
    );
  }

  function Tag({ t }: { t: string }) {
    const color = kind(t).tag[useScheme()];
    return (
      <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderColor: `${color}55`, backgroundColor: `${color}14`, paddingHorizontal: 6, paddingVertical: 2.5, borderRadius: 5 }}>
        <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color }} />
        <Text style={[T.label, { fontSize: 9.5, letterSpacing: serifish ? 1.2 : 0.6, color }]}>{serifish ? kind(t).label : t}</Text>
      </View>
    );
  }

  function Wave({ seed, n, height, color, progress = 1, idle, gap = 2 }: { seed: string; n: number; height: number; color: string; progress?: number; idle?: string; gap?: number }) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap, height }}>
        {waveform(seed, n).map((b, i) => (
          <View key={i} style={{ flex: 1, height: Math.max(2, b * height), borderRadius: 2, backgroundColor: i / n < progress ? color : (idle ?? color) }} />
        ))}
      </View>
    );
  }

  function PlayGlyph({ size, color }: { size: number; color: string }) {
    const p = usePlayer();
    if (p.preparing) return <Spinner size="sm" />;
    return <SymbolView name={p.playing ? "pause.fill" : "play.fill"} size={size} tintColor={color} />;
  }

  function Seg<V extends string>({ value, onChange, options }: { value: V; onChange: (v: V) => void; options: { value: V; label: string }[] }) {
    return (
      <Segmented
        value={value}
        onChange={onChange}
        height={38}
        inset={3}
        radius={9}
        trackClass="bg-surface border border-border"
        thumbClass="bg-surface-tertiary"
        labelStyle={T.label}
        options={options}
      />
    );
  }

  function StudioButton({ label, onPress }: { label: string; onPress: () => void }) {
    const scheme = useScheme();
    return (
      <PressScale onPress={() => (tap(), onPress())} style={{ height: 48, borderRadius: 10, borderCurve: "continuous", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: LIME, boxShadow: limeGlow(scheme) }}>
        <SymbolView name="play.fill" size={13} tintColor={ON_LIME} />
        <Text style={[T.button, { color: ON_LIME }]}>{label}</Text>
      </PressScale>
    );
  }

  const inline = (c: (typeof C)["light"]) => ({
    base: T.reading,
    bold: serifish ? { fontWeight: "600" as const } : { fontFamily: G.s },
    italic: serifish ? { fontFamily: "Sentient-Italic" } : { fontStyle: "italic" as const },
    code: { ...mono, fontSize: serifish ? 15 : 14, color: c.accent },
  });

  return {
    key: type === "editorial" ? "mix-editorial" : "mix-studio",
    name: type === "editorial" ? "Mix · Editorial type" : "Mix · Studio type",
    themes: { light: "editorial-light", dark: "editorial-dark" },
    nav: {
      light: { background: C.light.bg, text: C.light.fg, tint: C.light.accent, border: C.light.border },
      dark: { background: C.dark.bg, text: C.dark.fg, tint: C.dark.accent, border: C.dark.border },
    },
    ...nav,
    library: { pad: 20, gap: 16, rowGap: 26, tileAspect: 1.36 },
    courseNavTitle: false,
    lessonPad: 22,
    blockGap: 24,

    // Library: Editorial's matted book cover, with Native's symbol on it and Studio's pill under it.
    LibraryTile({ entry, width, onPress }) {
      return (
        <PressScale onPress={onPress} haptic="select" style={{ width, gap: 10 }}>
          <Matted radius={18}>
            <Cover type={entry.skillType} skill={entry.skillName} title={entry.title} width={width - 10} height={(width - 10) * 1.36} />
          </Matted>
          <View style={{ gap: 6, paddingHorizontal: 2 }}>
            <Tag t={entry.skillType} />
            <Text className="text-muted" style={[T.caption, { fontVariant: ["tabular-nums"] }]}>
              {entry.lessons} lessons · {entry.listenMinutes} min listen
            </Text>
          </View>
        </PressScale>
      );
    },

    // Course: Native's centred cover, Editorial's text, Studio's stats, button and segment.
    CourseHeader({ entry, tab, setTab, lessonCount, ruleCount, onPlayAll }) {
      const Stat = ({ k, v }: { k: string; v: string }) => (
        <View style={{ flex: 1, paddingVertical: 10, paddingHorizontal: 12, gap: 4 }}>
          <Text className="text-muted" style={T.label}>
            {k}
          </Text>
          <Text className="text-foreground" style={[T.statNum, { fontVariant: ["tabular-nums"] }]}>
            {v}
          </Text>
        </View>
      );
      return (
        <View style={{ paddingHorizontal: 22, gap: 16, paddingBottom: 10 }}>
          <View style={{ alignItems: "center", paddingTop: 4, paddingBottom: 8 }}>
            <Matted radius={20}>
              <Cover type={tdd.skillType} width={140} height={190} glyph={0.3} />
            </Matted>
          </View>
          <View style={{ gap: 10 }}>
            <Text className="text-accent" style={T.label}>
              {kind(tdd.skillType).label} · from the {tddSkill.name} Skill
            </Text>
            <Text className="text-foreground" style={T.hero}>
              {tdd.title}
            </Text>
            <Text className="text-muted" style={T.lede}>
              {tdd.summary}
            </Text>
          </View>
          <View className="border border-border bg-surface" style={{ flexDirection: "row", borderRadius: 10, borderCurve: "continuous", marginTop: 4 }}>
            <Stat k="Lessons" v={pad2(lessonCount)} />
            <View className="bg-border" style={{ width: 1 }} />
            <Stat k="Listen" v={`${entry.listenMinutes}m`} />
            <View className="bg-border" style={{ width: 1 }} />
            <Stat k="Read" v={`${entry.readMinutes}m`} />
          </View>
          <StudioButton label="Play all" onPress={onPlayAll} />
          <Seg
            value={tab}
            onChange={setTab}
            options={[
              { value: "lessons", label: `Lessons ${pad2(lessonCount)}` },
              { value: "rules", label: `Rules ${pad2(ruleCount)}` },
            ]}
          />
        </View>
      );
    },

    // Lessons tab: Studio.
    ModuleHeading({ title, index }) {
      return (
        <Text className="text-muted" style={[T.label, { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 8 }]}>
          {"// "}
          {pad2(index + 1)} — {title}
        </Text>
      );
    },

    LessonRow({ n, lesson, current, onOpen, onPlay }) {
      const p = usePlayer();
      const c = useC();
      const pr = current && p.duration ? p.currentTime / p.duration : 0;
      return (
        <PressScale onPress={onOpen} scale={0.985} haptic="select">
          <View className="border-t border-border" style={{ marginHorizontal: 22, paddingVertical: 14, flexDirection: "row", gap: 14, alignItems: "center" }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={[T.label, { color: current ? c.accent : c.muted }]}>
                Lesson {pad2(n)}
                {current && p.preparing ? " · preparing…" : current && p.playing ? " · playing" : ""}
              </Text>
              <Text className="text-foreground" style={T.rowTitle}>
                {lesson.title}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ width: 64 }}>
                  <Wave seed={lesson.id} n={16} height={12} color={current ? c.accent : c.muted} progress={current ? pr : 0} idle={`${c.muted}66`} gap={1.5} />
                </View>
                <Text className="text-muted" style={[mono, { fontSize: 11, fontVariant: ["tabular-nums"] }]}>
                  {clock(listenSeconds(lesson))} · {readMinutes(lesson)}m read
                </Text>
              </View>
            </View>
            <PressScale onPress={onPlay} haptic="tap" scale={0.9} hitSlop={10}>
              <View className={current ? undefined : "border border-border bg-surface"} style={{ width: 40, height: 40, borderRadius: 10, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: current ? LIME : undefined }}>
                {current && p.playing ? (
                  <LiveBars playing color={ON_LIME} n={4} h={14} w={2.5} />
                ) : current ? (
                  <PlayGlyph size={13} color={ON_LIME} />
                ) : (
                  <SymbolView name="play.fill" size={12} tintColor={c.fg} />
                )}
              </View>
            </PressScale>
          </View>
        </PressScale>
      );
    },

    // Rules tab: Editorial.
    RuleRow({ n, rule, taughtIn, onPress }) {
      return (
        <PressScale onPress={onPress} scale={0.985} haptic="select">
          <View className="border-t border-border" style={{ marginHorizontal: 22, paddingVertical: 20, gap: 8 }}>
            <Text className="text-accent" style={T.label}>
              Rule {n}
            </Text>
            <Text className="text-foreground" style={T.quote}>
              {rule.statement}
            </Text>
            <Text className="text-muted" style={T.body}>
              {rule.rationale}
            </Text>
            <Text className="text-accent" style={T.caption}>
              Taught in “{taughtIn}” →
            </Text>
          </View>
        </PressScale>
      );
    },

    LessonHeader({ mode, setMode, lesson, module, n }) {
      return (
        <View style={{ gap: 22, marginBottom: 24 }}>
          <Seg
            value={mode}
            onChange={setMode}
            options={[
              { value: "read", label: `Read · ${readMinutes(lesson)} min` },
              { value: "listen", label: `Listen · ${clock(listenSeconds(lesson))}` },
            ]}
          />
          {mode === "read" && (
            <View style={{ gap: 10 }}>
              <Text className="text-accent" style={T.label}>
                Lesson {n} · {module.title}
              </Text>
              <Text className="text-foreground" style={T.title}>
                {lesson.title}
              </Text>
              <Text className="text-muted" style={T.lede}>
                {lesson.summary}
              </Text>
              <View className="bg-accent" style={{ width: 36, height: 2, marginTop: 6 }} />
            </View>
          )}
        </View>
      );
    },

    Prose({ markdown }) {
      const c = useC();
      return <ProseBase markdown={markdown} s={inline(c)} gap={16} bullet="—" />;
    },

    // Studio's editor frame, with Native's verdict symbols in the tag.
    Listing({ block, n }) {
      const scheme = useScheme();
      const c = C[scheme];
      const v =
        block.verdict === "good"
          ? { sym: "checkmark.circle.fill" as const, label: "Good", color: c.good }
          : block.verdict === "bad"
            ? { sym: "xmark.octagon.fill" as const, label: "Avoid", color: c.bad }
            : { sym: "doc.text" as const, label: "Example", color: c.muted };
      const ext = block.language === "typescript" ? "ts" : block.language;
      return (
        <View className="border border-border" style={{ borderRadius: 10, borderCurve: "continuous", overflow: "hidden" }}>
          <View className="bg-surface border-b border-border" style={{ height: 36, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 10 }}>
            <Text className="text-foreground" style={[monoMedium, { fontSize: 12 }]}>
              listing_{pad2(n)}.{ext}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: `${v.color}1F`, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5 }}>
              <SymbolView name={v.sym} size={11} tintColor={v.color} />
              <Text style={[T.label, { fontSize: 9.5, letterSpacing: 0.8, color: v.color }]}>{v.label}</Text>
            </View>
            <View style={{ flex: 1 }} />
            <SymbolView name="doc.on.doc" size={13} tintColor={c.muted} weight="semibold" />
          </View>
          <View style={{ flexDirection: "row", backgroundColor: c.codeBg }}>
            <View style={{ width: 2, backgroundColor: v.color, opacity: block.verdict === "neutral" ? 0 : 0.9 }} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 12, paddingRight: 14, paddingLeft: 8 }}>
              <View style={{ gap: 2 }}>
                <Text style={[mono, { fontSize: 12, lineHeight: 20, color: c.muted, paddingLeft: 30 }]}>{`// ${block.caption}`}</Text>
                <Code
                  code={block.code}
                  language={block.language}
                  gutter
                  palette={scheme === "dark" ? PALETTES.githubDark : PALETTES.githubLight}
                  style={{ ...mono, fontSize: 12, lineHeight: 20 }}
                  gutterStyle={{ color: `${c.muted}99`, width: 18 }}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      );
    },

    // Native's Rule callout: tinted card with a seal.
    RuleCallout({ rule, n }) {
      const c = useC();
      return (
        <View className="bg-accent/10" style={{ borderRadius: 16, borderCurve: "continuous", padding: 16, flexDirection: "row", gap: 12 }}>
          <SymbolView name="checkmark.seal.fill" size={22} tintColor={c.accent} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text className="text-accent" style={T.label}>
              Rule {n}
            </Text>
            <Text selectable className="text-foreground" style={T.calloutTitle}>
              {rule.statement}
            </Text>
            <Text selectable className="text-muted" style={T.body}>
              {rule.rationale}
            </Text>
          </View>
        </View>
      );
    },

    Sources({ refs }) {
      return (
        <Text className="text-muted" numberOfLines={1} style={[mono, { fontSize: 10.5, marginTop: 8, opacity: 0.85 }]}>
          ↳ {refs.map((r) => `${r.file}:${r.fromLine}-${r.toLine}`).join("  ")}
        </Text>
      );
    },

    // Native's player, on the Mix cover.
    ListenPanel({ lesson, module, mine, onPlay, onListing }) {
      const p = usePlayer();
      const c = useC();
      const listings = lesson.blocks.filter((b) => b.kind === "code");
      return (
        <View style={{ gap: 22 }}>
          <View style={{ alignItems: "center", gap: 18, paddingTop: 4 }}>
            <View style={{ transform: [{ scale: mine && p.playing ? 1 : 0.94 }] }}>
              <Matted radius={22}>
                <Cover type={tdd.skillType} width={170} height={230} glyph={0.3} />
              </Matted>
            </View>
            <View style={{ alignItems: "center", gap: 4 }}>
              <Text className="text-foreground" style={[T.listenTitle, { textAlign: "center" }]}>
                {lesson.title}
              </Text>
              <Text className="text-muted" style={[T.body, { fontSize: 15 }]}>
                {module.title}
              </Text>
            </View>
          </View>
          {mine ? (
            <View style={{ gap: 18 }}>
              <SeekTrack style={{ paddingVertical: 10 }}>
                {(pr, dragging) => (
                  <View style={{ gap: 8 }}>
                    <View className="bg-foreground/15" style={{ height: dragging ? 14 : 7, borderRadius: 7, overflow: "hidden" }}>
                      <View className="bg-foreground" style={{ height: "100%", width: `${pr * 100}%`, opacity: dragging ? 0.95 : 0.75 }} />
                    </View>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Text className="text-muted" style={[T.caption, { fontVariant: ["tabular-nums"] }]}>
                        {clock(pr * p.duration)}
                      </Text>
                      <Text className="text-muted" style={[T.caption, { fontVariant: ["tabular-nums"] }]}>
                        −{clock(Math.max(0, p.duration * (1 - pr)))}
                      </Text>
                    </View>
                  </View>
                )}
              </SeekTrack>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8 }}>
                <Pressable onPress={p.cycleRate} hitSlop={10} className="bg-surface-secondary" style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, minWidth: 52, alignItems: "center" }}>
                  <Text className="text-foreground" style={[T.bodyStrong, { fontVariant: ["tabular-nums"] }]}>
                    {p.rate}×
                  </Text>
                </Pressable>
                <PressScale onPress={() => p.seekBy(-15)} haptic="tap" scale={0.88}>
                  <SymbolView name="gobackward.15" size={30} tintColor={c.fg} />
                </PressScale>
                <PressScale onPress={p.toggle} haptic="tap" scale={0.92}>
                  <View className="bg-foreground" style={{ width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center" }}>
                    <PlayGlyph size={30} color={c.bg} />
                  </View>
                </PressScale>
                <PressScale onPress={() => p.seekBy(15)} haptic="tap" scale={0.88}>
                  <SymbolView name="goforward.15" size={30} tintColor={c.fg} />
                </PressScale>
                <View style={{ width: 52 }} />
              </View>
              {p.preparing && (
                <Text className="text-muted" style={[T.caption, { textAlign: "center" }]}>
                  Preparing audio for this Lesson… first listen only
                </Text>
              )}
            </View>
          ) : (
            <StudioButton label={`Listen · ${clock(listenSeconds(lesson))}`} onPress={onPlay} />
          )}
          {listings.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {listings.map((b, i) => (
                <Pressable key={i} onPress={() => onListing(i + 1)} className="bg-surface" style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, flexDirection: "row", gap: 6, alignItems: "center" }}>
                  <SymbolView name="chevron.left.forwardslash.chevron.right" size={13} tintColor={c.accent} />
                  <Text className="text-foreground" style={T.bodyStrong}>
                    Listing {i + 1}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          <View style={{ gap: 10 }}>
            <Text className="text-muted" style={T.label}>
              Transcript
            </Text>
            <Script lesson={lesson} mine={mine} style={T.transcript} />
          </View>
        </View>
      );
    },

    PrevNext({ prev, next, onPrev, onNext }) {
      const Side = ({ l, dir, onPress }: { l?: { title: string }; dir: "prev" | "next"; onPress: () => void }) => (
        <PressScale
          onPress={l ? onPress : undefined}
          haptic="select"
          className="border border-border bg-surface"
          style={{ height: 50, borderRadius: 10, borderCurve: "continuous", paddingHorizontal: 12, justifyContent: "center", opacity: l ? 1 : 0.35, alignItems: dir === "prev" ? "flex-start" : "flex-end", gap: 2 }}
        >
          <Text className="text-muted" style={[T.label, { fontSize: 9.5 }]}>
            {dir === "prev" ? "← Prev" : "Next →"}
          </Text>
          <Text className="text-foreground" numberOfLines={1} style={[T.bodyStrong, { fontSize: 13 }]}>
            {l?.title ?? "—"}
          </Text>
        </PressScale>
      );
      return (
        <View className="bg-background border-t border-border" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: BAR_HEIGHT, paddingTop: 10, paddingBottom: BAR_PAD_BOTTOM - 10, paddingHorizontal: 16, flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Side l={prev} dir="prev" onPress={onPrev} />
          </View>
          <View style={{ flex: 1 }}>
            <Side l={next} dir="next" onPress={onNext} />
          </View>
        </View>
      );
    },

    MiniPlayer({ lesson, bottom, onOpen }) {
      const p = usePlayer();
      const c = useC();
      const pct = p.duration ? p.currentTime / p.duration : 0;
      return (
        <View style={{ position: "absolute", left: 10, right: 10, bottom }}>
          <PressScale onPress={onOpen} scale={0.98} haptic="select">
            <View className="bg-surface border border-border" style={{ height: 60, borderRadius: 16, borderCurve: "continuous", overflow: "hidden", boxShadow: "0 12px 30px -8px rgba(40,28,10,0.35)" }}>
              <View style={{ flex: 1, flexDirection: "row", alignItems: "center", paddingHorizontal: 10, gap: 12 }}>
                <Cover type={tdd.skillType} width={30} height={40} glyph={0.5} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text className="text-foreground" numberOfLines={1} style={[T.rowTitle, { fontSize: 15, lineHeight: 19 }]}>
                    {lesson.title}
                  </Text>
                  <Text className="text-muted" numberOfLines={1} style={[T.caption, { fontVariant: ["tabular-nums"] }]}>
                    {p.preparing ? "Preparing audio…" : `${clock(p.currentTime)} / ${clock(p.duration)} · ${p.rate}×`}
                  </Text>
                </View>
                <PressScale onPress={() => p.seekBy(15)} haptic="tap" scale={0.86} hitSlop={10}>
                  <SymbolView name="goforward.15" size={19} tintColor={c.fg} weight="semibold" />
                </PressScale>
                <PressScale onPress={p.toggle} haptic="tap" scale={0.86} hitSlop={10}>
                  <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: LIME }}>
                    <PlayGlyph size={14} color={ON_LIME} />
                  </View>
                </PressScale>
              </View>
              <View style={{ height: 2, backgroundColor: `${c.muted}33` }}>
                <View style={{ height: 2, width: `${pct * 100}%`, backgroundColor: c.accent }} />
              </View>
            </View>
          </PressScale>
        </View>
      );
    },
  };
}

export const mixEditorial = makeMix("editorial");
export const mixStudio = makeMix("studio");
