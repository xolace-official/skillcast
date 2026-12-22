// PROTOTYPE — throwaway. Variant state + the floating switcher bar.
// Open a variant directly: skillcast://prototype-screens?variant=B
import { createContext, type PropsWithChildren, use, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LOOKS } from "./look";
import { useLookState } from "./looks/kit";
import { usePlayer } from "./player";

export const VARIANTS = [
  { key: "A", name: "Reader-first" },
  { key: "B", name: "Podcast-style" },
  { key: "C", name: "Read / Listen toggle" },
  { key: "D", name: "Combined" },
] as const;
export type VariantKey = (typeof VARIANTS)[number]["key"];

const Ctx = createContext<{ variant: VariantKey; setVariant: (v: VariantKey) => void } | null>(null);
export const useVariant = () => use(Ctx)!;

export function VariantProvider({ initial, children }: PropsWithChildren<{ initial?: string }>) {
  const [variant, setVariant] = useState<VariantKey>(
    VARIANTS.some((v) => v.key === initial) ? (initial as VariantKey) : "A",
  );
  return <Ctx value={{ variant, setVariant }}>{children}</Ctx>;
}

export const SWITCHER_HEIGHT = 40;

export function PrototypeSwitcher() {
  const { variant, setVariant } = useVariant();
  const { kit, scheme, setLook, setScheme } = useLookState();
  const { stop } = usePlayer();
  const insets = useSafeAreaInsets();
  if (!__DEV__) return null;
  const i = VARIANTS.findIndex((v) => v.key === variant);
  // Ticket #22: on the accepted flow (D) the arrows cycle visual directions, not flows.
  const onLooks = variant === "D";
  const li = LOOKS.findIndex((l) => l.key === kit.key);
  const go = (d: number) => {
    if (onLooks) return setLook(LOOKS[(li + d + LOOKS.length) % LOOKS.length].key);
    stop();
    setVariant(VARIANTS[(i + d + VARIANTS.length) % VARIANTS.length].key);
  };
  const label = onLooks ? `LOOK ${li + 1} · ${kit.name}` : `PROTOTYPE ${variant} · ${VARIANTS[i].name}`;
  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", left: 0, right: 0, bottom: Math.max(insets.bottom - 14, 6), alignItems: "center" }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          height: SWITCHER_HEIGHT,
          borderRadius: 20,
          backgroundColor: "#FF2D87",
          boxShadow: "0 4px 14px rgba(0,0,0,0.35)",
        }}
      >
        <Pressable onPress={() => go(-1)} hitSlop={8} style={{ paddingHorizontal: 14, height: "100%", justifyContent: "center" }}>
          <Text style={{ color: "white", fontSize: 18, fontWeight: "800" }}>‹</Text>
        </Pressable>
        <Text style={{ color: "white", fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
          {label}
        </Text>
        <Pressable onPress={() => go(1)} hitSlop={8} style={{ paddingHorizontal: 14, height: "100%", justifyContent: "center" }}>
          <Text style={{ color: "white", fontSize: 18, fontWeight: "800" }}>›</Text>
        </Pressable>
        <Pressable
          onPress={() => setScheme(scheme === "dark" ? "light" : "dark")}
          hitSlop={8}
          style={{ paddingRight: 14, paddingLeft: 2, height: "100%", justifyContent: "center" }}
        >
          <Text style={{ color: "white", fontSize: 15, fontWeight: "800" }}>{scheme === "dark" ? "☾" : "☀︎"}</Text>
        </Pressable>
      </View>
    </View>
  );
}
