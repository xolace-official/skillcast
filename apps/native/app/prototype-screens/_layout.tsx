// PROTOTYPE — throwaway route for wayfinder tickets #14 (Mobile MVP screens) and #22 (visual
// direction). See PROTOTYPE-mobile-screens/README.md.
import { Stack, useGlobalSearchParams } from "expo-router";
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router/react-navigation";
import { View } from "react-native";

import { LookProvider } from "@/PROTOTYPE-mobile-screens/look";
import { useLookState } from "@/PROTOTYPE-mobile-screens/looks/kit";
import { PlayerProvider } from "@/PROTOTYPE-mobile-screens/player";
import { MiniPlayerB } from "@/PROTOTYPE-mobile-screens/variant-b";
import { ModeProvider } from "@/PROTOTYPE-mobile-screens/variant-c";
import { MiniPlayerL } from "@/PROTOTYPE-mobile-screens/variant-d-looks";
import { PrototypeSwitcher, VariantProvider, useVariant } from "@/PROTOTYPE-mobile-screens/variant";

function Overlays() {
  const { variant } = useVariant();
  return (
    <>
      {variant === "B" && <MiniPlayerB />}
      {variant === "D" && <MiniPlayerL />}
      <PrototypeSwitcher />
    </>
  );
}

function Navigator() {
  const { kit, scheme } = useLookState();
  const c = kit.nav[scheme];
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  // Hex colours only: a CSS-variable colour in headerStyle hid the large title in #14.
  const theme = {
    ...base,
    colors: { ...base.colors, background: c.background, card: c.background, text: c.text, primary: c.tint, border: c.border },
  };
  return (
    <ThemeProvider value={theme}>
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <Stack
          screenOptions={{
            headerBackButtonDisplayMode: "minimal",
            headerShadowVisible: false,
            headerTintColor: c.tint,
            headerTitleStyle: { color: c.text, ...kit.navTitle },
            headerLargeTitleStyle: { color: c.text, ...kit.navLargeTitle },
            contentStyle: { backgroundColor: c.background },
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="course/[courseId]" />
          <Stack.Screen name="lesson/[lessonId]" />
          <Stack.Screen
            name="player"
            options={{ presentation: "formSheet", sheetGrabberVisible: true, sheetAllowedDetents: [1.0], headerShown: false }}
          />
        </Stack>
        <Overlays />
      </View>
    </ThemeProvider>
  );
}

export default function PrototypeLayout() {
  const { variant, look, scheme } = useGlobalSearchParams<{ variant?: string; look?: string; scheme?: string }>();
  return (
    <LookProvider initialLook={look} initialScheme={scheme}>
      <PlayerProvider>
        <VariantProvider initial={variant ?? "D"}>
          <ModeProvider>
            <Navigator />
          </ModeProvider>
        </VariantProvider>
      </PlayerProvider>
    </LookProvider>
  );
}
