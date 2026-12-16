// PROTOTYPE — throwaway. Course overview. Every Library entry opens the real tdd Course.
import { CourseA } from "@/PROTOTYPE-mobile-screens/variant-a";
import { CourseB } from "@/PROTOTYPE-mobile-screens/variant-b";
import { CourseC } from "@/PROTOTYPE-mobile-screens/variant-c";
import { CourseD } from "@/PROTOTYPE-mobile-screens/variant-d";
import { useVariant } from "@/PROTOTYPE-mobile-screens/variant";

export default function CourseOverview() {
  const { variant } = useVariant();
  return variant === "A" ? <CourseA /> : variant === "B" ? <CourseB /> : variant === "C" ? <CourseC /> : <CourseD />;
}
