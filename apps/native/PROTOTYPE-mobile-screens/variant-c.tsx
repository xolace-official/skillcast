// PROTOTYPE — throwaway. Variant C: one Lesson screen, Read / Listen toggle.
// Read and Listen are two modes of the same Lesson, switched at the top. Listen mode shows the
// Listening script as captions and offers the Lesson's Listings as jump-to-Read chips. The mode
// sticks across Lessons. Course overview has Lessons | Rules tabs (Rules first-class, each
// linking to the Lesson that teaches it). Sources shown inline under every block.
import { Stack, router } from "expo-router";
import { Tabs } from "heroui-native";
import { createContext, type PropsWithChildren, use, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";

import { LessonBlocks } from "./blocks";
import { Icon, PreparingNote, Scrubber, Transport, typeColor, typeLabel } from "./controls";
import {
  type Lesson,
  flatLessons,
  fmtDuration,
  lessonById,
  lessonCount,
  lessonNumber,
  library,
  listenSeconds,
  nextLesson,
  prevLesson,
  readMinutes,
  tdd,
  tddSkill,
} from "./course-data";
import { usePlayer } from "./player";

const BOTTOM = 140;
const all = flatLessons(tdd);

type Mode = "read" | "listen";
const ModeCtx = createContext<{ mode: Mode; setMode: (m: Mode) => void } | null>(null);
export function ModeProvider({ children }: PropsWithChildren) {
  const [mode, setMode] = useState<Mode>("read");
  return <ModeCtx value={{ mode, setMode }}>{children}</ModeCtx>;
}
export const useMode = () => use(ModeCtx)!;

export function LibraryC() {
  const { width } = useWindowDimensions();
  const tile = (width - 16 * 2 - 12) / 2;
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, paddingBottom: BOTTOM }}>
      <Stack.Screen options={{ title: "Library", headerLargeTitleEnabled: true }} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {library.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => router.push(`/prototype-screens/course/${c.id}`)}
            className="bg-surface rounded-2xl"
            style={{ width: tile, padding: 14, gap: 8, borderCurve: "continuous", minHeight: tile * 1.15 }}
          >
            <View style={{ width: 28, height: 4, borderRadius: 2, backgroundColor: typeColor[c.skillType] }} />
            <Text className="text-muted" style={{ fontSize: 11, fontWeight: "700", letterSpacing: 0.5 }}>
              {typeLabel[c.skillType].toUpperCase()}
            </Text>
            <Text className="text-foreground flex-1" style={{ fontSize: 17, fontWeight: "700" }}>
              {c.title}
            </Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Text className="text-muted" style={{ fontSize: 12 }}>
                📖 {c.readMinutes}m
              </Text>
              <Text className="text-muted" style={{ fontSize: 12 }}>
                🎧 {c.listenMinutes}m
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const teachingLesson = (ruleId: string) =>
  all.find((x) => x.lesson.blocks.some((b) => b.kind === "rule" && b.ruleId === ruleId))!;

export function CourseC() {
  const [tab, setTab] = useState("lessons");
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: BOTTOM }}>
      <Stack.Screen options={{ title: tdd.title, headerLargeTitleEnabled: true }} />
      <Text className="text-muted" style={{ fontSize: 15, lineHeight: 21 }}>
        {tdd.summary}
      </Text>
      <Text className="text-muted" style={{ fontSize: 12 }}>
        From the {tddSkill.name} Skill · {tddSkill.sourceFiles.length} Source files
      </Text>
      <Tabs value={tab} onValueChange={setTab} variant="primary">
        <Tabs.List>
          <Tabs.Indicator />
          <Tabs.Trigger value="lessons">
            <Tabs.Label>{lessonCount} Lessons</Tabs.Label>
          </Tabs.Trigger>
          <Tabs.Trigger value="rules">
            <Tabs.Label>{tdd.rules.length} Rules</Tabs.Label>
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs>
      {tab === "lessons"
        ? tdd.modules.map((m) => (
            <View key={m.id} style={{ gap: 6 }}>
              <Text className="text-foreground" style={{ fontSize: 17, fontWeight: "700" }}>
                {m.title}
              </Text>
              {m.lessons.map((l) => (
                <Pressable
                  key={l.id}
                  onPress={() => router.push(`/prototype-screens/lesson/${l.id}`)}
                  className="bg-surface rounded-xl"
                  style={{ padding: 12, gap: 4, borderCurve: "continuous" }}
                >
                  <Text className="text-foreground" style={{ fontSize: 16, fontWeight: "600" }}>
                    {l.title}
                  </Text>
                  <View style={{ flexDirection: "row", gap: 14 }}>
                    <Text className="text-muted" style={{ fontSize: 12 }}>
                      📖 {readMinutes(l)} min
                    </Text>
                    <Text className="text-muted" style={{ fontSize: 12 }}>
                      🎧 {fmtDuration(listenSeconds(l))}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ))
        : tdd.rules.map((r) => {
            const t = teachingLesson(r.id);
            return (
              <Pressable
                key={r.id}
                onPress={() => router.push(`/prototype-screens/lesson/${t.lesson.id}`)}
                className="bg-surface rounded-xl"
                style={{ padding: 12, gap: 6, borderCurve: "continuous" }}
              >
                <Text className="text-foreground" style={{ fontSize: 16, fontWeight: "700", lineHeight: 21 }}>
                  {r.statement}
                </Text>
                <Text className="text-muted" style={{ fontSize: 13, lineHeight: 18 }}>
                  {r.rationale}
                </Text>
                <Text className="text-accent" style={{ fontSize: 12 }}>
                  Taught in: {t.lesson.title} →
                </Text>
              </Pressable>
            );
          })}
    </ScrollView>
  );
}

function ListenMode({ lesson, autoAdvance }: { lesson: Lesson; autoAdvance?: boolean }) {
  const p = usePlayer();
  const { setMode } = useMode();
  const mine = p.lessonId === lesson.id;
  const listings = lesson.blocks.filter((b) => b.kind === "code");
  return (
    <View style={{ gap: 18 }}>
      {mine ? (
        <>
          <Scrubber />
          <Transport big />
          <PreparingNote />
        </>
      ) : (
        <Pressable
          onPress={() => p.play(lesson.id, { autoAdvance })}
          className="bg-accent rounded-2xl"
          style={{ flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center", padding: 16 }}
        >
          <Icon name="play.fill" size={18} color="white" />
          <Text style={{ color: "white", fontSize: 17, fontWeight: "700" }}>Play · {fmtDuration(listenSeconds(lesson))}</Text>
        </Pressable>
      )}
      {listings.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text className="text-muted" style={{ fontSize: 12, fontWeight: "700", letterSpacing: 0.5 }}>
            LISTINGS IN THIS LESSON
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {listings.map((b, i) => (
              <Pressable key={i} onPress={() => setMode("read")} className="bg-surface-secondary rounded-full px-3 py-1.5">
                <Text className="text-foreground" style={{ fontSize: 13 }}>
                  Listing {i + 1} · {b.kind === "code" ? b.caption : ""}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      <View style={{ gap: 8 }}>
        <Text className="text-muted" style={{ fontSize: 12, fontWeight: "700", letterSpacing: 0.5 }}>
          LISTENING SCRIPT
        </Text>
        {lesson.listeningScript.sections.join("\n\n").split(/\n\n+/).map((para, i) => (
          <Text key={i} selectable className="text-foreground" style={{ fontSize: 19, lineHeight: 28, opacity: 0.85 }}>
            {para}
          </Text>
        ))}
      </View>
    </View>
  );
}

// `combined` = variant D: auto-advance, and the screen follows the audio to the next Lesson.
export function LessonC({ lessonId, combined }: { lessonId: string; combined?: boolean }) {
  const { lesson, module } = lessonById(lessonId);
  const { mode, setMode } = useMode();
  const p = usePlayer();
  const prev = prevLesson(lessonId);
  const next = nextLesson(lessonId);
  const go = (id: string) => {
    const wasPlaying = p.lessonId === lessonId && mode === "listen";
    router.replace(`/prototype-screens/lesson/${id}`);
    if (wasPlaying) p.play(id, { autoAdvance: combined });
  };
  const followed = useRef(p.lessonId);
  useEffect(() => {
    const was = followed.current;
    followed.current = p.lessonId;
    if (combined && mode === "listen" && was === lessonId && p.lessonId && p.lessonId !== lessonId) {
      router.replace(`/prototype-screens/lesson/${p.lessonId}`);
    }
  }, [p.lessonId, combined, mode, lessonId]);
  return (
    <View className="flex-1 bg-background">
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: combined ? 280 : 200 }}>
        <Stack.Screen options={{ title: `${lessonNumber(lessonId)} / ${lessonCount}`, headerLargeTitleEnabled: false, headerRight: undefined }} />
        <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)} variant="primary">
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
        <View style={{ gap: 4 }}>
          <Text className="text-muted" style={{ fontSize: 13 }}>
            {module.title}
          </Text>
          <Text className="text-foreground" style={{ fontSize: 26, fontWeight: "800", lineHeight: 32 }}>
            {lesson.title}
          </Text>
        </View>
        {mode === "read" ? <LessonBlocks lesson={lesson} sourceMode="inline" /> : <ListenMode lesson={lesson} autoAdvance={combined} />}
      </ScrollView>
      <View
        className="bg-background border-t border-border"
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 10, paddingBottom: 70 }}
      >
        <Pressable disabled={!prev} onPress={() => prev && go(prev.lesson.id)} style={{ opacity: prev ? 1 : 0.3 }}>
          <Text className="text-accent" style={{ fontSize: 16, fontWeight: "600" }}>
            ‹ Previous
          </Text>
        </Pressable>
        <Pressable disabled={!next} onPress={() => next && go(next.lesson.id)} style={{ opacity: next ? 1 : 0.3 }}>
          <Text className="text-accent" style={{ fontSize: 16, fontWeight: "600" }}>
            Next ›
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
