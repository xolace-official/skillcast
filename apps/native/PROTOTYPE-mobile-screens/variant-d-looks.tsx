// PROTOTYPE — throwaway. Variant D's flow (accepted in wayfinder ticket #14), drawn through the
// current look's slots (ticket #22). Behaviour is copied from variant-d.tsx / variant-c.tsx
// unchanged: tap a row to open a Lesson, ▶ plays it in place, Read / Listen tabs, sticky
// Previous / Next, auto-advance that Listen mode follows, mini-player everywhere but Listen mode.
import { Stack, router, usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  flatLessons,
  lessonById,
  lessonCount,
  lessonNumber,
  library,
  listingNumbers,
  nextLesson,
  prevLesson,
  rule,
  tdd,
} from "./course-data";
import { BAR_HEIGHT, useLook } from "./looks/kit";
import { usePlayer } from "./player";
import { SWITCHER_HEIGHT } from "./variant";
import { useMode } from "./variant-c";

const all = flatLessons(tdd);
const entry = library[0];
const teachingLesson = (ruleId: string) =>
  all.find((x) => x.lesson.blocks.some((b) => b.kind === "rule" && b.ruleId === ruleId))!;

export function LibraryL() {
  const L = useLook();
  const { width } = useWindowDimensions();
  const { pad, gap, rowGap } = L.library;
  const tile = Math.floor((width - pad * 2 - gap) / 2);
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: pad, paddingBottom: 170 }}>
      <Stack.Screen options={{ title: "Library", headerLargeTitleEnabled: true }} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: gap, rowGap }}>
        {library.map((c) => (
          <L.LibraryTile key={c.id} entry={c} width={tile} onPress={() => router.push(`/prototype-screens/course/${c.id}`)} />
        ))}
      </View>
    </ScrollView>
  );
}

export function CourseL() {
  const L = useLook();
  const p = usePlayer();
  const [tab, setTab] = useState<"lessons" | "rules">("lessons");
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 200 }}>
      <Stack.Screen options={{ title: L.courseNavTitle ? tdd.title : "", headerLargeTitleEnabled: L.courseNavTitle }} />
      <L.CourseHeader
        entry={entry}
        tab={tab}
        setTab={setTab}
        lessonCount={all.length}
        ruleCount={tdd.rules.length}
        onPlayAll={() => p.play(all[0].lesson.id, { autoAdvance: true })}
      />
      {tab === "lessons"
        ? all.map(({ lesson: l, module: m, moduleIndex, lessonIndex }, i) => {
            const current = p.lessonId === l.id;
            return (
              <View key={l.id}>
                {lessonIndex === 0 && <L.ModuleHeading title={m.title} index={moduleIndex} />}
                <L.LessonRow
                  n={i + 1}
                  lesson={l}
                  current={current}
                  onOpen={() => router.push(`/prototype-screens/lesson/${l.id}`)}
                  onPlay={() => (current ? p.toggle() : p.play(l.id, { autoAdvance: true }))}
                />
              </View>
            );
          })
        : tdd.rules.map((r, i) => {
            const t = teachingLesson(r.id);
            return (
              <L.RuleRow
                key={r.id}
                n={i + 1}
                rule={r}
                taughtIn={t.lesson.title}
                onPress={() => router.push(`/prototype-screens/lesson/${t.lesson.id}`)}
              />
            );
          })}
    </ScrollView>
  );
}

export function LessonL({ lessonId }: { lessonId: string }) {
  const L = useLook();
  const { lesson, module } = lessonById(lessonId);
  const { mode, setMode } = useMode();
  const p = usePlayer();
  const prev = prevLesson(lessonId);
  const next = nextLesson(lessonId);
  const scroll = useRef<ScrollView>(null);
  const go = (id: string) => {
    const wasPlaying = p.lessonId === lessonId && mode === "listen";
    router.replace(`/prototype-screens/lesson/${id}`);
    if (wasPlaying) p.play(id, { autoAdvance: true });
  };
  // In Listen mode the screen follows auto-advance to the next Lesson.
  const followed = useRef(p.lessonId);
  useEffect(() => {
    const was = followed.current;
    followed.current = p.lessonId;
    if (mode === "listen" && was === lessonId && p.lessonId && p.lessonId !== lessonId) {
      router.replace(`/prototype-screens/lesson/${p.lessonId}`);
    }
  }, [p.lessonId, mode, lessonId]);
  const listings = listingNumbers(lesson);
  return (
    <View className="flex-1 bg-background">
      <ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: L.lessonPad, paddingTop: 8, paddingBottom: BAR_HEIGHT + 150 }}
      >
        <Stack.Screen options={{ title: `${lessonNumber(lessonId)} of ${lessonCount}`, headerLargeTitleEnabled: false }} />
        <L.LessonHeader mode={mode} setMode={setMode} lesson={lesson} module={module} n={lessonNumber(lessonId)} total={lessonCount} />
        {mode === "read" ? (
          <View style={{ gap: L.blockGap }}>
            {lesson.blocks.map((b, i) => {
              const refs = b.kind === "rule" ? rule(b.ruleId).sources : b.sources;
              return (
                <View key={i}>
                  {b.kind === "prose" ? (
                    <L.Prose markdown={b.markdown} />
                  ) : b.kind === "code" ? (
                    <L.Listing block={b} n={listings.get(i)!} />
                  ) : (
                    <L.RuleCallout rule={rule(b.ruleId)} n={tdd.rules.findIndex((r) => r.id === b.ruleId) + 1} />
                  )}
                  <L.Sources refs={refs} />
                </View>
              );
            })}
          </View>
        ) : (
          <L.ListenPanel
            lesson={lesson}
            module={module}
            mine={p.lessonId === lessonId}
            onPlay={() => p.play(lessonId, { autoAdvance: true })}
            onListing={() => {
              setMode("read");
              scroll.current?.scrollTo({ y: 0, animated: false });
            }}
          />
        )}
      </ScrollView>
      <L.PrevNext prev={prev?.lesson} next={next?.lesson} onPrev={() => prev && go(prev.lesson.id)} onNext={() => next && go(next.lesson.id)} />
    </View>
  );
}

export function MiniPlayerL() {
  const L = useLook();
  const p = usePlayer();
  const { mode, setMode } = useMode();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const onLesson = pathname.startsWith("/prototype-screens/lesson/");
  if (!p.lessonId || (onLesson && mode === "listen")) return null;
  const { lesson } = lessonById(p.lessonId);
  const open = () => {
    setMode("listen");
    if (pathname !== `/prototype-screens/lesson/${p.lessonId}`) router.push(`/prototype-screens/lesson/${p.lessonId}`);
  };
  // On a Lesson (Read mode) it sits above the sticky Previous / Next bar; elsewhere above the switcher.
  const bottom = onLesson ? BAR_HEIGHT - 4 : Math.max(insets.bottom - 14, 6) + SWITCHER_HEIGHT + 8;
  return <L.MiniPlayer lesson={lesson} bottom={bottom} onOpen={open} />;
}
