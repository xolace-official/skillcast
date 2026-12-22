// PROTOTYPE — throwaway. Course overview. Every Library entry opens the real tdd Course.
import { CourseA } from "@/PROTOTYPE-mobile-screens/variant-a";
import { CourseB } from "@/PROTOTYPE-mobile-screens/variant-b";
import { CourseC } from "@/PROTOTYPE-mobile-screens/variant-c";
import { useVariant } from "@/PROTOTYPE-mobile-screens/variant";
import { CourseL } from "@/PROTOTYPE-mobile-screens/variant-d-looks";

export default function CourseOverview() {
  const { variant } = useVariant();
  return variant === "A" ? <CourseA /> : variant === "B" ? <CourseB /> : variant === "C" ? <CourseC /> : <CourseL />; // D is drawn through the current look (#22); CourseD is the rough #14 version
}
