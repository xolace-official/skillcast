// PROTOTYPE — throwaway. The contract every visual direction ("look") fills in, for wayfinder
// ticket #22. The flow is variant D and is fixed: the screens in ../variant-d-looks.tsx own all
// behaviour (navigation, the player, auto-advance) and draw through these slots. A look only
// decides how things look, so the directions can disagree about structure inside each slot.
import { createContext, type FC, type PropsWithChildren, type ReactNode, use, useRef, useState } from "react";
import { type GestureResponderEvent, Text, type TextStyle, View, type ViewStyle } from "react-native";

import type { CodeBlock, LibraryEntry, Lesson, Module, Rule, SourceRef } from "../course-data";
import { usePlayer } from "../player";

export type Scheme = "light" | "dark";
export type LookKey = "native" | "editorial" | "studio" | "mix-editorial" | "mix-studio";
export type Mode = "read" | "listen";

export type LookKit = {
  key: LookKey;
  name: string;
  // Hex colours the native navigation bar needs (it can't read CSS variables).
  nav: Record<Scheme, { background: string; text: string; tint: string; border: string }>;
  navTitle?: { fontFamily?: string; fontWeight?: "400" | "500" | "600" | "700" };
  navLargeTitle?: { fontFamily?: string; fontWeight?: "400" | "500" | "600" | "700" };
  // Uniwind theme names, light and dark. HeroUI's own default themes are "light" / "dark".
  themes: Record<Scheme, string>;
  library: { pad: number; gap: number; rowGap: number; tileAspect: number };
  courseNavTitle: boolean; // false = the header draws its own title, the nav bar stays empty
  lessonPad: number;
  blockGap: number;
  LibraryTile: FC<{ entry: LibraryEntry; width: number; onPress: () => void }>;
  CourseHeader: FC<{
    entry: LibraryEntry;
    tab: "lessons" | "rules";
    setTab: (t: "lessons" | "rules") => void;
    lessonCount: number;
    ruleCount: number;
    onPlayAll: () => void;
  }>;
  ModuleHeading: FC<{ title: string; index: number }>;
  LessonRow: FC<{ n: number; lesson: Lesson; current: boolean; onOpen: () => void; onPlay: () => void }>;
  RuleRow: FC<{ n: number; rule: Rule; taughtIn: string; onPress: () => void }>;
  LessonHeader: FC<{ mode: Mode; setMode: (m: Mode) => void; lesson: Lesson; module: Module; n: number; total: number }>;
  Prose: FC<{ markdown: string }>;
  Listing: FC<{ block: CodeBlock; n: number }>;
  RuleCallout: FC<{ rule: Rule; n: number }>;
  Sources: FC<{ refs: SourceRef[] }>;
  ListenPanel: FC<{ lesson: Lesson; module: Module; mine: boolean; onPlay: () => void; onListing: (n: number) => void }>;
  PrevNext: FC<{ prev?: Lesson; next?: Lesson; onPrev: () => void; onNext: () => void }>;
  MiniPlayer: FC<{ lesson: Lesson; bottom: number; onOpen: () => void }>;
};

// Height of the sticky Previous / Next bar, including room for the prototype switcher under it.
export const BAR_HEIGHT = 112;
export const BAR_PAD_BOTTOM = 62;

// ---- Look + scheme state (provider lives in ../look.tsx) ----

export const LookCtx = createContext<{
  kit: LookKit;
  scheme: Scheme;
  setLook: (k: LookKey) => void;
  setScheme: (s: Scheme) => void;
} | null>(null);
export const useLookState = () => use(LookCtx)!;
export const useLook = () => use(LookCtx)!.kit;
export const useScheme = () => use(LookCtx)!.scheme;

// ---- Shared helpers looks may use ----

// Deterministic bars for a waveform, seeded by a string, values 0.15–1.
export function waveform(seed: string, n: number) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
    const r = ((h >>> 0) % 1000) / 1000;
    const env = 0.55 + 0.45 * Math.sin((i / n) * Math.PI); // fuller in the middle
    out.push(Math.max(0.15, Math.min(1, r * env + 0.12)));
  }
  return out;
}

export type InlineStyles = { base: TextStyle; bold: TextStyle; italic: TextStyle; code: TextStyle; codeClass?: string };

// Bold / italic / inline code: all the tdd Course uses. Stand-in for react-native-enriched-markdown.
export function Inline({ text, s }: { text: string; s: InlineStyles }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") ? (
          <Text key={i} style={s.bold}>
            {p.slice(2, -2)}
          </Text>
        ) : p.startsWith("`") ? (
          <Text key={i} style={s.code} className={s.codeClass}>
            {p.slice(1, -1)}
          </Text>
        ) : p.startsWith("*") ? (
          <Text key={i} style={s.italic}>
            {p.slice(1, -1)}
          </Text>
        ) : (
          <Text key={i}>{p}</Text>
        ),
      )}
    </>
  );
}

export function ProseBase({
  markdown,
  s,
  gap = 12,
  bullet = "•",
  textClass = "text-foreground",
  bulletClass = "text-muted",
}: {
  markdown: string;
  s: InlineStyles;
  gap?: number;
  bullet?: ReactNode;
  textClass?: string;
  bulletClass?: string;
}) {
  return (
    <View style={{ gap }}>
      {markdown.split(/\n\n+/).map((para, i) => {
        const lines = para.split("\n");
        if (lines.every((l) => l.startsWith("- "))) {
          return (
            <View key={i} style={{ gap: gap * 0.5 }}>
              {lines.map((l, j) => (
                <View key={j} style={{ flexDirection: "row", gap: 10 }}>
                  <Text className={bulletClass} style={s.base}>
                    {bullet}
                  </Text>
                  <Text selectable className={`${textClass} flex-1`} style={s.base}>
                    <Inline text={l.slice(2)} s={s} />
                  </Text>
                </View>
              ))}
            </View>
          );
        }
        return (
          <Text key={i} selectable className={textClass} style={s.base}>
            <Inline text={para} s={s} />
          </Text>
        );
      })}
    </View>
  );
}

// A touch surface that seeks the shared player: tap or drag along it. Renders whatever the look
// draws for a given progress (0–1), so a slider, a hairline and a waveform all seek the same way.
export function SeekTrack({ style, children }: { style?: ViewStyle; children: (progress: number, dragging: boolean) => ReactNode }) {
  const p = usePlayer();
  const width = useRef(1);
  const [drag, setDrag] = useState<number | null>(null);
  const at = (e: GestureResponderEvent) => Math.max(0, Math.min(1, e.nativeEvent.locationX / width.current));
  const progress = drag ?? (p.duration ? p.currentTime / p.duration : 0);
  return (
    <View
      style={style}
      onLayout={(e) => (width.current = e.nativeEvent.layout.width || 1)}
      onStartShouldSetResponder={() => !p.preparing}
      onMoveShouldSetResponder={() => !p.preparing}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => setDrag(at(e))}
      onResponderMove={(e) => setDrag(at(e))}
      onResponderRelease={(e) => {
        p.seekTo(Math.min(p.duration - 0.4, at(e) * p.duration));
        setDrag(null);
      }}
    >
      {children(progress, drag != null)}
    </View>
  );
}
