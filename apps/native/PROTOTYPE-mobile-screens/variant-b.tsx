// PROTOTYPE — throwaway. Variant B: Podcast-style (listen-first).
// A Course is a show and its Lessons are episodes. Tapping a row plays it; reading is secondary
// ("Read along" from the player, or the book button on a row). A global mini-player sits above
// the content and opens a full-screen player. Playback auto-advances through the Course.
import { Stack, router } from "expo-router";
import { Button } from "heroui-native";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LessonBlocks } from "./blocks";
import { Cover, Icon, PlayPauseIcon, PreparingNote, Scrubber, Transport, typeLabel } from "./controls";
import {
  flatLessons,
  fmtDuration,
  lessonById,
  lessonNumber,
  library,
  listenSeconds,
  nextLesson,
  tdd,
  tddSkill,
} from "./course-data";
import { usePlayer } from "./player";
import { SWITCHER_HEIGHT } from "./variant";

const BOTTOM = 170;
const all = flatLessons(tdd);

export function LibraryB() {
  const p = usePlayer();
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 28, paddingBottom: BOTTOM }}>
      <Stack.Screen options={{ title: "Library", headerLargeTitleEnabled: true }} />
      {library.map((c) => (
        <Pressable key={c.id} onPress={() => router.push(`/prototype-screens/course/${c.id}`)} style={{ flexDirection: "row", gap: 16 }}>
          <Cover skillType={c.skillType} title={c.title} size={112} />
          <View className="flex-1" style={{ gap: 4, justifyContent: "center" }}>
            <Text className="text-foreground" style={{ fontSize: 18, fontWeight: "700" }}>
              {c.title}
            </Text>
            <Text className="text-muted" style={{ fontSize: 13 }}>
              {c.lessons} episodes · {c.listenMinutes} min
            </Text>
            <Pressable
              onPress={() => p.play(all[0].lesson.id, { autoAdvance: true })}
              className="bg-accent rounded-full"
              style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 14, paddingVertical: 7, marginTop: 6 }}
            >
              <Icon name="play.fill" size={13} color="white" />
              <Text style={{ color: "white", fontWeight: "700", fontSize: 14 }}>Play</Text>
            </Pressable>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function CourseB() {
  const p = usePlayer();
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: BOTTOM }}>
      <Stack.Screen options={{ title: "", headerLargeTitleEnabled: false }} />
      <View style={{ alignItems: "center", padding: 20, gap: 10 }}>
        <Cover skillType={tdd.skillType} title={tdd.title} size={200} />
        <Text className="text-foreground" style={{ fontSize: 24, fontWeight: "800", textAlign: "center", marginTop: 8 }}>
          {tdd.title}
        </Text>
        <Text className="text-muted" style={{ fontSize: 14 }}>
          {tddSkill.name} · {typeLabel[tdd.skillType]} · {all.length} episodes
        </Text>
        <Text className="text-muted" style={{ fontSize: 15, lineHeight: 21, textAlign: "center" }}>
          {tdd.summary}
        </Text>
        <Button variant="primary" className="self-stretch mt-2" onPress={() => p.play(all[0].lesson.id, { autoAdvance: true })}>
          <Icon name="play.fill" size={16} color="white" />
          <Button.Label>Play all</Button.Label>
        </Button>
      </View>
      {all.map(({ lesson: l, module: m, lessonIndex }, i) => {
        const current = p.lessonId === l.id;
        return (
          <View key={l.id}>
            {lessonIndex === 0 && (
              <Text className="text-muted px-5 pt-5 pb-1" style={{ fontSize: 12, fontWeight: "700", letterSpacing: 0.6 }}>
                {m.title.toUpperCase()}
              </Text>
            )}
            <Pressable
              onPress={() => (current ? p.toggle() : p.play(l.id, { autoAdvance: true }))}
              className="border-b border-border mx-5"
              style={{ flexDirection: "row", alignItems: "center", paddingVertical: 14, gap: 14 }}
            >
              <View className={current ? "bg-accent" : "bg-surface-secondary"} style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" }}>
                {current ? <PlayPauseIcon size={14} color="white" /> : <Icon name="play.fill" size={13} />}
              </View>
              <View className="flex-1" style={{ gap: 2 }}>
                <Text className={current ? "text-accent" : "text-foreground"} style={{ fontSize: 16, fontWeight: "600" }}>
                  {i + 1}. {l.title}
                </Text>
                <Text className="text-muted" numberOfLines={1} style={{ fontSize: 13 }}>
                  {fmtDuration(listenSeconds(l))} · {l.summary}
                </Text>
              </View>
              <Pressable hitSlop={10} onPress={() => router.push(`/prototype-screens/lesson/${l.id}`)}>
                <Icon name="book" size={20} />
              </Pressable>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

export function MiniPlayerB() {
  const p = usePlayer();
  const insets = useSafeAreaInsets();
  if (!p.lessonId) return null;
  const { lesson } = lessonById(p.lessonId);
  const pct = p.duration ? p.currentTime / p.duration : 0;
  return (
    <Pressable
      onPress={() => router.push("/prototype-screens/player")}
      className="bg-surface"
      style={{
        position: "absolute",
        left: 10,
        right: 10,
        bottom: Math.max(insets.bottom - 14, 6) + SWITCHER_HEIGHT + 8,
        borderRadius: 16,
        borderCurve: "continuous",
        overflow: "hidden",
        boxShadow: "0 6px 20px rgba(0,0,0,0.18)",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", padding: 10, gap: 12 }}>
        <Cover skillType={tdd.skillType} title="" size={40} />
        <View className="flex-1">
          <Text className="text-foreground" numberOfLines={1} style={{ fontWeight: "600" }}>
            {lesson.title}
          </Text>
          <Text className="text-muted" numberOfLines={1} style={{ fontSize: 12 }}>
            {p.preparing ? "Preparing audio…" : tdd.title}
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

export function FullPlayerB() {
  const p = usePlayer();
  if (!p.lessonId) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-muted">Nothing playing</Text>
      </View>
    );
  }
  const { lesson, module } = lessonById(p.lessonId);
  const upNext = all.slice(lessonNumber(p.lessonId));
  return (
    <ScrollView className="bg-background" contentContainerStyle={{ padding: 24, gap: 18, paddingBottom: 80 }}>
      <View style={{ alignItems: "center", paddingTop: 12 }}>
        <Cover skillType={tdd.skillType} title={tdd.title} size={240} />
      </View>
      <View style={{ gap: 4 }}>
        <Text className="text-foreground" style={{ fontSize: 22, fontWeight: "800" }}>
          {lesson.title}
        </Text>
        <Text className="text-muted" style={{ fontSize: 15 }}>
          {module.title} · {tdd.title}
        </Text>
      </View>
      <Scrubber />
      <Transport big />
      <PreparingNote />
      <Button
        variant="secondary"
        onPress={() => {
          router.back();
          router.push(`/prototype-screens/lesson/${lesson.id}`);
        }}
      >
        <Icon name="text.book.closed" size={16} />
        <Button.Label>Read along</Button.Label>
      </Button>
      {upNext.length > 0 && (
        <View style={{ gap: 8, marginTop: 8 }}>
          <Text className="text-foreground" style={{ fontSize: 17, fontWeight: "700" }}>
            Up next {p.autoAdvance ? "· autoplay on" : ""}
          </Text>
          {upNext.map(({ lesson: l }) => (
            <Pressable key={l.id} onPress={() => p.play(l.id, { autoAdvance: true })} style={{ flexDirection: "row", gap: 10 }}>
              <Text className="text-foreground flex-1" numberOfLines={1}>
                {l.title}
              </Text>
              <Text className="text-muted" style={{ fontVariant: ["tabular-nums"] }}>
                {fmtDuration(listenSeconds(l))}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

export function LessonB({ lessonId }: { lessonId: string }) {
  const { lesson, module } = lessonById(lessonId);
  const p = usePlayer();
  const current = p.lessonId === lessonId;
  const next = nextLesson(lessonId);
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: BOTTOM + 40 }}>
      <Stack.Screen
        options={{
          title: module.title,
          headerLargeTitleEnabled: false,
          headerRight: () => (
            <Pressable onPress={() => (current ? p.toggle() : p.play(lessonId, { autoAdvance: true }))} hitSlop={10}>
              {current ? <PlayPauseIcon size={20} /> : <Icon name="play.circle" size={24} />}
            </Pressable>
          ),
        }}
      />
      {current && (
        <View className="bg-accent/10 rounded-full self-start px-3 py-1.5" style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
          <Icon name="waveform" size={14} />
          <Text className="text-accent" style={{ fontSize: 13, fontWeight: "600" }}>
            {p.preparing ? "Preparing audio…" : `Now playing · ${fmtDuration(p.currentTime)}`}
          </Text>
        </View>
      )}
      <Text className="text-foreground" style={{ fontSize: 26, fontWeight: "800", lineHeight: 32 }}>
        {lesson.title}
      </Text>
      <LessonBlocks lesson={lesson} sourceMode="hidden" />
      {next && (
        <Button variant="secondary" onPress={() => router.replace(`/prototype-screens/lesson/${next.lesson.id}`)}>
          <Button.Label>Next: {next.lesson.title}</Button.Label>
        </Button>
      )}
    </ScrollView>
  );
}
