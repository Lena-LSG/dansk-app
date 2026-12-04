// The language mode's pieces: typing the missing word (with æ ø å buttons for keyboards without them), and what
// shows after an answer: the whole sentence with the word marked, the word's lemma and meaning, and the sentence's
// Tatoeba credit, linked.
import { judge, type DeckSentence, type Verdict } from "@dansk/core";
import { useRef, useState, type ComponentRef } from "react";
import { Linking, Pressable, Text, TextInput, View } from "react-native";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { FORMS, LANG, tatoebaUrl } from "@/lib/deck";
import { R, useTheme } from "@/theme";
import { Button } from "./ui";

/** The sentence with a gap, or with the answer marked once answered. */
export function Sentence({ before, after, answer, shown }: { before: string; after: string; answer: string; shown: boolean }) {
  const c = useTheme();
  return (
    <Text accessibilityRole="header" style={[F.serif, { fontSize: 25, lineHeight: 33, letterSpacing: -0.3, color: c.ink, marginTop: 4 }]}>
      {before}
      {shown
        ? <Text style={{ color: c.redText, textDecorationLine: "underline" }}>{answer}</Text>
        : <Text accessibilityLabel={t.sprog.gap} style={{ color: c.muted }}>{"＿".repeat(Math.max(3, Math.min(8, answer.length)))}</Text>}
      {after}
    </Text>
  );
}

export function Translation({ text }: { text: string }) {
  const c = useTheme();
  return <Text style={[F.uiMedium, { fontSize: 15, lineHeight: 21, color: c.muted }]}>{text}</Text>;
}

/** The typed answer: a field, the special letters as buttons, and Tjek. Owns its input; key it per showing. */
export function Typed({ answer, onAnswer }: { answer: string; onAnswer: (v: Verdict, ms: number) => void }) {
  const c = useTheme();
  const [value, setValue] = useState("");
  const [shownAt] = useState(() => Date.now());
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const check = () => {
    if (verdict || !value.trim()) return;
    const v = judge(value, [answer], LANG, FORMS);
    setVerdict(v);
    onAnswer(v, Date.now() - shownAt);
  };
  const tone = !verdict ? c.border : verdict.ok ? c.right : c.red;
  return (
    <View style={{ gap: 10 }}>
      <TextInput ref={input} value={value} onChangeText={setValue} onSubmitEditing={check} editable={!verdict} autoFocus
        autoCapitalize="none" autoCorrect={false} spellCheck={false} returnKeyType="done" blurOnSubmit={false}
        accessibilityLabel={t.sprog.typeHere} placeholder={t.sprog.typeHere} placeholderTextColor={c.muted}
        style={[F.uiBold, { minHeight: 56, borderRadius: R.option, borderWidth: verdict ? 2 : 1, borderColor: tone, paddingHorizontal: 16, fontSize: 19, color: c.ink, backgroundColor: c.surface }]} />
      {!verdict && (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {LANG.keyboard.map((ch) => (
            <Pressable key={ch} accessibilityRole="button" accessibilityLabel={t.sprog.insert(ch)} onPress={() => { setValue((v) => v + ch); input.current?.focus(); }}
              style={({ pressed }) => ({ width: 48, height: 44, borderRadius: R.option, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
              <Text style={[F.uiBold, { fontSize: 18, color: c.ink }]}>{ch}</Text>
            </Pressable>
          ))}
          <View style={{ flex: 1 }} />
          <Button label={t.sprog.check} onPress={check} disabled={!value.trim()} style={{ minHeight: 44, paddingHorizontal: 22 }} />
        </View>
      )}
      {verdict && <VerdictLine v={verdict} />}
    </View>
  );
}

function VerdictLine({ v }: { v: Verdict }) {
  const c = useTheme();
  const head = v.how === "exact" ? t.quiz.right : v.how === "almost" ? t.sprog.almost : v.how === "typo" ? t.sprog.typo : t.quiz.notQuite;
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
      <Text style={[F.uiBlack, { fontSize: 24, color: v.ok ? c.right : c.redText }]}>{head}</Text>
      {v.how !== "exact" && <Text style={[F.ui, { fontSize: 15, color: c.muted }]}>{t.sprog.spelled(v.expected)}</Text>}
    </View>
  );
}

/** After an answer: the word, what it means, and whose sentence it was. */
export function WordCard({ lemma, gloss, sentence }: { lemma: string; gloss: string; sentence: DeckSentence }) {
  const c = useTheme();
  return (
    <View style={{ backgroundColor: c.why, borderRadius: R.card, paddingVertical: 16, paddingHorizontal: 18, gap: 8 }} accessibilityLiveRegion="polite">
      <Text style={[F.uiBlack, { fontSize: 12, letterSpacing: 0.8, color: c.whyMuted }]}>{t.sprog.word}</Text>
      <Text style={[F.serif, { fontSize: 22, color: c.whyInk }]}>{lemma}</Text>
      <Text style={[F.serifBody, { fontSize: 15, lineHeight: 22, color: c.whyInk }]}>{gloss}</Text>
      <Pressable accessibilityRole="link" onPress={() => { Linking.openURL(tatoebaUrl(sentence.id)).catch(() => {}); }}>
        <Text style={[F.ui, { fontSize: 12, color: c.whyMuted, textDecorationLine: "underline" }]}>{t.sprog.credit(sentence.id, sentence.by, sentence.enBy)}</Text>
      </Pressable>
    </View>
  );
}
