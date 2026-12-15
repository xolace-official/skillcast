// PROTOTYPE — throwaway. Small shared pieces: icons, scrubber, transport, covers.
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Slider, Spinner } from "heroui-native";
import { Pressable, Text, View } from "react-native";

import { fmtDuration } from "./course-data";
import { usePlayer } from "./player";

export function Icon({ name, size = 22, color }: { name: SymbolViewProps["name"]; size?: number; color?: string }) {
  return <SymbolView name={name} size={size} tintColor={color ?? "#0A84FF"} />;
}

export const typeColor: Record<string, string> = {
  "best-practices": "#5B5BD6",
  reference: "#0E9F6E",
  workflow: "#E8590C",
  design: "#D6409F",
  other: "#6B7280",
};

export const typeLabel: Record<string, string> = {
  "best-practices": "Best practices",
  reference: "Reference",
  workflow: "Workflow",
  design: "Design",
  other: "Other",
};

export function Cover({ skillType, title, size }: { skillType: string; title: string; size: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.16,
        borderCurve: "continuous",
        backgroundColor: typeColor[skillType] ?? "#6B7280",
        padding: size * 0.1,
        justifyContent: "flex-end",
        boxShadow: "0 6px 16px rgba(0,0,0,0.18)",
      }}
    >
      <Text numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: "white", fontWeight: "800", fontSize: Math.max(10, size * 0.12) }}>
        {title}
      </Text>
    </View>
  );
}

export function Scrubber() {
  const p = usePlayer();
  return (
    <View style={{ gap: 4 }}>
      <Slider
        value={p.currentTime}
        minValue={0}
        maxValue={Math.max(1, p.duration)}
        step={0.5}
        isDisabled={p.preparing}
        onChangeEnd={(v) => p.seekTo(Array.isArray(v) ? v[0] : v)}
      >
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
      </Slider>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text className="text-muted" style={{ fontSize: 12, fontVariant: ["tabular-nums"] }}>
          {fmtDuration(p.currentTime)}
        </Text>
        <Text className="text-muted" style={{ fontSize: 12, fontVariant: ["tabular-nums"] }}>
          -{fmtDuration(Math.max(0, p.duration - p.currentTime))}
        </Text>
      </View>
    </View>
  );
}

export function PlayPauseIcon({ size = 30, color }: { size?: number; color?: string }) {
  const p = usePlayer();
  if (p.preparing) return <Spinner size="sm" />;
  return <Icon name={p.playing ? "pause.fill" : "play.fill"} size={size} color={color} />;
}

export function Transport({ big }: { big?: boolean }) {
  const p = usePlayer();
  const s = big ? 1.4 : 1;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Pressable onPress={p.cycleRate} hitSlop={10} style={{ width: 56 }}>
        <Text className="text-foreground" style={{ fontSize: 15 * s * 0.85, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
          {p.rate}×
        </Text>
      </Pressable>
      <Pressable onPress={() => p.seekBy(-15)} hitSlop={10}>
        <Icon name="gobackward.15" size={26 * s} />
      </Pressable>
      <Pressable onPress={p.toggle} hitSlop={10} style={{ width: 56 * s, alignItems: "center" }}>
        <PlayPauseIcon size={38 * s} />
      </Pressable>
      <Pressable onPress={() => p.seekBy(15)} hitSlop={10}>
        <Icon name="goforward.15" size={26 * s} />
      </Pressable>
      <View style={{ width: 56 }} />
    </View>
  );
}

export function PreparingNote() {
  const p = usePlayer();
  if (!p.preparing) return null;
  return (
    <Text className="text-muted" style={{ fontSize: 13, textAlign: "center" }}>
      Preparing audio for this Lesson… (first listen only)
    </Text>
  );
}
