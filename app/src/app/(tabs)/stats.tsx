// Statistics: streak, memory, pass chance, 30 days of activity, progress by stage, and mock exam results.
import { isQuestionKey, passChance, perDay, retention, stage, streak } from "@dansk/core";
import { useMemo } from "react";
import { Text, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import { TAB_SPACE } from "@/components/TabBar";
import { Card, Label, Screen, Title } from "@/components/ui";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { QUESTIONS } from "@/lib/questions";
import { useApp, useNow } from "@/state/AppState";
import { useTheme } from "@/theme";

function bestStreak(days: readonly string[]): number {
  let best = 0, run = 0, prev = "";
  for (const d of [...days].sort()) {
    const next = prev && new Date(Date.parse(`${prev}T12:00:00`) + 864e5).toISOString().slice(0, 10) === d;
    run = next ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export default function Stats() {
  const c = useTheme();
  const { cards, events, meta } = useApp();
  const now = useNow();
  const days = useMemo(() => perDay(events, isQuestionKey), [events]);
  const cur = useMemo(() => streak(events, now, isQuestionKey), [events, now]);
  const best = useMemo(() => Math.max(cur, bestStreak(days.map((d) => d.day))), [days, cur]);
  const ret = useMemo(() => retention(events, now - 30 * 864e5, isQuestionKey), [events, now]);
  const chance = useMemo(() => passChance(QUESTIONS, cards, now, { requestRetention: meta.settings.retention }), [cards, now, meta.settings.retention]);
  const stages = useMemo(() => {
    const n = [0, 0, 0, 0];
    for (const q of QUESTIONS) n[stage(cards.get(q.k))]!++;
    return n;
  }, [cards]);

  // The last 30 study days, oldest first, empty days as zero.
  const last30 = useMemo(() => {
    const by = new Map(days.map((d) => [d.day, d]));
    return Array.from({ length: 30 }, (_, i) => {
      const d = new Date(now - (29 - i) * 864e5 - 4 * 3600e3);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      return by.get(key) ?? { day: key, answers: 0, correct: 0, ms: 0 };
    });
  }, [days, now]);
  const max = Math.max(1, ...last30.map((d) => d.answers));
  const total30 = last30.reduce((s, d) => s + d.answers, 0);

  const tile = (label: string, value: string) => (
    <Card style={{ flex: 1, minWidth: 140, padding: 16, gap: 2 }}>
      <Label>{label.toUpperCase()}</Label>
      <Text style={[F.uiBlack, { fontSize: 28, color: c.ink }]}>{value}</Text>
    </Card>
  );

  return (
    <Screen bottom={TAB_SPACE}>
      <Title>{t.stats.title}</Title>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {tile(t.stats.streak, `${cur}`)}
        {tile(t.stats.best, `${best}`)}
        {tile(t.stats.retention, ret === null ? t.stats.none : `${Math.round(ret * 100)} %`)}
        {tile(t.stats.passChance, `${Math.round(chance * 100)} %`)}
      </View>

      <Card style={{ padding: 16, gap: 10 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Label>{t.stats.activity}</Label>
          <Text style={[F.uiBold, { fontSize: 12, color: c.muted }]}>{t.stats.answers(total30)}</Text>
        </View>
        <Svg width="100%" height={90} viewBox="0 0 300 90" preserveAspectRatio="none" accessibilityLabel={t.stats.answers(total30)}>
          {last30.map((d, i) => {
            const h = d.answers ? Math.max(3, (d.answers / max) * 86) : 2;
            return <Rect key={d.day} x={i * 10 + 1} y={90 - h} width={8} height={h} rx={2} fill={d.answers ? c.red : c.track} />;
          })}
        </Svg>
      </Card>

      <Card style={{ padding: 16, gap: 10 }}>
        <Label>{t.stats.progress}</Label>
        <View style={{ flexDirection: "row", height: 12, borderRadius: 6, overflow: "hidden", backgroundColor: c.track }}>
          {[3, 2, 1].map((st) => <View key={st} style={{ flex: stages[st]!, backgroundColor: [c.track, c.redTint, c.redText, c.ink][st] }} />)}
          <View style={{ flex: stages[0]! }} />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
          {[3, 2, 1, 0].map((st) => (
            <View key={st} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: [c.track, c.redTint, c.redText, c.ink][st], borderWidth: st === 0 ? 1 : 0, borderColor: c.border }} />
              <Text style={[F.uiBold, { fontSize: 13, color: c.soft }]}>{t.questions.stage[st]} {stages[st]}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card style={{ padding: 16, gap: 10 }}>
        <Label>{t.stats.exams}</Label>
        {meta.exams.length === 0 && <Text style={[F.uiMedium, { fontSize: 15, color: c.muted }]}>{t.stats.noExams}</Text>}
        {[...meta.exams].reverse().slice(0, 8).map((e) => (
          <View key={e.at} style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={[F.uiMedium, { fontSize: 15, color: c.soft }]}>{new Date(e.at).toLocaleDateString(meta.settings.uiLang === "da" ? "da-DK" : "en-GB")}</Text>
            <Text style={[F.uiBold, { fontSize: 15, color: e.passed ? c.right : c.redText }]}>{t.stats.examLine(e.right, e.total, e.passed)}</Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
