// Every word in the language deck, in teaching order (most common first), in groups of a hundred: how well each sits,
// and on a tap its meaning and every sentence it is practised in, with the English and the Tatoeba credit.
import { stage, type CardState } from "@dansk/core";
import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { clozeParts, DECK, WORD_ORDER, tatoebaUrl } from "@/lib/deck";
import { R, useTheme, type Palette } from "@/theme";
import { Icon } from "./Icon";
import { Bar } from "./ui";

const GROUP = 100;
const dot = (c: Palette, st: number) => [c.track, c.redTint, c.redText, c.ink][st]!;

export function WordList({ cards }: { cards: ReadonlyMap<string, CardState> }) {
  const c = useTheme();
  const [open, setOpen] = useState<number | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const groups = Array.from({ length: Math.ceil(DECK.words.length / GROUP) }, (_, g) => g);
  return <>{groups.map((g) => {
    const from = g * GROUP, to = Math.min(DECK.words.length, from + GROUP);
    const keys = WORD_ORDER.slice(from, to);
    const st = keys.map((k) => stage(cards.get(k)));
    const known = st.filter((x) => x === 3).length, started = st.filter((x) => x >= 1).length;
    const isOpen = open === g;
    return (
      <View key={g} style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: R.row, overflow: "hidden" }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? null : g)} style={{ padding: 16, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={[F.uiBlack, { flex: 1, fontSize: 16, color: c.ink }]}>{t.words.group(from + 1, to)}</Text>
            <Text style={[F.uiBold, { fontSize: 13, color: c.muted }]}>{known}/{keys.length}</Text>
            <View style={{ transform: [{ rotate: isOpen ? "90deg" : "0deg" }] }}><Icon name="chevron" size={18} color={c.muted} /></View>
          </View>
          <Text style={[F.ui, { fontSize: 13, color: c.muted }]} numberOfLines={1}>{DECK.words.slice(from, from + 8).map((w) => w.l).join(", ")} …</Text>
          <Bar value={started / keys.length} part={known / keys.length} />
        </Pressable>
        {isOpen && keys.map((k, i) => {
          const w = DECK.words[from + i]!;
          const isShown = shown === k;
          return (
            <Pressable key={k} accessibilityRole="button" accessibilityState={{ expanded: isShown }} accessibilityHint={t.questions.stage[st[i]!]}
              onPress={() => setShown(isShown ? null : k)}
              style={{ borderTopWidth: 1, borderTopColor: c.line, paddingVertical: 12, paddingHorizontal: 16, gap: 8 }}>
              <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: dot(c, st[i]!), borderWidth: st[i] === 0 ? 1 : 0, borderColor: c.border }} />
                <Text style={[F.serif, { fontSize: 16, lineHeight: 21, color: c.ink }]}>{w.l}</Text>
                <Text style={[F.ui, { flex: 1, fontSize: 14, lineHeight: 21, color: c.muted }]} numberOfLines={isShown ? undefined : 1}>{w.g}</Text>
              </View>
              {isShown && (
                <View style={{ marginLeft: 22, gap: 12 }}>
                  <Text style={[F.uiBold, { fontSize: 12, color: c.muted }]}>{t.words.pos(w.p)} · {t.questions.stage[st[i]!]} · {t.words.rank(from + i + 1)}</Text>
                  {w.c.map((cl) => {
                    const p = clozeParts(cl);
                    return (
                      <View key={p.sentence.id} style={{ gap: 3 }}>
                        <Text style={[F.serifBody, { fontSize: 15, lineHeight: 21, color: c.ink }]}>
                          {p.before}<Text style={{ color: c.redText, textDecorationLine: "underline" }}>{p.answer}</Text>{p.after}
                        </Text>
                        <Text style={[F.ui, { fontSize: 13, lineHeight: 19, color: c.muted }]}>{p.sentence.en}</Text>
                        <Text accessibilityRole="link" onPress={() => { Linking.openURL(tatoebaUrl(p.sentence.id)).catch(() => {}); }}
                          style={[F.ui, { fontSize: 11, color: c.muted, textDecorationLine: "underline" }]}>{t.words.credit(p.sentence.id, p.sentence.by)}</Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    );
  })}</>;
}
