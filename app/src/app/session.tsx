// A study session. Today's (default): due questions shuffled, new ones spread among them, a missed one back once,
// five to nine cards later. Weak (?mode=weak): the questions you are least likely to get right now, as practice that
// leaves the schedule alone.
import { afterAnswer, chanceRight, interleave, isQuestionKey, remaining, shuffle, streak, type Item } from "@dansk/core";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Ask, Chip, SessionBar, Why } from "@/components/Question";
import { Button, Screen } from "@/components/ui";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { BY_KEY, categoryName, QUESTIONS } from "@/lib/questions";
import { todayCounts } from "@/lib/today";
import { useKeys } from "@/lib/useKeys";
import { useApp, useNow } from "@/state/AppState";
import { useTheme } from "@/theme";

const WEAK = 15;

// Multiple-choice facts: no learning-step repeat after a right answer, a miss back once, later (see Pace in core).
const PACE = "once" as const;

export default function Session() {
  const c = useTheme();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const weak = mode === "weak";
  const { cards, events, meta, record } = useApp();
  const s = meta.settings;
  const now = useNow();

  // The plan is made once, when the session opens; answering changes the cards, not this session's queue.
  const [queue, setQueue] = useState<Item[]>(() => {
    const now = Date.now();
    if (weak) {
      const ranked = [...QUESTIONS].sort((a, b) => chanceRight(cards.get(a.k), now) - chanceRight(cards.get(b.k), now) || a.id - b.id);
      return shuffle(Math.random, ranked.slice(0, WEAK)).map((q) => ({ k: q.k, t: "quiz" as const }));
    }
    const { due, news } = todayCounts(cards, events, s, now);
    return interleave(due, news, Math.random, false);
  });
  const [total] = useState(() => remaining(queue, PACE));
  const [step, setStep] = useState(0);
  const [answered, setAnswered] = useState({ n: 0, right: 0 });
  const [last, setLast] = useState<{ step: number; missed: boolean } | null>(null);

  const item = queue[0];
  const q = item ? BY_KEY.get(item.k) : undefined;
  const side = q?.[s.qLang];

  const answer = (opt: number, ms: number) => {
    if (!item || !side) return;
    const ok = opt === side.answer;
    setLast({ step, missed: !ok });
    setAnswered((a) => ({ n: a.n + 1, right: a.right + (ok ? 1 : 0) }));
    record([{ t: "review", k: item.k, ex: weak ? "mc-weak" : "mc", ok, grade: ok ? 3 : 1, answer: side.options[opt]!, ms, ...(weak ? { practice: true } : {}) }]);
  };
  const next = () => {
    if (!last || last.step !== step) return;
    setQueue((qq) => (weak ? qq.slice(1) : afterAnswer(qq, last.missed, Math.random, PACE)));
    setStep((n) => n + 1);
  };
  useKeys((key) => {
    if (key === "Enter" || key === " ") next();
    if (key === "Escape") router.back();
  });

  if (!item || !q || !side) {
    const days = streak(events, now, isQuestionKey);
    const pct = answered.n ? Math.round((answered.right / answered.n) * 100) : 0;
    return (
      <Screen scroll={false}>
        <View style={{ flex: 1, justifyContent: "center", gap: 12 }}>
          <Text accessibilityRole="header" style={[F.uiBlack, { fontSize: 36, letterSpacing: -0.8, color: c.ink }]}>{answered.n ? t.quiz.doneTitle : t.quiz.nothing}</Text>
          {answered.n > 0 && <Text style={[F.uiMedium, { fontSize: 17, color: c.muted }]}>{t.quiz.doneBody(answered.n, pct)}</Text>}
          {days > 0 && <Text style={[F.uiBold, { fontSize: 17, color: c.redText }]}>{t.quiz.streakNow(days)}</Text>}
        </View>
        <Button label={t.quiz.back} onPress={() => router.back()} />
      </Screen>
    );
  }

  const left = remaining(queue, PACE);
  const done = Math.max(0, total - left);
  const kind = weak ? t.quiz.practice : item.retry ? t.quiz.again : item.fresh ? t.quiz.fresh : t.quiz.review;
  // Whether answering this one ends the session: the last item, and nothing it could bring back.
  const final = (missed: boolean) => queue.length === 1 && (weak || !missed || !!item.retry);
  return (
    <Screen>
      <SessionBar progress={total ? done / total : 0} count={`${Math.min(done + 1, Math.max(total, done + 1))}/${Math.max(total, done + 1)}`} onClose={() => router.back()} closeLabel={t.quiz.pause} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Chip label={categoryName(q.cat, s.uiLang)} solid />
        <Chip label={kind} />
      </View>
      <Ask key={step} side={side} reveal onAnswer={answer}>
        {(picked) => (
          <>
            <Why side={side} ok={picked === side.answer} />
            <Button label={final(picked !== side.answer) ? t.quiz.finish : t.quiz.next} onPress={next} style={{ marginTop: 6 }} />
          </>
        )}
      </Ask>
    </Screen>
  );
}
