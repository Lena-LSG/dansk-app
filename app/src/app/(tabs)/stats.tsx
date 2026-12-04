// Statistics, for everything or one track: streak, memory, 30 days of activity, progress by stage; for the citizenship
// test also the pass chance (and how it is worked out) and mock exam results.
import { examOutlook, isQuestionKey, isWordKey, passChance, perDay, retention, stage, streak } from "@dansk/core";
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import { TAB_SPACE } from "@/components/TabBar";
import { Card, Label, Screen, Segmented, Title } from "@/components/ui";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { LANG, WORD_ORDER } from "@/lib/deck";
import { QUESTIONS } from "@/lib/questions";
import { useApp, useNow } from "@/state/AppState";
import { useTheme } from "@/theme";

type Track = "all" | "test" | "lang";
const INCLUDE: Record<Track, (k: string) => boolean> = {
  all: (k) => isQuestionKey(k) || isWordKey(k, LANG.code),
  test: isQuestionKey,
  lang: (k) => isWordKey(k, LANG.code),
};
const TEST_KEYS = QUESTIONS.map((q) => q.k);
const KEYS: Record<Track, readonly string[]> = { all: [...TEST_KEYS, ...WORD_ORDER], test: TEST_KEYS, lang: WORD_ORDER };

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
  const [track, setTrack] = useState<Track>("all");
  const inc = INCLUDE[track];
  const days = useMemo(() => perDay(events, inc), [events, inc]);
  const cur = useMemo(() => streak(events, now, inc), [events, now, inc]);
  const best = useMemo(() => Math.max(cur, bestStreak(days.map((d) => d.day))), [days, cur]);
  const ret = useMemo(() => retention(events, now - 30 * 864e5, inc), [events, now, inc]);
  const opts = useMemo(() => ({ requestRetention: meta.settings.retention }), [meta.settings.retention]);
  const chance = useMemo(() => passChance(QUESTIONS, cards, now, opts), [cards, now, opts]);
  const outlook = useMemo(() => examOutlook(QUESTIONS, cards, now, opts), [cards, now, opts]);
  const stages = useMemo(() => {
    const n = [0, 0, 0, 0];
    for (const k of KEYS[track]) n[stage(cards.get(k))]!++;
    return n;
  }, [cards, track]);
  const test = track !== "lang";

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
      <Segmented value={track} onChange={setTrack}
        options={[{ value: "all", label: t.stats.all }, { value: "test", label: t.home.test }, { value: "lang", label: t.home.language }]} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {tile(t.stats.streak, `${cur}`)}
        {tile(t.stats.best, `${best}`)}
        {tile(t.stats.retention, ret === null ? t.stats.none : `${Math.round(ret * 100)} %`)}
        {tile(t.stats.known, `${stages[3]}`)}
      </View>

      {test && (
        <Card style={{ padding: 16, gap: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
            <Label>{t.stats.passChance.toUpperCase()}</Label>
            <Text style={[F.uiBlack, { fontSize: 28, color: c.ink }]}>{Math.round(chance * 100)} %</Text>
          </View>
          <Text style={[F.uiBold, { fontSize: 15, lineHeight: 21, color: c.ink }]}>
            {t.stats.outlook(Math.round(outlook.expected), outlook.of, outlook.need)}
          </Text>
          <Text style={[F.ui, { fontSize: 14, lineHeight: 21, color: c.soft }]}>{t.stats.how(outlook.need, outlook.of, outlook.needValues)}</Text>
          {outlook.unseen > 0 && <Text style={[F.ui, { fontSize: 14, lineHeight: 21, color: c.soft }]}>{t.stats.unseen(outlook.unseen, QUESTIONS.length)}</Text>}
          <Text style={[F.ui, { fontSize: 14, lineHeight: 21, color: c.soft }]}>{t.stats.raise}</Text>
        </Card>
      )}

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

      {test && <Card style={{ padding: 16, gap: 10 }}>
        <Label>{t.stats.exams}</Label>
        {meta.exams.length === 0 && <Text style={[F.uiMedium, { fontSize: 15, color: c.muted }]}>{t.stats.noExams}</Text>}
        {[...meta.exams].reverse().slice(0, 8).map((e) => (
          <View key={e.at} style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={[F.uiMedium, { fontSize: 15, color: c.soft }]}>{new Date(e.at).toLocaleDateString(meta.settings.uiLang === "da" ? "da-DK" : "en-GB")}</Text>
            <Text style={[F.uiBold, { fontSize: 15, color: e.passed ? c.right : c.redText }]}>{t.stats.examLine(e.right, e.total, e.passed)}</Text>
          </View>
        ))}
      </Card>}
    </Screen>
  );
}
