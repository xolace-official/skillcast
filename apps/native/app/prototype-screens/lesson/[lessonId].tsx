// PROTOTYPE — throwaway. Lesson.
import { useLocalSearchParams } from "expo-router";

import { LessonA } from "@/PROTOTYPE-mobile-screens/variant-a";
import { LessonB } from "@/PROTOTYPE-mobile-screens/variant-b";
import { LessonC } from "@/PROTOTYPE-mobile-screens/variant-c";
import { useVariant } from "@/PROTOTYPE-mobile-screens/variant";

export default function LessonScreen() {
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  const { variant } = useVariant();
  return variant === "A" ? <LessonA lessonId={lessonId} /> : variant === "B" ? <LessonB lessonId={lessonId} /> : <LessonC lessonId={lessonId} combined={variant === "D"} />;
}
