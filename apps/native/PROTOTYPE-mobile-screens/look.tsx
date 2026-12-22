// PROTOTYPE — throwaway. Look provider for wayfinder ticket #22 (visual direction).
// Loads every direction's fonts at runtime (no new dev build) and applies the look's Uniwind
// theme for the current scheme. Open one directly:
//   skillcast://prototype-screens?variant=D&look=editorial&scheme=dark
import { GeistMono_400Regular, GeistMono_500Medium, GeistMono_600SemiBold } from "@expo-google-fonts/geist-mono";
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold } from "@expo-google-fonts/geist";
import { useFonts } from "expo-font";
import { type PropsWithChildren, useEffect, useState } from "react";
import { useColorScheme } from "react-native";
import { Uniwind } from "uniwind";

import { editorial } from "./looks/editorial";
import { type LookKey, LookCtx, type Scheme } from "./looks/kit";
import { mixEditorial, mixStudio } from "./looks/mix";
import { native } from "./looks/native";
import { studio } from "./looks/studio";

export const LOOKS = [native, editorial, studio, mixEditorial, mixStudio];

export function LookProvider({ initialLook, initialScheme, children }: PropsWithChildren<{ initialLook?: string; initialScheme?: string }>) {
  const system = useColorScheme() === "dark" ? "dark" : "light";
  const [lookKey, setLook] = useState<LookKey>(LOOKS.some((l) => l.key === initialLook) ? (initialLook as LookKey) : "native");
  const [scheme, setScheme] = useState<Scheme>(initialScheme === "dark" || initialScheme === "light" ? initialScheme : system);
  const [loaded] = useFonts({
    Satoshi: require("./fonts/Satoshi-Variable.ttf"),
    "Satoshi-Italic": require("./fonts/Satoshi-VariableItalic.ttf"),
    Sentient: require("./fonts/Sentient-Variable.ttf"),
    "Sentient-Italic": require("./fonts/Sentient-VariableItalic.ttf"),
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
    GeistMono_400Regular,
    GeistMono_500Medium,
    GeistMono_600SemiBold,
  });
  const kit = LOOKS.find((l) => l.key === lookKey)!;
  useEffect(() => {
    Uniwind.setTheme(kit.themes[scheme] as Parameters<typeof Uniwind.setTheme>[0]);
  }, [kit, scheme]);
  if (!loaded) return null;
  return <LookCtx value={{ kit, scheme, setLook, setScheme }}>{children}</LookCtx>;
}
