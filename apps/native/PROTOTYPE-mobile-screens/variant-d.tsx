// PROTOTYPE — throwaway. Variant D: Combined, from the review of A/B/C.
// Library = C's grid. Course overview = B's episode list without the big cover hero; tapping a
// row opens the Lesson, the round ▶ plays it without leaving. Lesson = C's Read / Listen with the
// sticky Previous / Next bar. Audio auto-advances through the Course, and in Listen mode the
// screen follows it. Mini-player everywhere except Listen mode; tapping it opens the playing
// Lesson in Listen mode (Listen mode *is* the full player, so there's no separate sheet).
import { Stack, router, usePathname } from "expo-router";
import { Button, Tabs } from "heroui-native";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Cover, Icon, PlayPauseIcon, typeColor, typeLabel } from "./controls";
import { flatLessons, fmtDuration, lessonById, library, listenSeconds, tdd, tddSkill } from "./course-data";
import { usePlayer } from "./player";
import { SWITCHER_HEIGHT } from "./variant";
import { useMode } from "./variant-c";

const all = flatLessons(tdd);
const entry = library[0];

const teachingLesson = (ruleId: string) =>
  all.find((x) => x.lesson.blocks.some((b) => b.kind === "rule" && b.ruleId === ruleId))!;

export function CourseD() {
  const p = usePlayer();
  const [tab, setTab] = useState("episodes");
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 190 }}>
      <Stack.Screen options={{ title: tdd.title, headerLargeTitleEnabled: true }} />
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ width: 28, height: 4, borderRadius: 2, backgroundColor: typeColor[tdd.skillType] }} />
          <Text className="text-muted" style={{ fontSize: 11, fontWeight: "700", letterSpacing: 0.5 }}>
            {typeLabel[tdd.skillType].toUpperCase()} · FROM THE {tddSkill.name.toUpperCase()} SKILL
          </Text>
        </View>
        <Text className="text-muted" style={{ fontSize: 15, lineHeight: 21 }}>
          {tdd.summary}
        </Text>
        <Text className="text-muted" style={{ fontSize: 13 }}>
          {all.length} Lessons · {entry.listenMinutes} min listen · {entry.readMinutes} min read
        </Text>
        <Button variant="primary" className="mt-1" onPress={() => p.play(all[0].lesson.id, { autoAdvance: true })}>
          <Icon name="play.fill" size={16} color="white" />
          <Button.Label>Play all</Button.Label>
        </Button>
        <Tabs value={tab} onValueChange={setTab} variant="primary" className="mt-2">
          <Tabs.List>
            <Tabs.Indicator />
            <Tabs.Trigger value="episodes">
              <Tabs.Label>{all.length} Lessons</Tabs.Label>
            </Tabs.Trigger>
            <Tabs.Trigger value="rules">
              <Tabs.Label>{tdd.rules.length} Rules</Tabs.Label>
            </Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </View>

      {tab === "episodes"
        ? all.map(({ lesson: l, module: m, lessonIndex }, i) => {
            const current = p.lessonId === l.id;
            return (
              <View key={l.id}>
                {lessonIndex === 0 && (
                  <Text className="text-muted px-4 pt-5 pb-1" style={{ fontSize: 12, fontWeight: "700", letterSpacing: 0.6 }}>
                    {m.title.toUpperCase()}
                  </Text>
                )}
                <Pressable
                  onPress={() => router.push(`/prototype-screens/lesson/${l.id}`)}
                  className="border-b border-border mx-4"
                  style={{ flexDirection: "row", alignItems: "center", paddingVertical: 14, gap: 14 }}
                >
                  <View className="flex-1" style={{ gap: 3 }}>
                    <Text className={current ? "text-accent" : "text-foreground"} style={{ fontSize: 16, fontWeight: "600" }}>
                      {i + 1}. {l.title}
                    </Text>
                    <Text className="text-muted" numberOfLines={2} style={{ fontSize: 13, lineHeight: 18 }}>
                      {l.summary}
                    </Text>
                    <Text className="text-muted" style={{ fontSize: 12, fontVariant: ["tabular-nums"] }}>
                      {current && p.preparing ? "Preparing audio…" : fmtDuration(listenSeconds(l))}
                    </Text>
                  </View>
                  <Pressable
                    hitSlop={10}
                    onPress={() => (current ? p.toggle() : p.play(l.id, { autoAdvance: true }))}
                    className={current ? "bg-accent" : "bg-surface-secondary"}
                    style={{ width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" }}
                  >
                    {current ? <PlayPauseIcon size={15} color="white" /> : <Icon name="play.fill" size={14} />}
                  </Pressable>
                </Pressable>
              </View>
            );
          })
        : tdd.rules.map((r) => {
            const t = teachingLesson(r.id);
            return (
              <Pressable
                key={r.id}
                onPress={() => router.push(`/prototype-screens/lesson/${t.lesson.id}`)}
                className="border-b border-border mx-4"
                style={{ paddingVertical: 14, gap: 5 }}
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

export function MiniPlayerD() {
  const p = usePlayer();
  const { mode, setMode } = useMode();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const onLesson = pathname.startsWith("/prototype-screens/lesson/");
  if (!p.lessonId || (onLesson && mode === "listen")) return null;
  const { lesson } = lessonById(p.lessonId);
  const pct = p.duration ? p.currentTime / p.duration : 0;
  const open = () => {
    setMode("listen");
    if (pathname !== `/prototype-screens/lesson/${p.lessonId}`) router.push(`/prototype-screens/lesson/${p.lessonId}`);
  };
  // On a Lesson (Read mode) sit above the sticky Previous / Next bar; elsewhere above the switcher.
  const bottom = onLesson ? 108 : Math.max(insets.bottom - 14, 6) + SWITCHER_HEIGHT + 8;
  return (
    <Pressable
      onPress={open}
      className="bg-surface"
      style={{ position: "absolute", left: 10, right: 10, bottom, borderRadius: 16, borderCurve: "continuous", overflow: "hidden", boxShadow: "0 6px 20px rgba(0,0,0,0.25)" }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", padding: 10, gap: 12 }}>
        <Cover skillType={tdd.skillType} title="" size={40} />
        <View className="flex-1">
          <Text className="text-foreground" numberOfLines={1} style={{ fontWeight: "600" }}>
            {lesson.title}
          </Text>
          <Text className="text-muted" numberOfLines={1} style={{ fontSize: 12 }}>
            {p.preparing ? "Preparing audio…" : `${tdd.title}${p.autoAdvance ? " · autoplay" : ""}`}
          </Text>
        </View>
        <Pressable onPress={p.toggle} hitSlop={12}>
          <PlayPauseIcon size={24} />
        </Pressable>
        <Pressable onPress={() => p.seekBy(15)} hitSlop={12}>
          <Icon name="goforward.15" size={22} />
        </Pressable>
      </View>
      <View className="bg-accent" style={{ height: 2, width: `${pct * 100}%` }} />
    </Pressable>
  );
}
