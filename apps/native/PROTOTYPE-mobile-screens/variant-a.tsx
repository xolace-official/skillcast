// PROTOTYPE — throwaway. Variant A: Reader-first.
// Reading is the main act. Audio is an option *inside* a Lesson: a docked bar at its foot that
// expands into controls. No global mini-player, no auto-advance. Sources revealed by long-press.
import { Link, Stack, router } from "expo-router";
import { Button } from "heroui-native";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LessonBlocks } from "./blocks";
import { Icon, PlayPauseIcon, PreparingNote, Scrubber, Transport, typeLabel } from "./controls";
import {
  fmtDuration,
  lessonById,
  lessonCount,
  lessonNumber,
  library,
  listenSeconds,
  nextLesson,
  readMinutes,
  tdd,
  tddSkill,
} from "./course-data";
import { usePlayer } from "./player";

const BOTTOM = 140;

export function LibraryA() {
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: BOTTOM }}>
      <Stack.Screen options={{ title: "Library", headerLargeTitleEnabled: true }} />
      {library.map((c) => (
        <Link key={c.id} href={`/prototype-screens/course/${c.id}`} asChild>
          <Pressable className="bg-surface rounded-2xl p-4" style={{ gap: 6, borderCurve: "continuous" }}>
            <Text className="text-muted" style={{ fontSize: 12, fontWeight: "600" }}>
              {c.skillName} · {typeLabel[c.skillType]}
            </Text>
            <Text className="text-foreground" style={{ fontSize: 20, fontWeight: "700" }}>
              {c.title}
            </Text>
            <Text className="text-muted" numberOfLines={2} style={{ fontSize: 15, lineHeight: 20 }}>
              {c.summary}
            </Text>
            <Text className="text-muted" style={{ fontSize: 13, marginTop: 4 }}>
              {c.lessons} Lessons · {c.readMinutes} min read · {c.listenMinutes} min listen · {c.addedAgo}
            </Text>
          </Pressable>
        </Link>
      ))}
      <View className="rounded-2xl border border-dashed border-border p-4" style={{ gap: 4 }}>
        <Text className="text-foreground" style={{ fontWeight: "600" }}>
          Add a Course
        </Text>
        <Text className="text-muted" style={{ fontSize: 14 }}>
          Run <Text style={{ fontFamily: "Menlo" }}>skillcast</Text> on your computer and pick a Skill.
        </Text>
      </View>
    </ScrollView>
  );
}

export function CourseA() {
  const [rulesOpen, setRulesOpen] = useState(false);
  const first = tdd.modules[0].lessons[0];
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 24, paddingBottom: BOTTOM }}>
      <Stack.Screen options={{ title: "", headerLargeTitleEnabled: false }} />
      <View style={{ gap: 8 }}>
        <Text className="text-muted" style={{ fontSize: 13, fontWeight: "600" }}>
          {tddSkill.name} · {typeLabel[tdd.skillType]}
        </Text>
        <Text className="text-foreground" style={{ fontSize: 30, fontWeight: "800" }}>
          {tdd.title}
        </Text>
        <Text className="text-muted" style={{ fontSize: 16, lineHeight: 22 }}>
          {tdd.summary}
        </Text>
        <Button variant="primary" onPress={() => router.push(`/prototype-screens/lesson/${first.id}`)} className="mt-2">
          <Button.Label>Start reading</Button.Label>
        </Button>
      </View>

      {tdd.modules.map((m, mi) => (
        <View key={m.id} style={{ gap: 10 }}>
          <View style={{ gap: 2 }}>
            <Text className="text-muted" style={{ fontSize: 12, fontWeight: "700", letterSpacing: 0.6 }}>
              MODULE {mi + 1}
            </Text>
            <Text className="text-foreground" style={{ fontSize: 20, fontWeight: "700" }}>
              {m.title}
            </Text>
          </View>
          <View className="bg-surface rounded-2xl" style={{ borderCurve: "continuous" }}>
            {m.lessons.map((l, li) => (
              <Link key={l.id} href={`/prototype-screens/lesson/${l.id}`} asChild>
                <Pressable
                  className={li > 0 ? "border-t border-border" : ""}
                  style={{ flexDirection: "row", alignItems: "center", padding: 14, gap: 12 }}
                >
                  <Text className="text-muted" style={{ fontVariant: ["tabular-nums"], width: 26 }}>
                    {mi + 1}.{li + 1}
                  </Text>
                  <View className="flex-1" style={{ gap: 2 }}>
                    <Text className="text-foreground" style={{ fontSize: 16, fontWeight: "600" }}>
                      {l.title}
                    </Text>
                    <Text className="text-muted" numberOfLines={2} style={{ fontSize: 13 }}>
                      {l.summary}
                    </Text>
                  </View>
                  <Text className="text-muted" style={{ fontSize: 12 }}>
                    {readMinutes(l)} min
                  </Text>
                </Pressable>
              </Link>
            ))}
          </View>
        </View>
      ))}

      <View style={{ gap: 10 }}>
        <Pressable onPress={() => setRulesOpen(!rulesOpen)} style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text className="text-foreground" style={{ fontSize: 20, fontWeight: "700" }}>
            {tdd.rules.length} Rules
          </Text>
          <Text className="text-accent" style={{ fontSize: 15 }}>
            {rulesOpen ? "Hide" : "Show all"}
          </Text>
        </Pressable>
        {rulesOpen &&
          tdd.rules.map((r, i) => (
            <View key={r.id} style={{ flexDirection: "row", gap: 10 }}>
              <Text className="text-accent" style={{ fontWeight: "700", width: 22 }}>
                {i + 1}
              </Text>
              <Text className="text-foreground flex-1" style={{ fontSize: 15, lineHeight: 21 }}>
                {r.statement}
              </Text>
            </View>
          ))}
      </View>
    </ScrollView>
  );
}

function DockedPlayer({ lessonId }: { lessonId: string }) {
  const p = usePlayer();
  const insets = useSafeAreaInsets();
  const mine = p.lessonId === lessonId;
  const { lesson } = lessonById(lessonId);
  return (
    <View
      className="bg-surface border-t border-border"
      style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingBottom: insets.bottom + 36, paddingTop: 12, paddingHorizontal: 16, gap: 10 }}
    >
      {mine ? (
        <>
          <Scrubber />
          <Transport />
          <PreparingNote />
        </>
      ) : (
        <Pressable onPress={() => p.play(lessonId)} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Icon name="headphones" size={20} />
          <Text className="text-accent" style={{ fontSize: 16, fontWeight: "600" }}>
            Listen to this Lesson
          </Text>
          <Text className="text-muted" style={{ fontSize: 14 }}>
            · {fmtDuration(listenSeconds(lesson))}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export function LessonA({ lessonId }: { lessonId: string }) {
  const { lesson, module, moduleIndex } = lessonById(lessonId);
  const next = nextLesson(lessonId);
  const p = usePlayer();
  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: `Lesson ${lessonNumber(lessonId)} of ${lessonCount}`, headerLargeTitleEnabled: false, headerRight: undefined }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 260 }}>
        <View style={{ gap: 6 }}>
          <Text className="text-muted" style={{ fontSize: 13, fontWeight: "600" }}>
            Module {moduleIndex + 1} · {module.title}
          </Text>
          <Text className="text-foreground" style={{ fontSize: 28, fontWeight: "800", lineHeight: 34 }}>
            {lesson.title}
          </Text>
          <Text className="text-muted" style={{ fontSize: 16, lineHeight: 22 }}>
            {lesson.summary}
          </Text>
          <Text className="text-muted" style={{ fontSize: 12 }}>
            {readMinutes(lesson)} min read · long-press any block to see its Source file
          </Text>
        </View>
        <LessonBlocks lesson={lesson} sourceMode="tap" />
        {next && (
          <Pressable
            onPress={() => {
              if (p.lessonId === lessonId) p.stop();
              router.replace(`/prototype-screens/lesson/${next.lesson.id}`);
            }}
            className="bg-surface rounded-2xl p-4"
            style={{ gap: 4, borderCurve: "continuous" }}
          >
            <Text className="text-muted" style={{ fontSize: 12, fontWeight: "700" }}>
              NEXT LESSON
            </Text>
            <Text className="text-foreground" style={{ fontSize: 17, fontWeight: "700" }}>
              {next.lesson.title} →
            </Text>
          </Pressable>
        )}
      </ScrollView>
      <DockedPlayer lessonId={lessonId} />
    </View>
  );
}


