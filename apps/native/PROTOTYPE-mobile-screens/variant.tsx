// PROTOTYPE — throwaway. Variant state + the floating switcher bar.
// Open a variant directly: skillcast://prototype-screens?variant=B
import { createContext, type PropsWithChildren, use, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
  const { stop } = usePlayer();
  const insets = useSafeAreaInsets();
  if (!__DEV__) return null;
  const i = VARIANTS.findIndex((v) => v.key === variant);
  const go = (d: number) => {
    stop();
    setVariant(VARIANTS[(i + d + VARIANTS.length) % VARIANTS.length].key);
  };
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
          PROTOTYPE {variant} · {VARIANTS[i].name}
        </Text>
        <Pressable onPress={() => go(1)} hitSlop={8} style={{ paddingHorizontal: 14, height: "100%", justifyContent: "center" }}>
          <Text style={{ color: "white", fontSize: 18, fontWeight: "800" }}>›</Text>
        </Pressable>
      </View>
    </View>
  );
}
