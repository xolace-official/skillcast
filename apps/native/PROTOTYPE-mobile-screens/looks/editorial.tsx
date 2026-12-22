// PROTOTYPE — throwaway. Look 2: "Editorial". Reading-first, like a well-set book: Sentient (serif)
// for titles and reading, Satoshi for interface labels (Mora's pairing), warm paper and ink
// themes, hairlines instead of cards. Borrowed: amber's matted tile and press motion, Mora's
// tracked eyebrows and serif reading role, Medley's sliding segmented track, clarity's
// teleprompter transcript. Rules are set as pull quotes, Listings as figures.
import { SymbolView } from "expo-symbols";
import { Spinner } from "heroui-native";
import { Pressable, ScrollView, Text, type TextStyle, View } from "react-native";

import { fmtDuration, listenSeconds, readMinutes, tdd, tddSkill } from "../course-data";
import { usePlayer } from "../player";
import { BAR_HEIGHT, BAR_PAD_BOTTOM, type LookKit, ProseBase, SeekTrack, useScheme } from "./kit";
import { Code, PALETTES, PressScale, Script, Segmented, tap } from "./polish";

const SERIF = "Sentient";
const SERIF_I = "Sentient-Italic";
const SANS = "Satoshi";
const MONO = "ui-monospace";
const T = {
  hero: { fontFamily: SERIF, fontSize: 38, lineHeight: 44, fontWeight: "500", letterSpacing: -0.6 },
  title: { fontFamily: SERIF, fontSize: 30, lineHeight: 36, fontWeight: "500", letterSpacing: -0.4 },
  heading: { fontFamily: SERIF, fontSize: 21, lineHeight: 27, fontWeight: "500", letterSpacing: -0.2 },
  rowTitle: { fontFamily: SERIF, fontSize: 19, lineHeight: 25, fontWeight: "500" },
  reading: { fontFamily: SERIF, fontSize: 18, lineHeight: 29, fontWeight: "400" },
  lede: { fontFamily: SERIF_I, fontSize: 18, lineHeight: 27, fontWeight: "400" },
  label: { fontFamily: SANS, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  body: { fontFamily: SANS, fontSize: 14, lineHeight: 21, fontWeight: "400" },
  caption: { fontFamily: SANS, fontSize: 12, lineHeight: 17, fontWeight: "500" },
  eyebrow: { fontFamily: SANS, fontSize: 11, fontWeight: "700", letterSpacing: 2.4, textTransform: "uppercase" },
} satisfies Record<string, TextStyle>;

const C = {
  light: { bg: "#F5F0E6", fg: "#1E1A15", muted: "#7B7166", accent: "#A23A2C", paper: "#FBF8F2", good: "#3E7B4F", bad: "#B03A2E" },
  dark: { bg: "#16130F", fg: "#EEE6D8", muted: "#A39887", accent: "#E5937A", paper: "#1F1B16", good: "#8CC29A", bad: "#EE8A7E" },
};
const useC = () => C[useScheme()];

// Cover inks per Skill type: muted, printed colours rather than UI colours.
const INK: Record<string, { light: string; dark: string; label: string }> = {
  "best-practices": { light: "#8E2F25", dark: "#9B3B2F", label: "Best practices" },
  reference: { light: "#2F5D46", dark: "#35664D", label: "Reference" },
  workflow: { light: "#A06A17", dark: "#9C6A1E", label: "Workflow" },
  design: { light: "#6E3A63", dark: "#7A4470", label: "Design" },
  other: { light: "#3F4A57", dark: "#4A5563", label: "Other" },
};
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

function BookCover({ type, title, skill, width, height }: { type: string; title: string; skill: string; width: number; height: number }) {
  const scheme = useScheme();
  const ink = (INK[type] ?? INK.other)[scheme];
  return (
    <View
      style={{
        width,
        height,
        borderRadius: 13,
        borderCurve: "continuous",
        backgroundColor: ink,
        padding: 14,
        justifyContent: "space-between",
        overflow: "hidden",
        backgroundImage: "linear-gradient(90deg, rgba(0,0,0,0.18) 0%, rgba(255,255,255,0.06) 6%, rgba(0,0,0,0) 12%)",
      }}
    >
      <View style={{ gap: 8 }}>
        <Text style={[T.eyebrow, { fontSize: 8.5, letterSpacing: 2, color: "rgba(251,248,242,0.72)" }]}>Skillcast · {skill}</Text>
        <View style={{ height: 1, backgroundColor: "rgba(251,248,242,0.35)" }} />
      </View>
      <Text numberOfLines={4} style={{ fontFamily: SERIF, fontWeight: "500", fontSize: width > 140 ? 21 : 18, lineHeight: width > 140 ? 24 : 21, color: "#FBF8F2", letterSpacing: -0.3 }}>
        {title}
      </Text>
    </View>
  );
}

function PlayGlyph({ size, color }: { size: number; color: string }) {
  const p = usePlayer();
  if (p.preparing) return <Spinner size="sm" />;
  return <SymbolView name={p.playing ? "pause.fill" : "play.fill"} size={size} tintColor={color} />;
}

function Hairline({ inset = 0, className = "bg-border" }: { inset?: number; className?: string }) {
  return <View className={className} style={{ height: 1, marginHorizontal: inset }} />;
}

const inline = (c: ReturnType<typeof useC>) => ({
  base: T.reading,
  bold: { fontWeight: "600" as const },
  italic: { fontFamily: SERIF_I },
  code: { fontFamily: MONO, fontSize: 15, color: c.accent },
});

export const editorial: LookKit = {
  key: "editorial",
  name: "Editorial",
  themes: { light: "editorial-light", dark: "editorial-dark" },
  nav: {
    light: { background: C.light.bg, text: C.light.fg, tint: C.light.accent, border: "#E2D9C8" },
    dark: { background: C.dark.bg, text: C.dark.fg, tint: C.dark.accent, border: "#2F2A22" },
  },
  navTitle: { fontFamily: SANS, fontWeight: "700" },
  navLargeTitle: { fontFamily: SERIF, fontWeight: "500" },
  library: { pad: 20, gap: 16, rowGap: 26, tileAspect: 1.36 },
  courseNavTitle: false,
  lessonPad: 24,
  blockGap: 26,

  LibraryTile({ entry, width, onPress }) {
    const scheme = useScheme();
    const ink = (INK[entry.skillType] ?? INK.other)[scheme];
    return (
      <PressScale onPress={onPress} haptic="select" style={{ width, gap: 10 }}>
        {/* amber's mat: paper border, concentric radius, a soft double shadow */}
        <View className="bg-surface" style={{ padding: 5, borderRadius: 18, borderCurve: "continuous", boxShadow: "0 1px 2px rgba(40,28,10,0.05), 0 12px 28px -10px rgba(40,28,10,0.22)" }}>
          <BookCover type={entry.skillType} title={entry.title} skill={entry.skillName} width={width - 10} height={(width - 10) * 1.36} />
        </View>
        <View style={{ gap: 3, paddingHorizontal: 2 }}>
          <Text style={[T.eyebrow, { fontSize: 9.5, color: ink }]}>{(INK[entry.skillType] ?? INK.other).label}</Text>
          <Text className="text-muted" style={[T.caption, { fontVariant: ["tabular-nums"] }]}>
            {entry.lessons} lessons · {entry.listenMinutes} min listen
          </Text>
        </View>
      </PressScale>
    );
  },

  CourseHeader({ entry, tab, setTab, lessonCount, ruleCount, onPlayAll }) {
    const c = useC();
    return (
      <View style={{ paddingHorizontal: 24, gap: 16, paddingBottom: 8 }}>
        <Text className="text-accent" style={T.eyebrow}>
          {INK[tdd.skillType].label} · from the {tddSkill.name} Skill
        </Text>
        <Text className="text-foreground" style={T.hero}>
          {tdd.title}
        </Text>
        <Text className="text-muted" style={T.lede}>
          {tdd.summary}
        </Text>
        <Hairline />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text className="text-muted" style={[T.caption, { fontVariant: ["tabular-nums"] }]}>
            {lessonCount} lessons · {entry.listenMinutes} min listen · {entry.readMinutes} min read
          </Text>
        </View>
        <PressScale onPress={() => (tap(), onPlayAll())} className="bg-foreground" style={{ height: 50, borderRadius: 25, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}>
          <SymbolView name="play.fill" size={14} tintColor={c.bg} />
          <Text style={[T.label, { color: c.bg, fontSize: 15 }]}>Play all · {entry.listenMinutes} min</Text>
        </PressScale>
        <View style={{ marginTop: 6 }}>
          <Segmented
            value={tab}
            onChange={setTab}
            height={40}
            inset={4}
            trackClass="bg-fill"
            thumbClass="bg-surface"
            thumbStyle={{ boxShadow: "0 1px 3px rgba(40,28,10,0.12)" }}
            labelStyle={T.label}
            options={[
              { value: "lessons", label: `${lessonCount} Lessons` },
              { value: "rules", label: `${ruleCount} Rules` },
            ]}
          />
        </View>
      </View>
    );
  },

  ModuleHeading({ title, index }) {
    return (
      <View style={{ paddingHorizontal: 24, paddingTop: 34, paddingBottom: 6, gap: 6 }}>
        <Text className="text-accent" style={T.eyebrow}>
          Part {ROMAN[index]}
        </Text>
        <Text className="text-foreground" style={T.heading}>
          {title}
        </Text>
      </View>
    );
  },

  LessonRow({ n, lesson, current, onOpen, onPlay }) {
    const p = usePlayer();
    const c = useC();
    return (
      <PressScale onPress={onOpen} scale={0.985} haptic="select">
        <View style={{ marginHorizontal: 24 }}>
          <Hairline />
          <View style={{ flexDirection: "row", gap: 14, paddingVertical: 18, alignItems: "flex-start" }}>
            <Text className={current ? "text-accent" : "text-muted"} style={{ fontFamily: SERIF, fontSize: 26, lineHeight: 28, width: 36, fontVariant: ["tabular-nums"], fontWeight: "400" }}>
              {String(n).padStart(2, "0")}
            </Text>
            <View style={{ flex: 1, gap: 5 }}>
              <Text className={current ? "text-accent" : "text-foreground"} style={T.rowTitle}>
                {lesson.title}
              </Text>
              <Text className="text-muted" numberOfLines={2} style={T.body}>
                {lesson.summary}
              </Text>
              <Text className="text-muted" style={[T.caption, { fontVariant: ["tabular-nums"] }]}>
                {current && p.preparing ? "Preparing audio…" : `${fmtDuration(listenSeconds(lesson))} listen · ${readMinutes(lesson)} min read`}
              </Text>
            </View>
            <PressScale onPress={onPlay} haptic="tap" scale={0.9} hitSlop={10}>
              <View
                className={current ? "bg-accent" : "border border-foreground/25"}
                style={{ width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", marginTop: 2 }}
              >
                {current ? <PlayGlyph size={13} color={c.paper} /> : <SymbolView name="play.fill" size={12} tintColor={c.fg} />}
              </View>
            </PressScale>
          </View>
        </View>
      </PressScale>
    );
  },

  RuleRow({ n, rule, taughtIn, onPress }) {
    return (
      <PressScale onPress={onPress} scale={0.985} haptic="select">
        <View style={{ marginHorizontal: 24 }}>
          <Hairline />
          <View style={{ paddingVertical: 20, gap: 8 }}>
            <Text className="text-accent" style={T.eyebrow}>
              Rule {n}
            </Text>
            <Text className="text-foreground" style={{ fontFamily: SERIF_I, fontSize: 20, lineHeight: 27 }}>
              {rule.statement}
            </Text>
            <Text className="text-muted" style={T.body}>
              {rule.rationale}
            </Text>
            <Text className="text-accent" style={T.caption}>
              Taught in “{taughtIn}” →
            </Text>
          </View>
        </View>
      </PressScale>
    );
  },

  LessonHeader({ mode, setMode, lesson, module, n }) {
    return (
      <View style={{ gap: 22, marginBottom: 26 }}>
        <Segmented
          value={mode}
          onChange={setMode}
          height={40}
          inset={4}
          thumbClass="bg-surface"
          thumbStyle={{ boxShadow: "0 1px 3px rgba(40,28,10,0.12)" }}
          labelStyle={T.label}
          options={[
            { value: "read", label: `Read · ${readMinutes(lesson)} min` },
            { value: "listen", label: `Listen · ${fmtDuration(listenSeconds(lesson))}` },
          ]}
        />
        {mode === "read" && (
          <View style={{ gap: 10 }}>
            <Text className="text-accent" style={T.eyebrow}>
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

  Listing({ block, n }) {
    const scheme = useScheme();
    const c = C[scheme];
    const v = block.verdict === "good" ? { label: "✓ Good", color: c.good } : block.verdict === "bad" ? { label: "✕ Avoid", color: c.bad } : { label: "Example", color: c.muted };
    return (
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
          <Text className="text-muted" style={T.eyebrow}>
            Listing {n}
          </Text>
          <Text style={[T.eyebrow, { color: v.color }]}>{v.label}</Text>
        </View>
        <View className="bg-surface-secondary" style={{ borderRadius: 6, borderLeftWidth: 3, borderLeftColor: v.color, overflow: "hidden" }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 14, paddingHorizontal: 16 }}>
            <Code code={block.code} language={block.language} palette={scheme === "dark" ? PALETTES.vitesseDark : PALETTES.vitesseLight} style={{ fontFamily: MONO, fontSize: 13, lineHeight: 21 }} />
          </ScrollView>
        </View>
        <Text className="text-muted" style={{ fontFamily: SERIF_I, fontSize: 15, lineHeight: 21 }}>
          {block.caption}
        </Text>
      </View>
    );
  },

  RuleCallout({ rule, n }) {
    return (
      <View style={{ paddingVertical: 6, gap: 12 }}>
        <Hairline className="bg-foreground/30" />
        <Text className="text-accent" style={[T.eyebrow, { marginTop: 6 }]}>
          Rule {n}
        </Text>
        <Text selectable className="text-foreground" style={{ fontFamily: SERIF_I, fontSize: 25, lineHeight: 33, letterSpacing: -0.3 }}>
          {rule.statement}
        </Text>
        <Text selectable className="text-muted" style={T.body}>
          {rule.rationale}
        </Text>
        <Hairline className="bg-foreground/30" />
      </View>
    );
  },

  Sources({ refs }) {
    return (
      <Text className="text-muted" style={[T.caption, { fontFamily: SANS, marginTop: 8, opacity: 0.8 }]}>
        Source · {refs.map((r) => `${r.file}, ${r.fromLine === r.toLine ? `line ${r.fromLine}` : `lines ${r.fromLine}–${r.toLine}`}`).join("; ")}
      </Text>
    );
  },

  ListenPanel({ lesson, module, mine, onPlay, onListing }) {
    const p = usePlayer();
    const c = useC();
    const listings = lesson.blocks.filter((b) => b.kind === "code");
    const total = mine ? p.duration : listenSeconds(lesson);
    return (
      <View style={{ gap: 26 }}>
        <View style={{ gap: 10 }}>
          <Text className="text-accent" style={T.eyebrow}>
            Now reading aloud · {module.title}
          </Text>
          <Text className="text-foreground" style={T.title}>
            {lesson.title}
          </Text>
        </View>
        <SeekTrack style={{ gap: 14, paddingVertical: 4 }}>
          {(pr, dragging) => (
            <>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
                <Text className="text-foreground" style={{ fontFamily: SERIF, fontSize: 60, lineHeight: 64, fontWeight: "300", letterSpacing: -2, fontVariant: ["tabular-nums"] }}>
                  {fmtDuration(mine ? pr * total : 0)}
                </Text>
                <Text className="text-muted" style={[T.label, { fontVariant: ["tabular-nums"] }]}>
                  of {fmtDuration(total)}
                </Text>
              </View>
              <View style={{ height: 14, justifyContent: "center" }}>
                <View className="bg-foreground/15" style={{ height: dragging ? 3 : 1.5 }} />
                <View className="bg-accent" style={{ position: "absolute", left: 0, height: dragging ? 3 : 1.5, width: `${(mine ? pr : 0) * 100}%` }} />
                {mine && <View className="bg-accent" style={{ position: "absolute", left: `${pr * 100}%`, marginLeft: -6, width: 12, height: 12, borderRadius: 6 }} />}
              </View>
            </>
          )}
        </SeekTrack>
        {mine ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Pressable onPress={p.cycleRate} hitSlop={10} style={{ width: 54 }}>
              <Text className="text-foreground" style={[T.label, { fontVariant: ["tabular-nums"] }]}>
                {p.rate}×
              </Text>
            </Pressable>
            <PressScale onPress={() => p.seekBy(-15)} haptic="tap" scale={0.9}>
              <Text className="text-foreground" style={[T.label, { fontSize: 16 }]}>
                −15
              </Text>
            </PressScale>
            <PressScale onPress={p.toggle} haptic="tap" scale={0.92}>
              <View className="bg-foreground" style={{ width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center" }}>
                <PlayGlyph size={26} color={c.bg} />
              </View>
            </PressScale>
            <PressScale onPress={() => p.seekBy(15)} haptic="tap" scale={0.9}>
              <Text className="text-foreground" style={[T.label, { fontSize: 16 }]}>
                +15
              </Text>
            </PressScale>
            <View style={{ width: 54 }} />
          </View>
        ) : (
          <PressScale onPress={() => (tap(), onPlay())} className="bg-foreground" style={{ height: 52, borderRadius: 26, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}>
            <SymbolView name="play.fill" size={14} tintColor={c.bg} />
            <Text style={[T.label, { color: c.bg, fontSize: 15 }]}>Listen · {fmtDuration(listenSeconds(lesson))}</Text>
          </PressScale>
        )}
        {mine && p.preparing && (
          <Text className="text-muted" style={[T.lede, { fontSize: 15, textAlign: "center" }]}>
            Preparing the audio for this Lesson. This happens on the first listen only.
          </Text>
        )}
        <Hairline />
        <Script
          lesson={lesson}
          mine={mine}
          gap={20}
          fade={[1, 0.38, 0.2]}
          style={{ fontFamily: SERIF, fontSize: 22, lineHeight: 33, fontWeight: "400", letterSpacing: -0.2 }}
        />
        {listings.length > 0 && (
          <View style={{ gap: 2 }}>
            <Hairline />
            {listings.map((b, i) => (
              <Pressable key={i} onPress={() => onListing(i + 1)} style={{ paddingVertical: 12, flexDirection: "row", gap: 10 }}>
                <Text className="text-accent" style={T.eyebrow}>
                  Listing {i + 1}
                </Text>
                <Text className="text-foreground flex-1" numberOfLines={1} style={{ fontFamily: SERIF_I, fontSize: 15 }}>
                  {b.kind === "code" ? b.caption : ""} →
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    );
  },

  PrevNext({ prev, next, onPrev, onNext }) {
    const Side = ({ l, dir, onPress }: { l?: { title: string }; dir: "prev" | "next"; onPress: () => void }) => (
      <Pressable disabled={!l} onPress={onPress} style={{ flex: 1, opacity: l ? 1 : 0.3, alignItems: dir === "prev" ? "flex-start" : "flex-end", gap: 3 }}>
        <Text className="text-accent" style={[T.eyebrow, { fontSize: 10 }]}>
          {dir === "prev" ? "← Previous" : "Next →"}
        </Text>
        <Text className="text-foreground" numberOfLines={1} style={{ fontFamily: SERIF, fontSize: 15, textAlign: dir === "prev" ? "left" : "right" }}>
          {l?.title ?? "—"}
        </Text>
      </Pressable>
    );
    return (
      <View className="bg-background" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: BAR_HEIGHT, paddingTop: 14, paddingBottom: BAR_PAD_BOTTOM, paddingHorizontal: 24 }}>
        <Hairline className="bg-foreground/20" />
        <View style={{ flexDirection: "row", gap: 24, paddingTop: 12 }}>
          <Side l={prev} dir="prev" onPress={onPrev} />
          <Side l={next} dir="next" onPress={onNext} />
        </View>
      </View>
    );
  },

  MiniPlayer({ lesson, bottom, onOpen }) {
    const p = usePlayer();
    const c = useC();
    const pct = p.duration ? p.currentTime / p.duration : 0;
    // Inverted: an ink bar on paper (paper on ink in dark), so it never reads as page content.
    return (
      <View style={{ position: "absolute", left: 14, right: 14, bottom }}>
        <PressScale onPress={onOpen} scale={0.98} haptic="select">
          <View className="bg-foreground" style={{ borderRadius: 16, borderCurve: "continuous", overflow: "hidden", boxShadow: "0 12px 30px -8px rgba(30,20,10,0.45)" }}>
            <View style={{ height: 2, backgroundColor: "rgba(127,127,127,0.25)" }}>
              <View style={{ height: 2, width: `${pct * 100}%`, backgroundColor: c.accent }} />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 16, gap: 14 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text numberOfLines={1} style={{ fontFamily: SERIF, fontSize: 16, color: c.bg }}>
                  {lesson.title}
                </Text>
                <Text numberOfLines={1} style={[T.caption, { color: c.bg, opacity: 0.6, fontVariant: ["tabular-nums"] }]}>
                  {p.preparing ? "Preparing audio…" : `${fmtDuration(p.currentTime)} / ${fmtDuration(p.duration)} · ${tdd.title}`}
                </Text>
              </View>
              <PressScale onPress={() => p.seekBy(-15)} haptic="tap" scale={0.86} hitSlop={10}>
                <Text style={[T.label, { color: c.bg }]}>−15</Text>
              </PressScale>
              <PressScale onPress={p.toggle} haptic="tap" scale={0.86} hitSlop={12}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.bg, alignItems: "center", justifyContent: "center" }}>
                  <PlayGlyph size={14} color={c.fg} />
                </View>
              </PressScale>
            </View>
          </View>
        </PressScale>
      </View>
    );
  },
};
