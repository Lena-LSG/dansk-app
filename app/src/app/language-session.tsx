// A language session: due words shuffled, new words (in the deck's order) spread among them, each new word checked
// once more after its first right answer, misses back a few cards later. Each word is shown in a different sentence
// from the one it was last reviewed in. ?more=1 adds ten new words beyond the day's target.
import { afterAnswer, clozeContext, interleave, isStarted, isWordKey, pickCloze, remaining, streak, type DeckWord, type Item, type Verdict } from "@dansk/core";
import { router, useLocalSearchParams } from "expo-router";
import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { Sentence, Translation, Typed, WordCard } from "@/components/Cloze";
import { Ask, Chip, SessionBar } from "@/components/Question";
import { Button, Screen } from "@/components/ui";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { clozeParts, DECK, LANG, WORDS } from "@/lib/deck";
import { languageToday } from "@/lib/today";
import { useKeys } from "@/lib/useKeys";
import { useApp, useNow } from "@/state/AppState";
import { useTheme } from "@/theme";

const MORE = 10;
const inLang = (k: string) => isWordKey(k, LANG.code);

export default function LanguageSession() {
  const c = useTheme();
  const { more } = useLocalSearchParams<{ more?: string }>();
  const { cards, events, meta, record } = useApp();
  const s = meta.settings;
  const now = useNow();

  // The plan is made once, when the session opens.
  const [queue, setQueue] = useState<Item[]>(() => {
    const { due, news } = languageToday(cards, events, s, Date.now(), more ? MORE : 0);
    return interleave(due, more ? news.slice(-MORE) : news, Math.random, false);
  });
  const [total] = useState(() => remaining(queue));
  const [step, setStep] = useState(0);
  const [answered, setAnswered] = useState({ n: 0, right: 0 });
  const [last, setLast] = useState<{ step: number; missed: boolean } | null>(null);

  const item = queue[0];
  const word = item ? WORDS.get(item.k) : undefined;

  const answer = (ok: boolean, given: string, ex: string, ms: number, context: string) => {
    if (!item) return;
    setLast({ step, missed: !ok });
    setAnswered((a) => ({ n: a.n + 1, right: a.right + (ok ? 1 : 0) }));
    record([{ t: "review", k: item.k, ex, ok, grade: ok ? 3 : 1, answer: given, context, ms }]);
  };
  const next = () => {
    if (!last || last.step !== step) return;
    setQueue((qq) => afterAnswer(qq, last.missed, Math.random));
    setStep((n) => n + 1);
  };
  useKeys((key) => {
    if (key === "Enter" || key === " ") next();
    if (key === "Escape") router.back();
  });

  if (!item || !word) {
    const days = streak(events, now, inLang);
    const pct = answered.n ? Math.round((answered.right / answered.n) * 100) : 0;
    return (
      <Screen scroll={false}>
        <View style={{ flex: 1, justifyContent: "center", gap: 12 }}>
          <Text accessibilityRole="header" style={[F.uiBlack, { fontSize: 36, letterSpacing: -0.8, color: c.ink }]}>{answered.n ? t.quiz.doneTitle : t.sprog.nothing}</Text>
          {answered.n > 0 && <Text style={[F.uiMedium, { fontSize: 17, color: c.muted }]}>{t.quiz.doneBody(answered.n, pct)}</Text>}
          {days > 0 && <Text style={[F.uiBold, { fontSize: 17, color: c.redText }]}>{t.quiz.streakNow(days)}</Text>}
        </View>
        <View style={{ gap: 10 }}>
          <Button label={t.sprog.more(MORE)} kind="secondary" onPress={() => router.replace("/language-session?more=1")} />
          <Button label={t.sprog.back} onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  const left = remaining(queue);
  const done = Math.max(0, total - left);
  // A word never answered before is multiple choice: typing a word you've never seen is guessing. Once it has been
  // shown (answered right or wrong), typed mode types it, retries included.
  const typed = s.langMode === "typed" && isStarted(cards.get(item.k));
  const kind = item.check ? t.quiz.again : item.fresh ? t.quiz.fresh : t.quiz.review;
  const final = (ok: boolean) => queue.length === 1 && ok && !(item.fresh && !item.check);

  return (
    <Screen>
      <SessionBar progress={total ? done / total : 0} count={`${Math.min(done + 1, Math.max(total, done + 1))}/${Math.max(total, done + 1)}`} onClose={() => router.back()} closeLabel={t.quiz.pause} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Chip label={t.sprog.chip} solid />
        <Chip label={kind} />
      </View>
      <Showing key={step} word={word} lastContext={cards.get(item.k)?.lastContext} typed={typed} answered={last?.step === step}
        onAnswer={answer} after={(ok) => <Button label={final(ok) ? t.quiz.finish : t.quiz.next} onPress={next} style={{ marginTop: 6 }} />} />
    </Screen>
  );
}

/**
 * One showing of a word: picks its sentence when it comes up (never the one it was last reviewed in) and keeps it
 * while you answer. Key it per showing.
 */
function Showing({ word, lastContext, typed, answered, onAnswer, after }: {
  word: DeckWord;
  lastContext: string | undefined;
  typed: boolean;
  answered: boolean;
  onAnswer: (ok: boolean, given: string, ex: string, ms: number, context: string) => void;
  after: (ok: boolean) => ReactNode;
}) {
  const [cloze] = useState(() => pickCloze(DECK, word, lastContext, Math.random));
  // Fixed for this showing: answering starts the card, which mustn't switch the view to typing mid-answer.
  const [asTyped] = useState(typed);
  const [ok, setOk] = useState(false);
  const parts = clozeParts(cloze);
  const context = clozeContext(DECK, cloze);
  const done = (right: boolean, given: string, ex: string, ms: number) => { setOk(right); onAnswer(right, given, ex, ms, context); };
  const card = <WordCard lemma={word.l} gloss={word.g} sentence={parts.sentence} />;
  if (asTyped) {
    return (
      <View style={{ gap: 14 }}>
        <Sentence before={parts.before} after={parts.after} answer={parts.answer} shown={answered} />
        <Translation text={parts.sentence.en} />
        <Typed answer={parts.answer} onAnswer={(v: Verdict, ms) => done(v.ok, v.got, "cloze-typed", ms)} />
        {answered && <>{card}{after(ok)}</>}
      </View>
    );
  }
  return (
    <Ask side={{ q: `${parts.before}${GAP(parts.answer)}${parts.after}`, options: parts.options, answer: 0, why: "" }}
      sub={<Translation text={parts.sentence.en} />} reveal onAnswer={(opt, ms) => done(opt === 0, parts.options[opt]!, "cloze-mc", ms)}>
      {(picked) => <>{card}{after(picked === 0)}</>}
    </Ask>
  );
}

const GAP = (answer: string) => "＿".repeat(Math.max(3, Math.min(8, answer.length)));
