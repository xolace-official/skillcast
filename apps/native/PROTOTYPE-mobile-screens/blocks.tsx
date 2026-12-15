// PROTOTYPE — throwaway. Lesson block renderers shared by all variants.
// Stand-in for react-native-enriched-markdown (the chosen renderer, whose asset vendoring step
// wasn't run here): handles the bold / italic / inline code / bullets the tdd Course actually uses.
import { Fragment, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { type Block, type Lesson, type SourceRef, listingNumbers, rule } from "./course-data";

const MONO = "Menlo";

function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") ? (
          <Text key={i} style={{ fontWeight: "700" }}>
            {p.slice(2, -2)}
          </Text>
        ) : p.startsWith("`") ? (
          <Text key={i} style={{ fontFamily: MONO, fontSize: 15 }} className="text-accent">
            {p.slice(1, -1)}
          </Text>
        ) : p.startsWith("*") ? (
          <Text key={i} style={{ fontStyle: "italic" }}>
            {p.slice(1, -1)}
          </Text>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

export function Prose({ markdown, size = 17 }: { markdown: string; size?: number }) {
  return (
    <View style={{ gap: 10 }}>
      {markdown.split(/\n\n+/).map((para, i) => {
        const lines = para.split("\n");
        if (lines.every((l) => l.startsWith("- "))) {
          return (
            <View key={i} style={{ gap: 6, paddingLeft: 4 }}>
              {lines.map((l, j) => (
                <View key={j} style={{ flexDirection: "row", gap: 10 }}>
                  <Text className="text-muted" style={{ fontSize: size, lineHeight: size * 1.5 }}>
                    •
                  </Text>
                  <Text selectable className="text-foreground flex-1" style={{ fontSize: size, lineHeight: size * 1.5 }}>
                    <Inline text={l.slice(2)} />
                  </Text>
                </View>
              ))}
            </View>
          );
        }
        return (
          <Text key={i} selectable className="text-foreground" style={{ fontSize: size, lineHeight: size * 1.5 }}>
            <Inline text={para} />
          </Text>
        );
      })}
    </View>
  );
}

const verdictStyle = {
  good: { label: "✓ Good", cls: "text-success", bar: "bg-success" },
  bad: { label: "✗ Avoid", cls: "text-danger", bar: "bg-danger" },
  neutral: { label: "Example", cls: "text-muted", bar: "bg-border" },
} as const;

export function CodeView({
  block,
  listing,
}: {
  block: Extract<Block, { kind: "code" }>;
  listing?: number;
}) {
  const v = verdictStyle[block.verdict];
  return (
    <View className="bg-surface rounded-2xl overflow-hidden border border-border" style={{ borderCurve: "continuous" }}>
      <View className="flex-row items-center px-3.5 pt-3 pb-2" style={{ gap: 8 }}>
        {listing != null && (
          <Text className="text-muted" style={{ fontSize: 12, fontWeight: "700", letterSpacing: 0.4 }}>
            LISTING {listing}
          </Text>
        )}
        <Text className={v.cls} style={{ fontSize: 12, fontWeight: "700" }}>
          {v.label}
        </Text>
        <Text className="text-muted flex-1 text-right" numberOfLines={1} style={{ fontSize: 12 }}>
          {block.language}
        </Text>
      </View>
      <Text className="text-foreground px-3.5 pb-2" style={{ fontSize: 14, fontWeight: "600" }}>
        {block.caption}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="bg-surface-secondary">
        <Text selectable className="text-foreground" style={{ fontFamily: MONO, fontSize: 13, lineHeight: 20, padding: 14 }}>
          {block.code}
        </Text>
      </ScrollView>
    </View>
  );
}

export function RuleCallout({ ruleId, compact }: { ruleId: string; compact?: boolean }) {
  const r = rule(ruleId);
  return (
    <View className="flex-row bg-accent/10 rounded-2xl overflow-hidden" style={{ borderCurve: "continuous" }}>
      <View className="bg-accent" style={{ width: 4 }} />
      <View className="flex-1 p-3.5" style={{ gap: 6 }}>
        <Text className="text-accent" style={{ fontSize: 11, fontWeight: "800", letterSpacing: 0.8 }}>
          RULE
        </Text>
        <Text selectable className="text-foreground" style={{ fontSize: 17, fontWeight: "700", lineHeight: 23 }}>
          {r.statement}
        </Text>
        {!compact && (
          <Text selectable className="text-muted" style={{ fontSize: 15, lineHeight: 21 }}>
            {r.rationale}
          </Text>
        )}
      </View>
    </View>
  );
}

export const fmtSource = (s: SourceRef) =>
  `${s.file} · ${s.fromLine === s.toLine ? `line ${s.fromLine}` : `lines ${s.fromLine}–${s.toLine}`}`;

function Sources({ refs }: { refs: SourceRef[] }) {
  return (
    <Text className="text-muted" style={{ fontSize: 12, fontFamily: MONO }}>
      ↳ {refs.map(fmtSource).join(", ")}
    </Text>
  );
}

export type SourceMode = "hidden" | "inline" | "tap";

export function LessonBlocks({
  lesson,
  sourceMode = "hidden",
  textSize = 17,
}: {
  lesson: Lesson;
  sourceMode?: SourceMode;
  textSize?: number;
}) {
  const listings = listingNumbers(lesson);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <View style={{ gap: 20 }}>
      {lesson.blocks.map((b, i) => {
        const refs = b.kind === "rule" ? rule(b.ruleId).sources : b.sources;
        const body =
          b.kind === "prose" ? (
            <Prose markdown={b.markdown} size={textSize} />
          ) : b.kind === "code" ? (
            <CodeView block={b} listing={listings.get(i)} />
          ) : (
            <RuleCallout ruleId={b.ruleId} />
          );
        if (sourceMode === "hidden") return <View key={i}>{body}</View>;
        if (sourceMode === "inline")
          return (
            <View key={i} style={{ gap: 6 }}>
              {body}
              <Sources refs={refs} />
            </View>
          );
        return (
          <Pressable key={i} onLongPress={() => setOpen(open === i ? null : i)} style={{ gap: 6 }}>
            {body}
            {open === i && <Sources refs={refs} />}
          </Pressable>
        );
      })}
    </View>
  );
}
