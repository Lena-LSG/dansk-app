// Home: the Dannebrog band with today's work, streak and pass chance, and the tracks.
import { passChance, stage, streak } from "@dansk/core";
import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Flag } from "@/components/Flag";
import { Icon } from "@/components/Icon";
import { TAB_SPACE } from "@/components/TabBar";
import { Bar, Card, Label } from "@/components/ui";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { DECK, WORD_ORDER } from "@/lib/deck";
import { QUESTIONS } from "@/lib/questions";
import { languageToday, todayCounts } from "@/lib/today";
import { useApp, useNow } from "@/state/AppState";
import { GUTTER, R, useTheme } from "@/theme";

function greeting(now: number): string {
  const h = new Date(now).getHours();
  return h < 5 ? t.greeting.night : h < 10 ? t.greeting.morning : h < 18 ? t.greeting.day : t.greeting.evening;
}

export default function Home() {
  const c = useTheme();
  const inset = useSafeAreaInsets();
  const { cards, events, meta } = useApp();
  const now = useNow();
  const s = meta.settings;
  const today = useMemo(() => todayCounts(cards, events, s, now), [cards, events, s, now]);
  // The streak counts any study, test or language: the habit is the point. Each mode also has its own.
  const days = useMemo(() => streak(events, now), [events, now]);
  const lang = useMemo(() => languageToday(cards, events, s, now), [cards, events, s, now]);
  const words = useMemo(() => WORD_ORDER.filter((k) => stage(cards.get(k)) === 3).length, [cards]);
  const wordsStarted = useMemo(() => WORD_ORDER.filter((k) => stage(cards.get(k)) >= 1).length, [cards]);
  const chance = useMemo(() => passChance(QUESTIONS, cards, now, { requestRetention: s.retention }), [cards, now, s.retention]);
  const known = useMemo(() => QUESTIONS.filter((q) => stage(cards.get(q.k)) === 3).length, [cards]);
  const started = useMemo(() => QUESTIONS.filter((q) => stage(cards.get(q.k)) >= 1).length, [cards]);
  // The band adds both tracks; its button starts the test while it has work, then the language.
  const waiting = today.total + lang.total;
  const minutes = today.minutes + Math.round((lang.due.length + lang.news.length * 2) * 15 / 60);
  const done = waiting === 0;
  const go = () => router.push(done ? "/session?mode=weak" : today.total ? "/session" : "/language-session");
  const name = s.name.trim();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: inset.bottom + TAB_SPACE + 24 }}>
      {/* The band: red, a rotated deeper square as the swoosh, and a faint Æ. */}
      <View aria-hidden style={{ position: "absolute", left: 0, right: 0, top: 0, height: inset.top + 395, backgroundColor: c.band, overflow: "hidden" }}>
        <View style={{ position: "absolute", left: 140, top: 140 + inset.top, width: 540, height: 540, borderRadius: 120, backgroundColor: c.bandDeep, transform: [{ rotate: "28deg" }] }} />
        <Text style={[F.serif, { position: "absolute", right: -14, top: inset.top + 10, fontSize: 290, lineHeight: 300, color: "rgba(255,255,255,0.10)" }]}>Æ</Text>
      </View>

      <View style={{ paddingTop: inset.top + 14, paddingHorizontal: GUTTER, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Flag red={c.band} />
            <Text style={[F.uiBlack, { fontSize: 15, letterSpacing: 2.5, color: "#FFFFFF" }]}>DANSK</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t.home.account} onPress={() => router.push("/settings")}
            style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: "rgba(255,255,255,0.35)", backgroundColor: "rgba(0,0,0,0.12)", alignItems: "center", justifyContent: "center" }}>
            <Text style={[F.uiBlack, { fontSize: 16, color: "#FFFFFF" }]}>{name ? name[0]!.toUpperCase() : "·"}</Text>
          </Pressable>
        </View>

        <View style={{ marginTop: 44, gap: 6 }}>
          <Text style={[F.uiMedium, { fontSize: 15, color: c.onRedMuted }]}>{name ? `${greeting(now)}, ${name}` : greeting(now)}</Text>
          <Text accessibilityRole="header" style={[F.uiBlack, { fontSize: 38, lineHeight: 42, letterSpacing: -0.8, color: "#FFFFFF" }]}>
            {done ? t.home.allDone : t.home.waiting(waiting)}
          </Text>
          <Text style={[F.ui, { fontSize: 14, color: c.onRedMuted }]}>{done ? t.home.allDoneSub : t.home.split(today.total, lang.total, minutes)}</Text>
        </View>

        <Pressable accessibilityRole="button" onPress={go}
          style={({ pressed }) => ({ alignSelf: "flex-start", height: 52, paddingHorizontal: 24, borderRadius: 26, backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", gap: 10, opacity: pressed ? 0.9 : 1 })}>
          <Text style={[F.uiBlack, { fontSize: 16, color: c.red }]}>{done ? t.home.practise : t.home.start}</Text>
          <Icon name="arrow" size={16} width={2.5} color={c.red} />
        </Pressable>

        <Card style={{ marginTop: 18, flexDirection: "row" }}>
          <View style={{ flex: 1, paddingVertical: 16, paddingHorizontal: 18, gap: 2 }}>
            <Label>{t.home.streak}</Label>
            <Text style={[F.uiBlack, { fontSize: 30, lineHeight: 36, color: c.ink }]}>
              {days} <Text style={[F.uiMedium, { fontSize: 14, color: c.muted }]}>{t.home.days(days)}</Text>
            </Text>
          </View>
          <View style={{ width: 1, backgroundColor: c.line, marginVertical: 14 }} />
          <Pressable accessibilityRole="button" accessibilityHint={t.home.passWhy} onPress={() => router.navigate("/stats")}
            style={({ pressed }) => ({ flex: 1, paddingVertical: 16, paddingHorizontal: 18, gap: 2, opacity: pressed ? 0.7 : 1 })}>
            <Label>{t.home.passChance}</Label>
            <Text style={[F.uiBlack, { fontSize: 30, lineHeight: 36, color: c.ink }]}>
              {Math.round(chance * 100)} <Text style={[F.uiMedium, { fontSize: 14, color: c.muted }]}>%</Text>
            </Text>
            <Text style={[F.uiBold, { fontSize: 12, color: c.redText }]}>{t.home.passWhy} →</Text>
          </Pressable>
        </Card>

        {meta.legacy.cards > 0 && started <= meta.legacy.cards && (
          <Text style={[F.uiMedium, { fontSize: 13, color: c.muted }]}>{t.home.carried(meta.legacy.cards)}</Text>
        )}

        <Label style={{ fontSize: 13, marginTop: 4 }}>{t.home.tracks}</Label>
        <Pressable accessibilityRole="button" onPress={() => router.push(today.total ? "/session" : "/session?mode=weak")}
          style={({ pressed }) => ({ backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: R.row, padding: 14, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 14, opacity: pressed ? 0.85 : 1 })}>
          <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: c.redTint, alignItems: "center", justifyContent: "center" }}>
            <Icon name="building" size={22} color={c.redText} />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
              <Text style={[F.uiBlack, { fontSize: 16, color: c.ink }]}>{t.home.test}</Text>
              {today.total > 0 && <Text style={[F.uiBold, { fontSize: 13, color: c.redText }]}>{t.home.testWaiting(today.total)}</Text>}
            </View>
            <Bar value={started / QUESTIONS.length} part={known / QUESTIONS.length} />
            <Text style={[F.ui, { fontSize: 12, color: c.muted }]}>{t.home.testKnown(known, started, QUESTIONS.length)}</Text>
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push("/language")}
          style={({ pressed }) => ({ backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: R.row, padding: 14, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 14, opacity: pressed ? 0.85 : 1 })}>
          <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: c.redTint, alignItems: "center", justifyContent: "center" }}>
            <Text style={[F.serif, { fontSize: 22, color: c.redText }]}>Ø</Text>
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
              <Text style={[F.uiBlack, { fontSize: 16, color: c.ink }]}>{t.home.language}</Text>
              {lang.total > 0 && <Text style={[F.uiBold, { fontSize: 13, color: c.redText }]}>{t.home.testWaiting(lang.total)}</Text>}
            </View>
            <Bar value={wordsStarted / DECK.words.length} part={words / DECK.words.length} />
            <Text style={[F.ui, { fontSize: 12, color: c.muted }]}>{t.home.languageSub(words, DECK.words.length)}</Text>
          </View>
        </Pressable>
      </View>
    </ScrollView>
  );
}
