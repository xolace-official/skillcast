// PROTOTYPE — throwaway. Library.
import { LibraryA } from "@/PROTOTYPE-mobile-screens/variant-a";
import { LibraryB } from "@/PROTOTYPE-mobile-screens/variant-b";
import { LibraryC } from "@/PROTOTYPE-mobile-screens/variant-c";
import { useVariant } from "@/PROTOTYPE-mobile-screens/variant";
import { LibraryL } from "@/PROTOTYPE-mobile-screens/variant-d-looks";

export default function Library() {
  const { variant } = useVariant();
  return variant === "A" ? <LibraryA /> : variant === "B" ? <LibraryB /> : variant === "C" ? <LibraryC /> : <LibraryL />;
}
