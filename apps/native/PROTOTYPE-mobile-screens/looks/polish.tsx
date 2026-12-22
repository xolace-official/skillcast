// PROTOTYPE — throwaway. Polish pieces shared by the looks, lifted from the sample-app survey for
// ticket #22. Everything here runs on the current dev build (Reanimated, haptics, SVG-free).
//   - PressScale: native-cook shared/PressScale + amber motion tokens (0.97, 120 ms, ease-out).
//   - Segmented: Medley segmented-picker / clarity segmented-control (sliding inset thumb).
//   - Script: oyelo PlayerLyricsView (opacity by distance from the active phrase, tap to seek).
//   - LiveBars: t3code ReadAloudBar waveform.
//   - highlight(): a tiny regex tokenizer, a stand-in for Shiki on its JS engine.
import * as Haptics from "expo-haptics";
import { type PropsWithChildren, type ReactNode, useEffect, useState } from "react";
import { Pressable, Text, type TextStyle, View, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import type { Lesson } from "../course-data";
import { usePlayer } from "../player";

export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const tap = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
export const select = () => Haptics.selectionAsync();

export function PressScale({
  onPress,
  style,
  children,
  scale = 0.97,
  haptic = "none",
  hitSlop,
  className,
}: PropsWithChildren<{
  onPress?: () => void;
  style?: ViewStyle | ViewStyle[];
  scale?: number;
  haptic?: "none" | "tap" | "select";
  hitSlop?: number;
  className?: string;
}>) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }], opacity: 0.85 + 0.15 * ((s.value - scale) / (1 - scale)) }));
  return (
    <Pressable
      hitSlop={hitSlop}
      onPressIn={() => (s.value = withTiming(scale, { duration: 120, easing: EASE_OUT }))}
      onPressOut={() => (s.value = withTiming(1, { duration: 180, easing: EASE_OUT }))}
      onPress={() => {
        if (haptic === "tap") tap();
        if (haptic === "select") select();
        onPress?.();
      }}
    >
      <Animated.View style={a}>
        <View className={className} style={style}>
          {children}
        </View>
      </Animated.View>
    </Pressable>
  );
}

// A track with a thumb that springs to the selected segment.
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  height = 36,
  inset = 3,
  radius,
  trackClass = "bg-fill",
  thumbClass = "bg-segment",
  thumbStyle,
  labelStyle,
  activeClass = "text-foreground",
  idleClass = "text-muted",
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  height?: number;
  inset?: number;
  radius?: number;
  trackClass?: string;
  thumbClass?: string;
  thumbStyle?: ViewStyle;
  labelStyle?: TextStyle;
  activeClass?: string;
  idleClass?: string;
}) {
  const [w, setW] = useState(0);
  const seg = (w - inset * 2) / options.length;
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = w ? withSpring(i * seg, { damping: 32, stiffness: 420, mass: 0.9 }) : 0;
  }, [i, seg, w, x]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const r = radius ?? height / 2;
  return (
    <View
      className={trackClass}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ height, borderRadius: r, borderCurve: "continuous", flexDirection: "row", padding: inset }}
    >
      {w > 0 && (
        <Animated.View style={[{ position: "absolute", top: inset, left: inset, width: seg, height: height - inset * 2 }, a]}>
          <View className={thumbClass} style={[{ flex: 1, borderRadius: r - inset, borderCurve: "continuous" }, thumbStyle]} />
        </Animated.View>
      )}
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => {
            if (o.value !== value) select();
            onChange(o.value);
          }}
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <Text className={o.value === value ? activeClass : idleClass} style={labelStyle}>
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// The Listening script as paragraphs. The active one is found from playback progress (no word
// timings yet), the rest fade by distance, and a tap seeks to the start of a paragraph.
export const scriptParagraphs = (lesson: Lesson) =>
  lesson.listeningScript.sections.join("\n\n").split(/\n\n+/).filter(Boolean);

export function Script({
  lesson,
  mine,
  style,
  activeStyle,
  gap = 18,
  fade = [1, 0.42, 0.24],
}: {
  lesson: Lesson;
  mine: boolean;
  style: TextStyle;
  activeStyle?: TextStyle;
  gap?: number;
  fade?: [number, number, number];
}) {
  const p = usePlayer();
  const paras = scriptParagraphs(lesson);
  const total = paras.reduce((n, x) => n + x.length, 0);
  const starts: number[] = [];
  paras.reduce((n, x) => (starts.push(n / total), n + x.length), 0);
  const progress = mine && p.duration ? p.currentTime / p.duration : -1;
  let active = -1;
  if (progress >= 0) starts.forEach((s, i) => progress >= s && (active = i));
  return (
    <View style={{ gap }}>
      {paras.map((para, i) => {
        const d = active < 0 ? 0 : Math.abs(i - active);
        const opacity = active < 0 ? 0.9 : fade[Math.min(d, 2)];
        return (
          <Pressable
            key={i}
            disabled={!mine}
            onPress={() => {
              select();
              p.seekTo(starts[i] * p.duration);
            }}
          >
            <Text className="text-foreground" style={[style, { opacity }, i === active ? activeStyle : null]}>
              {para}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Bars that breathe while audio plays and rest low when paused.
function Bar({ i, playing, color, w, h }: { i: number; playing: boolean; color: string; w: number; h: number }) {
  const v = useSharedValue(0.25);
  useEffect(() => {
    if (playing) {
      const d = 260 + ((i * 97) % 220);
      v.value = withRepeat(
        withSequence(withTiming(0.35 + ((i * 37) % 60) / 100, { duration: d }), withTiming(0.2 + ((i * 53) % 25) / 100, { duration: d })),
        -1,
        true,
      );
    } else v.value = withTiming(0.22, { duration: 200 });
  }, [playing, i, v]);
  const a = useAnimatedStyle(() => ({ transform: [{ scaleY: v.value }] }));
  return <Animated.View style={[{ width: w, height: h, borderRadius: w / 2, backgroundColor: color }, a]} />;
}

export function LiveBars({ playing, color, n = 5, w = 3, h = 18, gap = 2 }: { playing: boolean; color: string; n?: number; w?: number; h?: number; gap?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap, height: h }}>
      {Array.from({ length: n }, (_, i) => (
        <Bar key={i} i={i} playing={playing} color={color} w={w} h={h} />
      ))}
    </View>
  );
}

// ---- Syntax highlighting (regex stand-in) ----

export type TokenKind = "plain" | "keyword" | "string" | "comment" | "number" | "fn" | "type" | "punct";
const KW =
  /^(const|let|var|function|return|if|else|for|while|import|from|export|default|class|new|await|async|type|interface|extends|implements|throw|try|catch|of|in|as|true|false|null|undefined|void|this)$/;
const RX =
  /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|([{}()[\];,.<>=+\-*/!?:&|]+)/g;

export function highlight(code: string, language: string) {
  const lines: { text: string; kind: TokenKind }[][] = [[]];
  const push = (text: string, kind: TokenKind) => {
    text.split("\n").forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part) lines[lines.length - 1].push({ text: part, kind });
    });
  };
  const hashComments = /^(sh|bash|shell|python|py|yaml|yml|zsh)$/.test(language);
  let last = 0;
  for (const m of code.matchAll(RX)) {
    if (m.index! > last) push(code.slice(last, m.index), "plain");
    const [t, comment, str, num, word, punct] = m;
    let kind: TokenKind = "plain";
    if (comment) kind = comment.startsWith("#") && !hashComments ? "plain" : "comment";
    else if (str) kind = "string";
    else if (num) kind = "number";
    else if (word) {
      const next = code[m.index! + t.length];
      kind = KW.test(word) ? "keyword" : /^[A-Z]/.test(word) ? "type" : next === "(" ? "fn" : "plain";
    } else if (punct) kind = "punct";
    push(t, kind);
    last = m.index! + t.length;
  }
  if (last < code.length) push(code.slice(last), "plain");
  return lines;
}

// GitHub palette (t3code EnrichedMarkdownText) and Vitesse (expo-animated-streaming-text).
export const PALETTES = {
  githubDark: { plain: "#E6EDF3", keyword: "#FF7B72", string: "#A5D6FF", number: "#79C0FF", comment: "#8B949E", fn: "#D2A8FF", type: "#FFA657", punct: "#C9D1D9" },
  githubLight: { plain: "#1F2328", keyword: "#CF222E", string: "#0A3069", number: "#0550AE", comment: "#6E7781", fn: "#8250DF", type: "#953800", punct: "#57606A" },
  vitesseDark: { plain: "#DBD7CA", keyword: "#4D9375", string: "#C98A7D", number: "#4C9A91", comment: "#758575", fn: "#80A665", type: "#5DA994", punct: "#A59F8C" },
  vitesseLight: { plain: "#393A34", keyword: "#1E754F", string: "#B56959", number: "#2F798A", comment: "#A0ADA0", fn: "#59873A", type: "#2E808F", punct: "#8A8A7A" },
} satisfies Record<string, Record<TokenKind, string>>;

export function Code({
  code,
  language,
  palette,
  style,
  gutter,
  gutterStyle,
}: {
  code: string;
  language: string;
  palette: Record<TokenKind, string>;
  style: TextStyle;
  gutter?: boolean;
  gutterStyle?: TextStyle;
}) {
  const lines = highlight(code, language);
  return (
    <View style={{ flexDirection: "row" }}>
      {gutter && (
        <View style={{ paddingRight: 12 }}>
          {lines.map((_, i) => (
            <Text key={i} style={[style, gutterStyle, { textAlign: "right" }]}>
              {i + 1}
            </Text>
          ))}
        </View>
      )}
      <View>
        {lines.map((toks, i) => (
          <Text key={i} selectable style={style}>
            {toks.length ? toks.map((t, j) => <Text key={j} style={{ color: palette[t.kind] }}>{t.text}</Text>) : " "}
          </Text>
        ))}
      </View>
    </View>
  );
}
