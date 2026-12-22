// PROTOTYPE — throwaway. Lesson.
import { useLocalSearchParams } from "expo-router";

import { LessonA } from "@/PROTOTYPE-mobile-screens/variant-a";
import { LessonB } from "@/PROTOTYPE-mobile-screens/variant-b";
import { LessonC } from "@/PROTOTYPE-mobile-screens/variant-c";
import { useVariant } from "@/PROTOTYPE-mobile-screens/variant";
import { LessonL } from "@/PROTOTYPE-mobile-screens/variant-d-looks";

export default function LessonScreen() {
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  const { variant } = useVariant();
  return variant === "A" ? <LessonA lessonId={lessonId} /> : variant === "B" ? <LessonB lessonId={lessonId} /> : variant === "C" ? <LessonC lessonId={lessonId} /> : <LessonL lessonId={lessonId} />;
}
