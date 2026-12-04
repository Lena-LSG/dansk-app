// A multiple-choice question as in the design: the question in Fraunces, four options with numbers, and after an
// answer the right one in green and a wrong pick in red, each with an icon (colour is never the only signal).
import { shuffle } from "@dansk/core";
import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { F } from "@/fonts";
import { t } from "@/i18n";
import type { Side } from "@/lib/questions";
import { useKeys } from "@/lib/useKeys";
import { R, useTheme } from "@/theme";
import { Icon } from "./Icon";

export function QuestionView({ side, order, picked, reveal, onPick, sub }: {
  side: Side;
  /** Under the question, before the options (a sentence's translation). */
  sub?: ReactNode;
  /** Display order: order[i] is the index into side.options shown at position i. */
  order: readonly number[];
  picked: number | null;
  /** Show right and wrong (false during an exam, where answers are only collected). */
  reveal: boolean;
  onPick: (option: number) => void;
}) {
  const c = useTheme();
  return (
    <View style={{ gap: 14 }}>
      <Text accessibilityRole="header" style={[F.serif, { fontSize: 25, lineHeight: 31, letterSpacing: -0.3, color: c.ink, marginTop: 4 }]}>{side.q}</Text>
      {sub}
      <View accessibilityRole="radiogroup" accessibilityLabel={t.quiz.options} style={{ gap: 8 }}>
        {order.map((opt, i) => {
          const isRight = opt === side.answer, isPicked = opt === picked;
          const state = picked === null ? "idle" : reveal ? (isRight ? "right" : isPicked ? "wrong" : "idle") : isPicked ? "chosen" : "idle";
          const bg = state === "right" ? c.rightBg : state === "wrong" ? c.wrongBg : state === "chosen" ? c.track : c.surface;
          const border = state === "right" ? c.right : state === "wrong" ? c.red : state === "chosen" ? c.ink : c.border;
          const fg = state === "right" ? c.rightInk : state === "wrong" ? c.wrongInk : c.ink;
          const label = state === "right" ? `${side.options[opt]}, ${t.quiz.rightAnswer}` : state === "wrong" ? `${side.options[opt]}, ${t.quiz.yourAnswer}` : side.options[opt];
          return (
            <Pressable key={opt} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected: isPicked, disabled: picked !== null }}
              disabled={picked !== null} onPress={() => onPick(opt)}
              style={({ pressed }) => ({ minHeight: 56, borderRadius: R.option, borderWidth: state === "idle" ? 1 : 2, borderColor: border, backgroundColor: bg, paddingVertical: 12, paddingHorizontal: state === "idle" ? 16 : 15, flexDirection: "row", alignItems: "center", gap: 14, opacity: pressed ? 0.85 : 1 })}>
              <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", borderWidth: state === "idle" || state === "chosen" ? 1 : 0, borderColor: c.border, backgroundColor: state === "right" ? c.right : state === "wrong" ? c.red : "transparent" }}>
                {state === "right" ? <Icon name="check" size={15} width={3} color="#FFFFFF" />
                  : state === "wrong" ? <Icon name="cross" size={14} width={3} color="#FFFFFF" />
                  : <Text style={[F.uiBold, { fontSize: 12, color: c.muted }]}>{i + 1}</Text>}
              </View>
              <Text style={[state === "idle" ? F.uiBold : F.uiBlack, { flex: 1, fontSize: 17, lineHeight: 22, color: fg }]}>{side.options[opt]}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** The verdict line and the dark "Hvorfor?" card. */
export function Why({ side, ok }: { side: Side; ok: boolean }) {
  const c = useTheme();
  return (
    <View style={{ gap: 12 }} accessibilityLiveRegion="polite">
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <Text style={[F.uiBlack, { fontSize: 24, color: ok ? c.right : c.redText }]}>{ok ? t.quiz.right : t.quiz.notQuite}</Text>
        {!ok && <Text style={[F.ui, { fontSize: 15, color: c.muted }]}>{t.quiz.correctIs(side.options[side.answer]!)}</Text>}
      </View>
      <View style={{ backgroundColor: c.why, borderRadius: R.card, paddingVertical: 16, paddingHorizontal: 18, gap: 10 }}>
        <Text style={[F.uiBlack, { fontSize: 12, letterSpacing: 0.8, color: c.whyMuted }]}>{t.quiz.why}</Text>
        <Text style={[F.serifBody, { fontSize: 15, lineHeight: 22, color: c.whyInk }]}>{side.why}</Text>
      </View>
    </View>
  );
}

/** Top bar of a session: close, progress, count. */
export function SessionBar({ progress, count, onClose, closeLabel }: { progress: number; count: string; onClose: () => void; closeLabel: string }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose}
        style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" }}>
        <Icon name="close" size={18} color={c.ink} />
      </Pressable>
      <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c.line, overflow: "hidden" }}>
        <View style={{ width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: c.red }} />
      </View>
      <Text style={[F.uiBold, { fontSize: 14, color: c.muted, minWidth: 44, textAlign: "right" }]}>{count}</Text>
    </View>
  );
}

export function Chip({ label, solid }: { label: string; solid?: boolean }) {
  const c = useTheme();
  return (
    <View style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: solid ? c.tabActive : "transparent", borderWidth: solid ? 0 : 1, borderColor: c.border }}>
      <Text style={[F.uiBold, { fontSize: 12, color: solid ? c.tabActiveInk : c.soft }]}>{label}</Text>
    </View>
  );
}

/**
 * One question being asked: owns its shuffled option order, when it was shown, and the pick. Key it per showing, so a
 * question that comes back gets a new order and a fresh clock.
 */
export function Ask({ side, reveal, onAnswer, children, sub }: {
  side: Side;
  sub?: ReactNode;
  reveal: boolean;
  onAnswer: (option: number, ms: number) => void;
  /** Rendered below the options once answered (verdict, explanation, the next button). */
  children?: (picked: number) => ReactNode;
}) {
  const [order] = useState(() => shuffle(Math.random, side.options.map((_, i) => i)));
  const [shownAt] = useState(() => Date.now());
  const [picked, setPicked] = useState<number | null>(null);
  const pick = (opt: number) => {
    if (picked !== null) return;
    setPicked(opt);
    onAnswer(opt, Date.now() - shownAt);
  };
  useKeys((key) => {
    const n = Number(key);
    if (picked === null && n >= 1 && n <= order.length) pick(order[n - 1]!);
  });
  return (
    <>
      <QuestionView side={side} order={order} picked={picked} reveal={reveal} onPick={pick} sub={sub} />
      {picked !== null && children?.(picked)}
    </>
  );
}
