// Everything you study, per track: the citizenship questions by category (the answer and its explanation on a tap),
// or the language deck's words in groups (the meaning and its sentences on a tap).
import { stage } from "@dansk/core";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Icon } from "@/components/Icon";
import { TAB_SPACE } from "@/components/TabBar";
import { Bar, Screen, Segmented, Title } from "@/components/ui";
import { WordList } from "@/components/WordList";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { WORD_ORDER } from "@/lib/deck";
import { CATEGORY_ORDER, categoryName, QUESTIONS } from "@/lib/questions";
import { useApp } from "@/state/AppState";
import { R, useTheme, type Palette } from "@/theme";

const dot = (c: Palette, st: number) => [c.track, c.redTint, c.redText, c.ink][st]!;

export default function Questions() {
  const c = useTheme();
  const { cards, meta } = useApp();
  const s = meta.settings;
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const [track, setTrack] = useState<"test" | "lang">("test");
  const keys = track === "test" ? QUESTIONS.map((q) => q.k) : WORD_ORDER;
  const known = keys.filter((k) => stage(cards.get(k)) === 3).length;
  const started = keys.filter((k) => stage(cards.get(k)) >= 1).length;

  return (
    <Screen bottom={TAB_SPACE}>
      <Title>{t.questions.title}</Title>
      <Text style={[F.uiMedium, { fontSize: 15, color: c.muted, marginTop: -6 }]}>{t.home.testKnown(known, started, keys.length)}</Text>
      <Segmented value={track} onChange={setTrack} options={[{ value: "test", label: t.home.test }, { value: "lang", label: t.home.language }]} />
      {track === "lang" && <WordList cards={cards} />}
      {track === "test" && CATEGORY_ORDER.map((cat) => {
        const qs = QUESTIONS.filter((q) => q.cat === cat);
        const k = qs.filter((q) => stage(cards.get(q.k)) === 3).length;
        const st1 = qs.filter((q) => stage(cards.get(q.k)) >= 1).length;
        const isOpen = open === cat;
        return (
          <View key={cat} style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: R.row, overflow: "hidden" }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? null : cat)}
              style={{ padding: 16, gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={[F.uiBlack, { flex: 1, fontSize: 16, color: c.ink }]}>{categoryName(cat, s.uiLang)}</Text>
                <Text style={[F.uiBold, { fontSize: 13, color: c.muted }]}>{k}/{qs.length}</Text>
                <View style={{ transform: [{ rotate: isOpen ? "90deg" : "0deg" }] }}><Icon name="chevron" size={18} color={c.muted} /></View>
              </View>
              <Bar value={st1 / qs.length} part={k / qs.length} />
            </Pressable>
            {isOpen && qs.map((q) => {
              const sd = q[s.qLang];
              const st = stage(cards.get(q.k));
              const isShown = shown === q.k;
              return (
                <Pressable key={q.k} accessibilityRole="button" accessibilityState={{ expanded: isShown }} accessibilityHint={t.questions.stage[st]}
                  onPress={() => setShown(isShown ? null : q.k)}
                  style={{ borderTopWidth: 1, borderTopColor: c.line, paddingVertical: 12, paddingHorizontal: 16, gap: 8 }}>
                  <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: dot(c, st), borderWidth: st === 0 ? 1 : 0, borderColor: c.border }} />
                    <Text style={[F.serif, { flex: 1, fontSize: 15, lineHeight: 21, color: c.ink }]}>{sd.q}</Text>
                  </View>
                  {isShown && (
                    <View style={{ marginLeft: 22, gap: 6 }}>
                      <Text style={[F.uiBlack, { fontSize: 15, color: c.rightInk }]}>{t.questions.answer}: {sd.options[sd.answer]}</Text>
                      <Text style={[F.serifBody, { fontSize: 14, lineHeight: 21, color: c.soft }]}>{sd.why}</Text>
                      <Text style={[F.uiBold, { fontSize: 12, color: c.muted }]}>{t.questions.stage[st]}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </Screen>
  );
}
