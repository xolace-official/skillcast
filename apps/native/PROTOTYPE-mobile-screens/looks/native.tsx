// PROTOTYPE — throwaway. Look 1: "Native". How far HeroUI Native's DEFAULT theme gets us with no
// custom theme and no font files: HeroUI light / dark, HeroUI Tabs and Button, SF Pro + SF Mono,
// clarity's type ramp. Polish borrowed from the survey: oyelo's artwork grid, Music-style scrubber
// (grows while dragged), fading transcript and capsule mini-player; clarity's gradient "blob"
// artwork (Skills have no art) drawn with backgroundImage, so no gradient package is needed.
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Button, Spinner, Tabs } from "heroui-native";
import { Pressable, ScrollView, Text, type TextStyle, View } from "react-native";

import { fmtDuration, listenSeconds, readMinutes, tdd, tddSkill } from "../course-data";
import { usePlayer } from "../player";
import { BAR_HEIGHT, BAR_PAD_BOTTOM, type LookKit, ProseBase, SeekTrack, useScheme } from "./kit";
import { Code, LiveBars, PALETTES, PressScale, Script, tap } from "./polish";

const MONO = "ui-monospace";
const T = {
  largeTitle: { fontSize: 34, fontWeight: "700", letterSpacing: -0.5 },
  title: { fontSize: 26, lineHeight: 31, fontWeight: "700", letterSpacing: -0.4 },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: "600", letterSpacing: -0.3 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: "600", letterSpacing: -0.2 },
  body: { fontSize: 17, lineHeight: 26 },
  subhead: { fontSize: 15, lineHeight: 21 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: "500" },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500" },
  eyebrow: { fontSize: 12, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
} satisfies Record<string, TextStyle>;

// Approximations of HeroUI's default oklch tokens, for native props that can't read CSS variables.
const C = {
  light: { bg: "#F5F5F5", fg: "#18181B", muted: "#71717A", accent: "#2F7CF6", surface: "#FFFFFF", good: "#16A34A", bad: "#E5484D" },
  dark: { bg: "#0C0C0F", fg: "#FCFCFC", muted: "#A1A1AA", accent: "#2F7CF6", surface: "#202024", good: "#22C55E", bad: "#E5484D" },
};
const useC = () => C[useScheme()];

const ART: Record<string, { base: [string, string]; blob: string; symbol: SymbolViewProps["name"]; label: string }> = {
  "best-practices": { base: ["#6366F1", "#3730A3"], blob: "#A5B4FC", symbol: "checkmark.seal.fill", label: "Best practices" },
  reference: { base: ["#14B8A6", "#0F5F59"], blob: "#99F6E4", symbol: "books.vertical.fill", label: "Reference" },
  workflow: { base: ["#F97316", "#B13B0B"], blob: "#FED7AA", symbol: "arrow.triangle.branch", label: "Workflow" },
  design: { base: ["#EC4899", "#9D174D"], blob: "#FBCFE8", symbol: "paintpalette.fill", label: "Design" },
  other: { base: ["#64748B", "#273244"], blob: "#CBD5E1", symbol: "square.stack.3d.up.fill", label: "Other" },
};

function Artwork({ type, size, radius, glyph = 0.34, label }: { type: string; size: number; radius?: number; glyph?: number; label?: boolean }) {
  const a = ART[type] ?? ART.other;
  const r = radius ?? size * 0.2;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: r,
        borderCurve: "continuous",
        overflow: "hidden",
        backgroundImage: `linear-gradient(160deg, ${a.base[0]} 0%, ${a.base[1]} 100%)`,
        boxShadow: "0 0 0 0.5px rgba(0,0,0,0.08)",
      }}
    >
      <View
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `radial-gradient(ellipse ${Math.round(size * 0.9)}px ${Math.round(size * 0.8)}px at 100% 0%, ${a.blob}CC 0%, ${a.blob}33 45%, transparent 100%)`,
        }}
      />
      <View style={{ flex: 1, padding: size * 0.09, justifyContent: "space-between" }}>
        {label ? (
          <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: Math.max(9, size * 0.06), fontWeight: "700", letterSpacing: 0.8 }}>
            {a.label.toUpperCase()}
          </Text>
        ) : (
          <View />
        )}
        <SymbolView name={a.symbol} size={size * glyph} tintColor="rgba(255,255,255,0.92)" />
      </View>
    </View>
  );
}

function Sym({ name, size = 22, color }: { name: SymbolViewProps["name"]; size?: number; color?: string }) {
  const c = useC();
  return <SymbolView name={name} size={size} tintColor={color ?? c.accent} />;
}

function PlayGlyph({ size, color }: { size: number; color: string }) {
  const p = usePlayer();
  if (p.preparing) return <Spinner size="sm" />;
  return <SymbolView name={p.playing ? "pause.fill" : "play.fill"} size={size} tintColor={color} />;
}

const inline = (c: ReturnType<typeof useC>) => ({
  base: T.body,
  bold: { fontWeight: "600" as const },
  italic: { fontStyle: "italic" as const },
  code: { fontFamily: MONO, fontSize: 15, color: c.accent },
});

export const native: LookKit = {
  key: "native",
  name: "Native",
  themes: { light: "light", dark: "dark" },
  nav: {
    light: { background: C.light.bg, text: C.light.fg, tint: C.light.accent, border: "#E4E4E7" },
    dark: { background: C.dark.bg, text: C.dark.fg, tint: C.dark.accent, border: "#27272A" },
  },
  library: { pad: 16, gap: 14, rowGap: 22, tileAspect: 1 },
  courseNavTitle: false,
  lessonPad: 20,
  blockGap: 22,

  LibraryTile({ entry, width, onPress }) {
    return (
      <PressScale onPress={onPress} haptic="select" style={{ width, gap: 8 }}>
        <Artwork type={entry.skillType} size={width} radius={14} glyph={0.3} label />
        <View style={{ gap: 2 }}>
          <Text className="text-foreground" numberOfLines={2} style={T.headline}>
            {entry.title}
          </Text>
          <Text className="text-muted" style={[T.footnote, { fontVariant: ["tabular-nums"] }]}>
            {entry.lessons} Lessons · {entry.listenMinutes} min
          </Text>
        </View>
      </PressScale>
    );
  },

  CourseHeader({ entry, tab, setTab, lessonCount, ruleCount, onPlayAll }) {
    return (
      <View style={{ paddingHorizontal: 20, paddingTop: 4, gap: 14, alignItems: "center" }}>
        <View style={{ boxShadow: "0 12px 32px rgba(0,0,0,0.22)", borderRadius: 28 }}>
          <Artwork type={tdd.skillType} size={176} radius={28} glyph={0.3} />
        </View>
        <View style={{ alignItems: "center", gap: 6 }}>
          <Text className="text-muted" style={T.eyebrow}>
            {ART[tdd.skillType].label} · {tddSkill.name}
          </Text>
          <Text className="text-foreground" style={[T.title, { textAlign: "center" }]}>
            {tdd.title}
          </Text>
          <Text className="text-muted" style={[T.subhead, { textAlign: "center" }]}>
            {tdd.summary}
          </Text>
          <Text className="text-muted" style={[T.footnote, { fontVariant: ["tabular-nums"] }]}>
            {lessonCount} Lessons · {entry.listenMinutes} min listen · {entry.readMinutes} min read
          </Text>
        </View>
        <Button variant="primary" className="self-stretch" onPress={() => (tap(), onPlayAll())}>
          <Sym name="play.fill" size={15} color="white" />
          <Button.Label>Play all</Button.Label>
        </Button>
        <Tabs value={tab} onValueChange={(v) => setTab(v as "lessons" | "rules")} variant="primary" className="self-stretch">
          <Tabs.List>
            <Tabs.Indicator />
            <Tabs.Trigger value="lessons">
              <Tabs.Label>{lessonCount} Lessons</Tabs.Label>
            </Tabs.Trigger>
            <Tabs.Trigger value="rules">
              <Tabs.Label>{ruleCount} Rules</Tabs.Label>
            </Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </View>
    );
  },

  ModuleHeading({ title }) {
    return (
      <Text className="text-muted" style={[T.eyebrow, { paddingHorizontal: 20, paddingTop: 26, paddingBottom: 4 }]}>
        {title}
      </Text>
    );
  },

  LessonRow({ n, lesson, current, onOpen, onPlay }) {
    const p = usePlayer();
    const c = useC();
    return (
      <PressScale onPress={onOpen} scale={0.985} haptic="select">
        <View className="border-b border-border" style={{ marginLeft: 20, paddingRight: 20, paddingVertical: 14, flexDirection: "row", gap: 14, alignItems: "center" }}>
          <View className={current ? "bg-accent/15" : "bg-surface-secondary"} style={{ width: 44, height: 44, borderRadius: 12, borderCurve: "continuous", alignItems: "center", justifyContent: "center" }}>
            {current && p.playing ? (
              <LiveBars playing color={c.accent} n={4} h={16} />
            ) : (
              <Text className={current ? "text-accent" : "text-muted"} style={[T.headline, { fontVariant: ["tabular-nums"] }]}>
                {n}
              </Text>
            )}
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text className={current ? "text-accent" : "text-foreground"} numberOfLines={2} style={T.headline}>
              {lesson.title}
            </Text>
            <Text className="text-muted" numberOfLines={2} style={[T.subhead, { fontSize: 14, lineHeight: 19 }]}>
              {lesson.summary}
            </Text>
            <Text className="text-muted" style={[T.caption, { fontVariant: ["tabular-nums"] }]}>
              {current && p.preparing ? "Preparing audio…" : `${fmtDuration(listenSeconds(lesson))} · ${readMinutes(lesson)} min read`}
            </Text>
          </View>
          <PressScale onPress={onPlay} haptic="tap" scale={0.9} hitSlop={10}>
            <View className={current ? "bg-accent" : "bg-surface-secondary"} style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" }}>
              {current ? <PlayGlyph size={14} color="white" /> : <Sym name="play.fill" size={14} />}
            </View>
          </PressScale>
        </View>
      </PressScale>
    );
  },

  RuleRow({ n, rule, taughtIn, onPress }) {
    return (
      <PressScale onPress={onPress} scale={0.985} haptic="select">
        <View className="bg-surface" style={{ marginHorizontal: 16, marginTop: 12, padding: 16, borderRadius: 20, borderCurve: "continuous", gap: 6 }}>
          <Text className="text-accent" style={T.eyebrow}>
            Rule {n}
          </Text>
          <Text className="text-foreground" style={T.headline}>
            {rule.statement}
          </Text>
          <Text className="text-muted" style={[T.subhead, { fontSize: 14, lineHeight: 20 }]}>
            {rule.rationale}
          </Text>
          <Text className="text-accent" style={[T.footnote, { marginTop: 2 }]}>
            Taught in “{taughtIn}” ›
          </Text>
        </View>
      </PressScale>
    );
  },

  LessonHeader({ mode, setMode, lesson, module }) {
    return (
      <View style={{ gap: 16, marginBottom: 22 }}>
        <Tabs value={mode} onValueChange={(v) => setMode(v as "read" | "listen")} variant="primary">
          <Tabs.List>
            <Tabs.Indicator />
            <Tabs.Trigger value="read">
              <Tabs.Label>Read · {readMinutes(lesson)} min</Tabs.Label>
            </Tabs.Trigger>
            <Tabs.Trigger value="listen">
              <Tabs.Label>Listen · {fmtDuration(listenSeconds(lesson))}</Tabs.Label>
            </Tabs.Trigger>
          </Tabs.List>
        </Tabs>
        {mode === "read" && (
          <View style={{ gap: 4 }}>
            <Text className="text-muted" style={T.eyebrow}>
              {module.title}
            </Text>
            <Text className="text-foreground" style={T.title}>
              {lesson.title}
            </Text>
          </View>
        )}
      </View>
    );
  },

  Prose({ markdown }) {
    const c = useC();
    return <ProseBase markdown={markdown} s={inline(c)} gap={14} />;
  },

  Listing({ block, n }) {
    const scheme = useScheme();
    const c = C[scheme];
    const v =
      block.verdict === "good"
        ? { sym: "checkmark.circle.fill" as const, label: "Good", color: c.good }
        : block.verdict === "bad"
          ? { sym: "xmark.octagon.fill" as const, label: "Avoid", color: c.bad }
          : { sym: "doc.text" as const, label: "Example", color: c.muted };
    return (
      <View className="bg-surface" style={{ borderRadius: 18, borderCurve: "continuous", overflow: "hidden" }}>
        <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10, gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text className="text-muted" style={T.footnote}>
              Listing {n}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: `${v.color}1F`, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 }}>
              <SymbolView name={v.sym} size={12} tintColor={v.color} />
              <Text style={[T.caption, { color: v.color, fontWeight: "700" }]}>{v.label}</Text>
            </View>
          </View>
          <Text className="text-foreground" style={[T.subhead, { fontWeight: "600" }]}>
            {block.caption}
          </Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="bg-surface-secondary" contentContainerStyle={{ padding: 14 }}>
          <Code code={block.code} language={block.language} palette={scheme === "dark" ? PALETTES.githubDark : PALETTES.githubLight} style={{ fontFamily: MONO, fontSize: 13, lineHeight: 20 }} />
        </ScrollView>
      </View>
    );
  },

  RuleCallout({ rule, n }) {
    return (
      <View className="bg-accent/10" style={{ borderRadius: 18, borderCurve: "continuous", padding: 16, flexDirection: "row", gap: 12 }}>
        <Sym name="checkmark.seal.fill" size={22} />
        <View style={{ flex: 1, gap: 5 }}>
          <Text className="text-accent" style={T.eyebrow}>
            Rule {n}
          </Text>
          <Text selectable className="text-foreground" style={T.headline}>
            {rule.statement}
          </Text>
          <Text selectable className="text-muted" style={[T.subhead, { fontSize: 14, lineHeight: 20 }]}>
            {rule.rationale}
          </Text>
        </View>
      </View>
    );
  },

  Sources({ refs }) {
    const c = useC();
    return (
      <View style={{ flexDirection: "row", gap: 5, marginTop: 7, alignItems: "center" }}>
        <SymbolView name="doc.text" size={11} tintColor={c.muted} />
        <Text className="text-muted" numberOfLines={1} style={{ fontFamily: MONO, fontSize: 11, flex: 1 }}>
          {refs.map((r) => `${r.file}:${r.fromLine}–${r.toLine}`).join(", ")}
        </Text>
      </View>
    );
  },

  ListenPanel({ lesson, module, mine, onPlay, onListing }) {
    const p = usePlayer();
    const c = useC();
    const listings = lesson.blocks.filter((b) => b.kind === "code");
    return (
      <View style={{ gap: 22 }}>
        <View style={{ alignItems: "center", gap: 18, paddingTop: 8 }}>
          <View style={{ boxShadow: "0 18px 40px rgba(0,0,0,0.25)", borderRadius: 36, transform: [{ scale: mine && p.playing ? 1 : 0.92 }] }}>
            <Artwork type={tdd.skillType} size={236} radius={36} glyph={0.3} />
          </View>
          <View style={{ alignItems: "center", gap: 4 }}>
            <Text className="text-foreground" style={[T.title3, { textAlign: "center" }]}>
              {lesson.title}
            </Text>
            <Text className="text-muted" style={T.subhead}>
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
                    <View className="bg-foreground" style={{ height: "100%", width: `${pr * 100}%`, opacity: dragging ? 0.95 : 0.7 }} />
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text className="text-muted" style={[T.caption, { fontVariant: ["tabular-nums"] }]}>
                      {fmtDuration(pr * p.duration)}
                    </Text>
                    <Text className="text-muted" style={[T.caption, { fontVariant: ["tabular-nums"] }]}>
                      −{fmtDuration(Math.max(0, p.duration * (1 - pr)))}
                    </Text>
                  </View>
                </View>
              )}
            </SeekTrack>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8 }}>
              <Pressable onPress={p.cycleRate} hitSlop={10} className="bg-surface-secondary" style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, minWidth: 52, alignItems: "center" }}>
                <Text className="text-foreground" style={[T.footnote, { fontWeight: "700", fontVariant: ["tabular-nums"] }]}>
                  {p.rate}×
                </Text>
              </Pressable>
              <PressScale onPress={() => p.seekBy(-15)} haptic="tap" scale={0.88}>
                <Sym name="gobackward.15" size={30} color={c.fg} />
              </PressScale>
              <PressScale onPress={p.toggle} haptic="tap" scale={0.92}>
                <View className="bg-foreground" style={{ width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center" }}>
                  <PlayGlyph size={30} color={c.bg} />
                </View>
              </PressScale>
              <PressScale onPress={() => p.seekBy(15)} haptic="tap" scale={0.88}>
                <Sym name="goforward.15" size={30} color={c.fg} />
              </PressScale>
              <View style={{ width: 52 }} />
            </View>
            {p.preparing && (
              <Text className="text-muted" style={[T.footnote, { textAlign: "center" }]}>
                Preparing audio for this Lesson… first listen only
              </Text>
            )}
          </View>
        ) : (
          <Button variant="primary" size="lg" onPress={() => (tap(), onPlay())}>
            <Sym name="play.fill" size={16} color="white" />
            <Button.Label>Play · {fmtDuration(listenSeconds(lesson))}</Button.Label>
          </Button>
        )}
        {listings.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {listings.map((b, i) => (
              <Pressable key={i} onPress={() => onListing(i + 1)} className="bg-surface" style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, flexDirection: "row", gap: 6, alignItems: "center" }}>
                <Sym name="chevron.left.forwardslash.chevron.right" size={13} />
                <Text className="text-foreground" style={T.footnote}>
                  Listing {i + 1}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
        <View style={{ gap: 10 }}>
          <Text className="text-muted" style={T.eyebrow}>
            Transcript
          </Text>
          <Script lesson={lesson} mine={mine} style={{ fontSize: 21, lineHeight: 29, fontWeight: "600", letterSpacing: -0.3 }} />
        </View>
      </View>
    );
  },

  PrevNext({ prev, next, onPrev, onNext }) {
    const c = useC();
    const Side = ({ l, dir, onPress }: { l?: { title: string }; dir: "prev" | "next"; onPress: () => void }) => (
      <Pressable disabled={!l} onPress={onPress} style={{ flex: 1, opacity: l ? 1 : 0.3, alignItems: dir === "prev" ? "flex-start" : "flex-end", gap: 2 }}>
        <View style={{ flexDirection: dir === "prev" ? "row" : "row-reverse", alignItems: "center", gap: 4 }}>
          <SymbolView name={dir === "prev" ? "chevron.left" : "chevron.right"} size={12} tintColor={c.accent} />
          <Text className="text-accent" style={[T.footnote, { fontWeight: "600" }]}>
            {dir === "prev" ? "Previous" : "Next"}
          </Text>
        </View>
        <Text className="text-muted" numberOfLines={1} style={[T.caption, { textAlign: dir === "prev" ? "left" : "right" }]}>
          {l?.title ?? "—"}
        </Text>
      </Pressable>
    );
    return (
      <View className="bg-background border-t border-border" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: BAR_HEIGHT, paddingTop: 12, paddingBottom: BAR_PAD_BOTTOM, paddingHorizontal: 20, flexDirection: "row", gap: 24 }}>
        <Side l={prev} dir="prev" onPress={onPrev} />
        <Side l={next} dir="next" onPress={onNext} />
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
          <View className="bg-surface" style={{ borderRadius: 28, borderCurve: "continuous", overflow: "hidden", boxShadow: "0 10px 30px rgba(0,0,0,0.18), 0 0 0 0.5px rgba(0,0,0,0.06)" }}>
            <View style={{ flexDirection: "row", alignItems: "center", padding: 8, paddingRight: 16, gap: 12 }}>
              <Artwork type={tdd.skillType} size={44} radius={14} glyph={0.42} />
              <View style={{ flex: 1 }}>
                <Text className="text-foreground" numberOfLines={1} style={[T.subhead, { fontWeight: "600" }]}>
                  {lesson.title}
                </Text>
                <Text className="text-muted" numberOfLines={1} style={[T.caption, { fontVariant: ["tabular-nums"] }]}>
                  {p.preparing ? "Preparing audio…" : `−${fmtDuration(Math.max(0, p.duration - p.currentTime))} · ${tdd.title}`}
                </Text>
              </View>
              <PressScale onPress={p.toggle} haptic="tap" scale={0.86} hitSlop={12}>
                <PlayGlyph size={22} color={c.fg} />
              </PressScale>
              <PressScale onPress={() => p.seekBy(15)} haptic="tap" scale={0.86} hitSlop={12}>
                <Sym name="goforward.15" size={21} color={c.fg} />
              </PressScale>
            </View>
            <View className="bg-foreground/10" style={{ height: 2.5, marginHorizontal: 22, marginBottom: 6, borderRadius: 2, overflow: "hidden" }}>
              <View className="bg-foreground/60" style={{ height: "100%", width: `${pct * 100}%` }} />
            </View>
          </View>
        </PressScale>
      </View>
    );
  },
};
