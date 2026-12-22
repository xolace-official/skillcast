// PROTOTYPE — throwaway. Look 3: "Studio". A developer tool you listen to: dark-first, Geist +
// Geist Mono, 1px borders, mono metadata, one electric accent (lime in dark, ink in light).
// Borrowed: native-cook SignalIrisLibrary's mono episode kickers and pill mini-player,
// CollapsingPlayerHeader's proportions (76pt play, tabular times), t3code's CodeBlockFrame chrome
// with a line-number gutter and the GitHub palette, t3code's ReadAloudBar live waveform. The
// scrubber is the Lesson's own waveform, seeded from its id.
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Spinner } from "heroui-native";
import { Pressable, ScrollView, Text, type TextStyle, View } from "react-native";

import { fmtDuration, listenSeconds, readMinutes, tdd, tddSkill } from "../course-data";
import { usePlayer } from "../player";
import { BAR_HEIGHT, BAR_PAD_BOTTOM, type LookKit, ProseBase, SeekTrack, useScheme, waveform } from "./kit";
import { Code, LiveBars, PALETTES, PressScale, Script, Segmented, tap } from "./polish";

const G = { r: "Geist_400Regular", m: "Geist_500Medium", s: "Geist_600SemiBold", b: "Geist_700Bold" };
const M = { r: "GeistMono_400Regular", m: "GeistMono_500Medium", s: "GeistMono_600SemiBold" };
const T = {
  title: { fontFamily: G.s, fontSize: 30, lineHeight: 34, letterSpacing: -0.9 },
  title2: { fontFamily: G.s, fontSize: 24, lineHeight: 29, letterSpacing: -0.6 },
  heading: { fontFamily: G.m, fontSize: 16, lineHeight: 21, letterSpacing: -0.2 },
  body: { fontFamily: G.r, fontSize: 16, lineHeight: 26, letterSpacing: -0.1 },
  small: { fontFamily: G.r, fontSize: 14, lineHeight: 20 },
  kicker: { fontFamily: M.m, fontSize: 10.5, letterSpacing: 1.2, textTransform: "uppercase" },
  mono: { fontFamily: M.r, fontSize: 12, lineHeight: 16 },
} satisfies Record<string, TextStyle>;

const C = {
  light: { bg: "#F6F6F4", fg: "#0E0E10", muted: "#6B6B73", accent: "#0E0E10", onAccent: "#F6F6F4", hot: "#5B8C00", border: "#E4E4E0", codeBg: "#FAFAF8", good: "#15803D", bad: "#DC2626" },
  dark: { bg: "#0B0B0C", fg: "#EDEDEF", muted: "#8B8B94", accent: "#C8F560", onAccent: "#0B0B0C", hot: "#C8F560", border: "#222226", codeBg: "#0E0E10", good: "#4ADE80", bad: "#FF6B6B" },
};
const useC = () => C[useScheme()];

const TYPE: Record<string, { light: string; dark: string; label: string }> = {
  "best-practices": { light: "#7C3AED", dark: "#A78BFA", label: "best-practices" },
  reference: { light: "#0891B2", dark: "#22D3EE", label: "reference" },
  workflow: { light: "#B45309", dark: "#FBBF24", label: "workflow" },
  design: { light: "#DB2777", dark: "#F472B6", label: "design" },
  other: { light: "#475569", dark: "#94A3B8", label: "other" },
};
const useType = (t: string) => (TYPE[t] ?? TYPE.other)[useScheme()];
const pad2 = (n: number) => String(n).padStart(2, "0");
const clock = (s: number) => {
  const m = Math.floor(s / 60);
  return `${pad2(m)}:${pad2(Math.floor(s % 60))}`;
};

function Wave({ seed, n, height, color, progress = 1, idle, gap = 2, barWidth }: { seed: string; n: number; height: number; color: string; progress?: number; idle?: string; gap?: number; barWidth?: number }) {
  const bars = waveform(seed, n);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap, height }}>
      {bars.map((b, i) => (
        <View
          key={i}
          style={{
            flex: barWidth ? undefined : 1,
            width: barWidth,
            height: Math.max(2, b * height),
            borderRadius: 2,
            backgroundColor: i / n < progress ? color : (idle ?? color),
          }}
        />
      ))}
    </View>
  );
}

function Sym({ name, size = 18, color }: { name: SymbolViewProps["name"]; size?: number; color?: string }) {
  const c = useC();
  return <SymbolView name={name} size={size} tintColor={color ?? c.fg} weight="semibold" />;
}

function PlayGlyph({ size, color }: { size: number; color: string }) {
  const p = usePlayer();
  if (p.preparing) return <Spinner size="sm" />;
  return <SymbolView name={p.playing ? "pause.fill" : "play.fill"} size={size} tintColor={color} />;
}

function Tag({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderColor: `${color}55`, backgroundColor: `${color}14`, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 }}>
      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color }} />
      <Text style={[T.kicker, { fontSize: 9.5, letterSpacing: 0.6, color }]}>{label}</Text>
    </View>
  );
}

const inline = () => ({
  base: T.body,
  bold: { fontFamily: G.s },
  italic: { fontStyle: "italic" as const },
  code: { fontFamily: M.r, fontSize: 14 },
  codeClass: "text-foreground bg-surface-tertiary",
});

export const studio: LookKit = {
  key: "studio",
  name: "Studio",
  themes: { light: "studio-light", dark: "studio-dark" },
  nav: {
    light: { background: C.light.bg, text: C.light.fg, tint: C.light.fg, border: C.light.border },
    dark: { background: C.dark.bg, text: C.dark.fg, tint: C.dark.fg, border: C.dark.border },
  },
  navTitle: { fontFamily: G.s },
  navLargeTitle: { fontFamily: G.b },
  library: { pad: 16, gap: 10, rowGap: 10, tileAspect: 1.2 },
  courseNavTitle: false,
  lessonPad: 20,
  blockGap: 22,

  LibraryTile({ entry, width, onPress }) {
    const tc = useType(entry.skillType);
    const c = useC();
    return (
      <PressScale onPress={onPress} haptic="select" className="bg-surface border border-border" style={{ width, height: width * 1.2, borderRadius: 12, borderCurve: "continuous", padding: 12, justifyContent: "space-between" }}>
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Tag label={(TYPE[entry.skillType] ?? TYPE.other).label} color={tc} />
            {entry.id === "tdd" && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.hot }} />}
          </View>
          <Text className="text-foreground" numberOfLines={3} style={[T.heading, { fontFamily: G.s, fontSize: 17, lineHeight: 21 }]}>
            {entry.title}
          </Text>
        </View>
        <View style={{ gap: 10 }}>
          <Wave seed={entry.id} n={22} height={26} color={tc} progress={entry.id === "tdd" ? 0.35 : 0} idle={`${tc}40`} />
          <View className="border-t border-border" style={{ paddingTop: 8, flexDirection: "row", justifyContent: "space-between" }}>
            <Text className="text-muted" style={T.kicker}>
              {pad2(entry.lessons)} lsn
            </Text>
            <Text className="text-muted" style={[T.kicker, { fontVariant: ["tabular-nums"] }]}>
              {entry.listenMinutes}m ♪
            </Text>
          </View>
        </View>
      </PressScale>
    );
  },

  CourseHeader({ entry, tab, setTab, lessonCount, ruleCount, onPlayAll }) {
    const c = useC();
    const tc = useType(tdd.skillType);
    const Stat = ({ k, v }: { k: string; v: string }) => (
      <View className="border-border" style={{ flex: 1, paddingVertical: 10, paddingHorizontal: 12, gap: 4 }}>
        <Text className="text-muted" style={T.kicker}>
          {k}
        </Text>
        <Text className="text-foreground" style={[T.title2, { fontSize: 20, lineHeight: 24, fontVariant: ["tabular-nums"] }]}>
          {v}
        </Text>
      </View>
    );
    return (
      <View style={{ paddingHorizontal: 20, gap: 14, paddingBottom: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text className="text-muted" style={T.mono}>
            ~/.claude/skills/{tddSkill.name}
          </Text>
          <Tag label={TYPE[tdd.skillType].label} color={tc} />
        </View>
        <Text className="text-foreground" style={T.title}>
          {tdd.title}
        </Text>
        <Text className="text-muted" style={[T.small, { fontSize: 15, lineHeight: 22 }]}>
          {tdd.summary}
        </Text>
        <View className="border border-border bg-surface" style={{ flexDirection: "row", borderRadius: 10, borderCurve: "continuous" }}>
          <Stat k="Lessons" v={pad2(lessonCount)} />
          <View className="bg-border" style={{ width: 1 }} />
          <Stat k="Listen" v={`${entry.listenMinutes}m`} />
          <View className="bg-border" style={{ width: 1 }} />
          <Stat k="Read" v={`${entry.readMinutes}m`} />
        </View>
        <PressScale onPress={() => (tap(), onPlayAll())} className="bg-accent" style={{ height: 48, borderRadius: 10, borderCurve: "continuous", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}>
          <SymbolView name="play.fill" size={13} tintColor={c.onAccent} />
          <Text style={[T.kicker, { fontFamily: M.s, fontSize: 12.5, color: c.onAccent }]}>Play all</Text>
        </PressScale>
        <Segmented
          value={tab}
          onChange={setTab}
          height={36}
          inset={3}
          radius={9}
          trackClass="bg-surface border border-border"
          thumbClass="bg-surface-tertiary"
          labelStyle={T.kicker}
          options={[
            { value: "lessons", label: `Lessons ${pad2(lessonCount)}` },
            { value: "rules", label: `Rules ${pad2(ruleCount)}` },
          ]}
        />
      </View>
    );
  },

  ModuleHeading({ title, index }) {
    return (
      <Text className="text-muted" style={[T.kicker, { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 8 }]}>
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
        <View className="border-t border-border" style={{ marginHorizontal: 20, paddingVertical: 14, flexDirection: "row", gap: 14, alignItems: "center" }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={[T.kicker, { color: current ? c.hot : c.muted }]}>
              Lesson {pad2(n)}
              {current && p.preparing ? " · preparing…" : current && p.playing ? " · playing" : ""}
            </Text>
            <Text className="text-foreground" style={T.heading}>
              {lesson.title}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ width: 64 }}>
                <Wave seed={lesson.id} n={16} height={12} color={current ? c.hot : c.muted} progress={current ? pr : 0} idle={current ? `${c.muted}55` : `${c.muted}66`} gap={1.5} />
              </View>
              <Text className="text-muted" style={[T.mono, { fontSize: 11, fontVariant: ["tabular-nums"] }]}>
                {clock(listenSeconds(lesson))} · {readMinutes(lesson)}m read
              </Text>
            </View>
          </View>
          <PressScale onPress={onPlay} haptic="tap" scale={0.9} hitSlop={10}>
            <View className={current ? "bg-accent" : "border border-border bg-surface"} style={{ width: 40, height: 40, borderRadius: 10, borderCurve: "continuous", alignItems: "center", justifyContent: "center" }}>
              {current && p.playing ? <LiveBars playing color={c.onAccent} n={4} h={14} w={2.5} /> : current ? <PlayGlyph size={13} color={c.onAccent} /> : <Sym name="play.fill" size={12} />}
            </View>
          </PressScale>
        </View>
      </PressScale>
    );
  },

  RuleRow({ n, rule, taughtIn, onPress }) {
    const c = useC();
    return (
      <PressScale onPress={onPress} scale={0.985} haptic="select">
        <View className="bg-surface border border-border" style={{ marginHorizontal: 20, marginTop: 10, borderRadius: 10, borderCurve: "continuous", padding: 14, gap: 7 }}>
          <Text style={[T.kicker, { color: c.hot }]}>Rule.{pad2(n)}</Text>
          <Text className="text-foreground" style={[T.heading, { lineHeight: 22 }]}>
            {rule.statement}
          </Text>
          <Text className="text-muted" style={T.small}>
            {rule.rationale}
          </Text>
          <Text className="text-muted" style={[T.mono, { fontSize: 11 }]}>
            → {taughtIn}
          </Text>
        </View>
      </PressScale>
    );
  },

  LessonHeader({ mode, setMode, lesson, module, n, total }) {
    return (
      <View style={{ gap: 18, marginBottom: 22 }}>
        <Segmented
          value={mode}
          onChange={setMode}
          height={36}
          inset={3}
          radius={9}
          trackClass="bg-surface border border-border"
          thumbClass="bg-surface-tertiary"
          labelStyle={T.kicker}
          options={[
            { value: "read", label: `Read ${pad2(readMinutes(lesson))}m` },
            { value: "listen", label: `Listen ${clock(listenSeconds(lesson))}` },
          ]}
        />
        {mode === "read" && (
          <View style={{ gap: 8 }}>
            <Text className="text-muted" style={T.kicker}>
              {pad2(n)}/{pad2(total)} · {module.title}
            </Text>
            <Text className="text-foreground" style={T.title2}>
              {lesson.title}
            </Text>
          </View>
        )}
      </View>
    );
  },

  Prose({ markdown }) {
    return <ProseBase markdown={markdown} s={inline()} gap={14} bullet="–" />;
  },

  Listing({ block, n }) {
    const scheme = useScheme();
    const c = C[scheme];
    const v = block.verdict === "good" ? { label: "+ good", color: c.good } : block.verdict === "bad" ? { label: "− avoid", color: c.bad } : { label: "example", color: c.muted };
    const ext = block.language === "typescript" ? "ts" : block.language;
    return (
      <View className="border border-border" style={{ borderRadius: 10, borderCurve: "continuous", overflow: "hidden" }}>
        <View className="bg-surface border-b border-border" style={{ height: 34, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 10 }}>
          <Text className="text-foreground" style={[T.mono, { fontFamily: M.m }]}>
            listing_{pad2(n)}.{ext}
          </Text>
          <View style={{ backgroundColor: `${v.color}1F`, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
            <Text style={[T.kicker, { fontSize: 9.5, color: v.color }]}>{v.label}</Text>
          </View>
          <View style={{ flex: 1 }} />
          <Sym name="doc.on.doc" size={13} color={c.muted} />
        </View>
        <View style={{ flexDirection: "row", backgroundColor: c.codeBg }}>
          <View style={{ width: 2, backgroundColor: v.color, opacity: block.verdict === "neutral" ? 0 : 0.9 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 12, paddingRight: 14, paddingLeft: 8 }}>
            <View style={{ gap: 2 }}>
              <Text style={[T.mono, { fontSize: 12, lineHeight: 20, color: c.muted, paddingLeft: 30 }]}>{`// ${block.caption}`}</Text>
              <Code
                code={block.code}
                language={block.language}
                gutter
                palette={scheme === "dark" ? PALETTES.githubDark : PALETTES.githubLight}
                style={{ fontFamily: M.r, fontSize: 12, lineHeight: 20 }}
                gutterStyle={{ color: `${c.muted}99`, width: 18 }}
              />
            </View>
          </ScrollView>
        </View>
      </View>
    );
  },

  RuleCallout({ rule, n }) {
    const c = useC();
    return (
      <View className="bg-surface border border-border" style={{ borderRadius: 10, borderCurve: "continuous", overflow: "hidden", flexDirection: "row" }}>
        <View style={{ width: 3, backgroundColor: c.hot }} />
        <View style={{ flex: 1, padding: 14, gap: 7 }}>
          <Text style={[T.kicker, { color: c.hot }]}>Rule.{pad2(n)}</Text>
          <Text selectable className="text-foreground" style={[T.heading, { fontFamily: G.s, fontSize: 17, lineHeight: 23 }]}>
            {rule.statement}
          </Text>
          <Text selectable className="text-muted" style={T.small}>
            {rule.rationale}
          </Text>
        </View>
      </View>
    );
  },

  Sources({ refs }) {
    return (
      <Text className="text-muted" numberOfLines={1} style={[T.mono, { fontSize: 10.5, marginTop: 8, opacity: 0.85 }]}>
        ↳ {refs.map((r) => `${r.file}:${r.fromLine}-${r.toLine}`).join("  ")}
      </Text>
    );
  },

  ListenPanel({ lesson, module, mine, onPlay, onListing }) {
    const p = usePlayer();
    const scheme = useScheme();
    const c = C[scheme];
    const listings = lesson.blocks.filter((b) => b.kind === "code");
    const total = mine ? p.duration : listenSeconds(lesson);
    const Square = ({ name, onPress }: { name: SymbolViewProps["name"]; onPress: () => void }) => (
      <PressScale onPress={onPress} haptic="tap" scale={0.9} className="border border-border bg-surface" style={{ width: 52, height: 52, borderRadius: 12, borderCurve: "continuous", alignItems: "center", justifyContent: "center" }}>
        <Sym name={name} size={20} />
      </PressScale>
    );
    return (
      <View style={{ gap: 22 }}>
        <View style={{ gap: 8 }}>
          <Text style={[T.kicker, { color: mine && p.playing ? c.hot : c.muted }]}>
            {mine && p.preparing ? "› preparing audio · first listen only" : mine && p.playing ? "● now playing" : "○ ready"} · {module.title}
          </Text>
          <Text className="text-foreground" style={T.title2}>
            {lesson.title}
          </Text>
        </View>
        <View className="bg-surface border border-border" style={{ borderRadius: 14, borderCurve: "continuous", padding: 14, gap: 12 }}>
          <SeekTrack>
            {(pr, dragging) => (
              <View style={{ transform: [{ scaleY: dragging ? 1.12 : 1 }] }}>
                <Wave seed={lesson.id} n={48} height={64} color={c.hot} progress={mine ? pr : 0} idle={`${c.muted}44`} gap={2} />
              </View>
            )}
          </SeekTrack>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text className="text-foreground" style={[T.mono, { fontVariant: ["tabular-nums"] }]}>
              {clock(mine ? p.currentTime : 0)}
            </Text>
            <Text className="text-muted" style={[T.mono, { fontVariant: ["tabular-nums"] }]}>
              −{clock(Math.max(0, total - (mine ? p.currentTime : 0)))}
            </Text>
          </View>
        </View>
        {mine ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Pressable onPress={p.cycleRate} hitSlop={8} className="border border-border bg-surface" style={{ width: 52, height: 52, borderRadius: 12, alignItems: "center", justifyContent: "center" }}>
              <Text className="text-foreground" style={[T.mono, { fontFamily: M.s, fontVariant: ["tabular-nums"] }]}>
                {p.rate}×
              </Text>
            </Pressable>
            <Square name="gobackward.15" onPress={() => p.seekBy(-15)} />
            <PressScale onPress={p.toggle} haptic="tap" scale={0.92}>
              <View className="bg-accent" style={{ width: 76, height: 76, borderRadius: 38, alignItems: "center", justifyContent: "center", boxShadow: scheme === "dark" ? "0 0 28px rgba(200,245,96,0.28)" : "0 8px 20px rgba(0,0,0,0.18)" }}>
                <PlayGlyph size={28} color={c.onAccent} />
              </View>
            </PressScale>
            <Square name="goforward.15" onPress={() => p.seekBy(15)} />
            <View style={{ width: 52 }} />
          </View>
        ) : (
          <PressScale onPress={() => (tap(), onPlay())} className="bg-accent" style={{ height: 52, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}>
            <SymbolView name="play.fill" size={14} tintColor={c.onAccent} />
            <Text style={[T.kicker, { fontFamily: M.s, fontSize: 12.5, color: c.onAccent }]}>Listen · {clock(listenSeconds(lesson))}</Text>
          </PressScale>
        )}
        {listings.length > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {listings.map((b, i) => (
              <Pressable key={i} onPress={() => onListing(i + 1)} className="border border-border bg-surface" style={{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 }}>
                <Text className="text-foreground" style={[T.mono, { fontSize: 11 }]}>
                  listing_{pad2(i + 1)} ↗
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        <View style={{ gap: 12 }}>
          <Text className="text-muted" style={T.kicker}>
            Transcript
          </Text>
          <Script lesson={lesson} mine={mine} gap={16} fade={[1, 0.4, 0.22]} style={{ fontFamily: G.m, fontSize: 18, lineHeight: 28, letterSpacing: -0.2 }} />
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
        <Text className="text-muted" style={[T.kicker, { fontSize: 9.5 }]}>
          {dir === "prev" ? "← prev" : "next →"}
        </Text>
        <Text className="text-foreground" numberOfLines={1} style={[T.small, { fontFamily: G.m, fontSize: 13 }]}>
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
          <View className="bg-surface border border-border" style={{ height: 60, borderRadius: 16, borderCurve: "continuous", overflow: "hidden", boxShadow: "0 12px 32px rgba(0,0,0,0.35)" }}>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", paddingHorizontal: 10, gap: 12 }}>
              <View className="bg-surface-tertiary" style={{ width: 40, height: 40, borderRadius: 9, alignItems: "center", justifyContent: "center" }}>
                <LiveBars playing={p.playing} color={c.hot} n={5} h={18} w={2.5} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text className="text-foreground" numberOfLines={1} style={[T.heading, { fontSize: 14 }]}>
                  {lesson.title}
                </Text>
                <Text className="text-muted" numberOfLines={1} style={[T.kicker, { fontSize: 9.5, fontVariant: ["tabular-nums"] }]}>
                  {p.preparing ? "preparing audio…" : `${clock(p.currentTime)} / ${clock(p.duration)} · ${p.rate}×`}
                </Text>
              </View>
              <PressScale onPress={() => p.seekBy(15)} haptic="tap" scale={0.86} hitSlop={10}>
                <Sym name="goforward.15" size={19} />
              </PressScale>
              <PressScale onPress={p.toggle} haptic="tap" scale={0.86} hitSlop={10}>
                <View className="bg-accent" style={{ width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" }}>
                  <PlayGlyph size={14} color={c.onAccent} />
                </View>
              </PressScale>
            </View>
            <View style={{ height: 2, backgroundColor: `${c.muted}33` }}>
              <View style={{ height: 2, width: `${pct * 100}%`, backgroundColor: c.hot }} />
            </View>
          </View>
        </PressScale>
      </View>
    );
  },
};
