// The language mode's home: today's progress towards the target, the streak, how many words sit, and how to answer
// (pick from four, or type). Danish for now; nothing here is Danish but the deck it reads.
import { isWordKey, stage, streak } from "@dansk/core";
import { router } from "expo-router";
import { useMemo } from "react";
import { Text, View } from "react-native";
import { Bar, Button, Card, Label, Screen, Segmented, Title } from "@/components/ui";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { DECK, LANG, WORD_ORDER } from "@/lib/deck";
import { languageToday } from "@/lib/today";
import { DEFAULT_SETTINGS, useApp, useNow } from "@/state/AppState";
import { useTheme } from "@/theme";

const inLang = (k: string) => isWordKey(k, LANG.code);

export default function Language() {
  const c = useTheme();
  const { cards, events, meta, setMeta } = useApp();
  const s = meta.settings;
  const now = useNow();
  const today = useMemo(() => languageToday(cards, events, s, now), [cards, events, s, now]);
  const days = useMemo(() => streak(events, now, inLang), [events, now]);
  const { known, started } = useMemo(() => {
    let known = 0, started = 0;
    for (const k of WORD_ORDER) {
      const st = stage(cards.get(k));
      if (st >= 1) started++;
      if (st === 3) known++;
    }
    return { known, started };
  }, [cards]);
  const done = today.total === 0;

  return (
    <Screen>
      <Title>{LANG.name}</Title>
      <Card style={{ padding: 18, gap: 10 }}>
        <Label>{t.sprog.today}</Label>
        <Text style={[F.uiBlack, { fontSize: 30, lineHeight: 36, color: c.ink }]}>
          {Math.min(today.answered, today.target)} <Text style={[F.uiMedium, { fontSize: 15, color: c.muted }]}>{t.sprog.ofTarget(today.target)}</Text>
        </Text>
        <Bar value={today.answered / today.target} color={c.red} height={6} />
        <Text style={[F.ui, { fontSize: 14, color: c.muted }]}>{done ? t.sprog.allDone : t.sprog.waiting(today.due.length, today.news.length)}</Text>
      </Card>
      <Card style={{ flexDirection: "row" }}>
        <View style={{ flex: 1, paddingVertical: 16, paddingHorizontal: 18, gap: 2 }}>
          <Label>{t.home.streak}</Label>
          <Text style={[F.uiBlack, { fontSize: 28, color: c.ink }]}>{days} <Text style={[F.uiMedium, { fontSize: 14, color: c.muted }]}>{t.home.days(days)}</Text></Text>
        </View>
        <View style={{ width: 1, backgroundColor: c.line, marginVertical: 14 }} />
        <View style={{ flex: 1, paddingVertical: 16, paddingHorizontal: 18, gap: 2 }}>
          <Label>{t.sprog.words}</Label>
          <Text style={[F.uiBlack, { fontSize: 28, color: c.ink }]}>{known} <Text style={[F.uiMedium, { fontSize: 14, color: c.muted }]}>{t.sprog.known}</Text></Text>
        </View>
      </Card>
      <Card style={{ padding: 16, gap: 8 }}>
        <Bar value={started / DECK.words.length} part={known / DECK.words.length} />
        <Text style={[F.ui, { fontSize: 12, color: c.muted }]}>{t.home.testKnown(known, started, DECK.words.length)}</Text>
      </Card>
      <Card style={{ padding: 16, gap: 10 }}>
        <Label>{t.sprog.how}</Label>
        <Segmented value={s.langMode} onChange={(v) => setMeta("settings", { ...DEFAULT_SETTINGS, ...s, langMode: v })}
          options={[{ value: "mc", label: t.sprog.mc }, { value: "typed", label: t.sprog.typed }]} />
        <Text style={[F.ui, { fontSize: 13, lineHeight: 19, color: c.muted }]}>{t.sprog.howHelp}</Text>
      </Card>
      <View style={{ gap: 10, marginTop: 4 }}>
        <Button label={done ? t.sprog.more(10) : t.home.start} onPress={() => router.push(done ? "/language-session?more=1" : "/language-session")} />
        <Button label={t.sprog.back} kind="secondary" onPress={() => router.back()} />
      </View>
    </Screen>
  );
}
