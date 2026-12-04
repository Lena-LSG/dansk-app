// The mock exam: like the real test, 45 questions (5 about values) in 45 minutes, no feedback until the end. Answers
// are recorded as practice, so they count in statistics without moving the schedule.
import { EXAM, examResult, pickExam } from "@dansk/core";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Icon } from "@/components/Icon";
import { Ask, Chip, SessionBar } from "@/components/Question";
import { Button, Card, Label, Screen } from "@/components/ui";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { categoryName, QUESTIONS, type Question } from "@/lib/questions";
import { useKeys } from "@/lib/useKeys";
import { useApp } from "@/state/AppState";
import { R, useTheme } from "@/theme";

interface Answer { q: Question; picked: number | null }

export default function Exam() {
  const c = useTheme();
  const { meta, record, setMeta } = useApp();
  const s = meta.settings;
  const [phase, setPhase] = useState<"intro" | "running" | "done">("intro");
  const [qs, setQs] = useState<Question[]>([]);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [timedOut, setTimedOut] = useState(false);

  const start = useCallback(() => {
    const picked = pickExam(QUESTIONS);
    setQs(picked); setI(0); setAnswers([]); setPicked(null); setTimedOut(false);
    setEndsAt(Date.now() + EXAM.minutes * 60_000); setNow(Date.now());
    setPhase("running");
  }, []);

  const finish = useCallback((all: Answer[], outOfTime: boolean) => {
    // Unanswered questions (time ran out) count as wrong but aren't recorded as answers.
    const complete = qs.map((q, j) => all[j] ?? { q, picked: null });
    const r = examResult(complete.map((a) => ({ values: a.q.values, ok: a.picked === a.q[s.qLang].answer })));
    setMeta("exams", [...meta.exams, { at: Date.now(), right: r.right, total: r.total, valuesRight: r.valuesRight, valuesTotal: r.valuesTotal, passed: r.passed }]);
    setAnswers(complete);
    setTimedOut(outOfTime);
    setPhase("done");
  }, [qs, s.qLang, meta.exams, setMeta]);

  const current = qs[i];
  useEffect(() => {
    if (phase !== "running") return;
    const id = setInterval(() => {
      const n = Date.now();
      setNow(n);
      // A choice made but not yet confirmed with Næste still counts.
      if (n >= endsAt) finish(picked !== null && current ? [...answers, { q: current, picked }] : answers, true);
    }, 1000);
    return () => clearInterval(id);
  }, [phase, endsAt, answers, picked, current, finish]);

  const q = qs[i];
  const side = q?.[s.qLang];

  const choose = (opt: number, ms: number) => {
    if (!q || !side) return;
    setPicked(opt);
    const ok = opt === side.answer;
    record([{ t: "review", k: q.k, ex: "exam", ok, grade: ok ? 3 : 1, answer: side.options[opt]!, ms, practice: true }]);
  };

  const next = useCallback(() => {
    if (!q || picked === null) return;
    const all = [...answers, { q, picked }];
    setAnswers(all);
    setPicked(null);
    if (i + 1 >= qs.length) finish(all, false);
    else setI(i + 1);
  }, [q, picked, answers, i, qs.length, finish]);

  useKeys((key) => {
    if (phase === "intro" && key === "Enter") start();
    if (phase === "running" && picked !== null && (key === "Enter" || key === " ")) next();
  });

  if (phase === "intro") {
    return (
      <Screen scroll={false}>
        <SessionBar progress={0} count="" onClose={() => router.back()} closeLabel={t.exam.quit} />
        <View style={{ flex: 1, justifyContent: "center", gap: 16 }}>
          <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: c.redTint, alignItems: "center", justifyContent: "center" }}>
            <Icon name="clock" size={30} color={c.redText} />
          </View>
          <Text accessibilityRole="header" style={[F.uiBlack, { fontSize: 34, letterSpacing: -0.6, color: c.ink }]}>{t.exam.title}</Text>
          <Text style={[F.serifBody, { fontSize: 17, lineHeight: 25, color: c.ink }]}>{t.exam.intro}</Text>
          <Text style={[F.ui, { fontSize: 14, color: c.muted }]}>{t.exam.note}</Text>
        </View>
        <Button label={t.exam.start} onPress={start} />
      </Screen>
    );
  }

  if (phase === "done") {
    const r = examResult(answers.map((a) => ({ values: a.q.values, ok: a.picked === a.q[s.qLang].answer })));
    const wrong = answers.filter((a) => a.picked !== a.q[s.qLang].answer);
    return (
      <Screen>
        <View style={{ backgroundColor: r.passed ? c.band : c.why, borderRadius: R.card, padding: 22, gap: 6, marginTop: 8 }}>
          <Text accessibilityRole="header" style={[F.uiBlack, { fontSize: 34, letterSpacing: -0.6, color: "#FFFFFF" }]}>{r.passed ? t.exam.passed : t.exam.failed}</Text>
          <Text style={[F.uiBold, { fontSize: 17, color: "rgba(255,255,255,0.9)" }]}>{t.exam.score(r.right, r.total)}</Text>
          <Text style={[F.uiMedium, { fontSize: 15, color: "rgba(255,255,255,0.8)" }]}>{t.exam.values(r.valuesRight, r.valuesTotal)}</Text>
          {timedOut && <Text style={[F.uiMedium, { fontSize: 15, color: "rgba(255,255,255,0.8)" }]}>{t.exam.timeUp}</Text>}
        </View>
        <Label style={{ marginTop: 8 }}>{t.exam.mistakes}</Label>
        {wrong.length === 0 && <Text style={[F.uiMedium, { fontSize: 15, color: c.muted }]}>{t.exam.noMistakes}</Text>}
        {wrong.map((a) => {
          const sd = a.q[s.qLang];
          return (
            <Card key={a.q.k} style={{ padding: 16, gap: 8 }}>
              <Text style={[F.uiBold, { fontSize: 12, color: c.muted }]}>{categoryName(a.q.cat, s.uiLang).toUpperCase()}</Text>
              <Text style={[F.serif, { fontSize: 17, lineHeight: 23, color: c.ink }]}>{sd.q}</Text>
              {a.picked !== null && <Text style={[F.uiBold, { fontSize: 15, color: c.wrongInk }]}>✗ {sd.options[a.picked]}</Text>}
              <Text style={[F.uiBold, { fontSize: 15, color: c.rightInk }]}>✓ {sd.options[sd.answer]}</Text>
              <Text style={[F.serifBody, { fontSize: 14, lineHeight: 21, color: c.soft }]}>{sd.why}</Text>
            </Card>
          );
        })}
        <View style={{ gap: 10, marginTop: 8 }}>
          <Button label={t.exam.again} onPress={start} kind="secondary" />
          <Button label={t.exam.done} onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  if (!q || !side) return null;
  const secs = Math.max(0, Math.round((endsAt - now) / 1000));
  return (
    <Screen>
      <SessionBar progress={i / qs.length} count={t.exam.of(i + 1, qs.length)} onClose={() => finish(answers, false)} closeLabel={t.exam.quit} />
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <Chip label={categoryName(q.cat, s.uiLang)} solid />
        <View style={{ flex: 1 }} />
        <Icon name="clock" size={16} color={secs < 300 ? c.redText : c.muted} />
        <Text accessibilityLabel={t.exam.left(Math.floor(secs / 60), secs % 60)} style={[F.uiBold, { fontSize: 15, color: secs < 300 ? c.redText : c.muted, fontVariant: ["tabular-nums"] }]}>
          {t.exam.left(Math.floor(secs / 60), secs % 60)}
        </Text>
      </View>
      <Ask key={i} side={side} reveal={false} onAnswer={choose}>
        {() => <Button label={i + 1 < qs.length ? t.quiz.next : t.quiz.finish} onPress={next} style={{ marginTop: 6 }} />}
      </Ask>
    </Screen>
  );
}
