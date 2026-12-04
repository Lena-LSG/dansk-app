// What the home screen and the session agree on: what's due today, and how many new questions are left.
import { answeredToday, dueKeys, isQuestionKey, isWordKey, newKeys, newToday, type CardState, type StudyEvent } from "@dansk/core";
import { LANG, WORD_ORDER } from "@/lib/deck";
import { NEW_ORDER } from "@/lib/questions";
import type { Settings } from "@/state/AppState";

export function todayCounts(cards: ReadonlyMap<string, CardState>, events: readonly StudyEvent[], settings: Settings, now: number) {
  const due = dueKeys(cards, now, isQuestionKey);
  const doneNew = newToday(events, now, isQuestionKey);
  const news = newKeys(cards, NEW_ORDER, Math.max(0, settings.newPerDay - doneNew));
  // ~12 s per review, ~25 s per new question (read, answer, read why, and its second check)
  const minutes = Math.max(1, Math.round((due.length * 12 + news.length * 25) / 60));
  return { due, news, total: due.length + news.length, minutes };
}

/**
 * The language mode's day: every due word (no cap), and new words to fill the daily target, which counts answers.
 * A new word takes about two answers (its first and its check), so the target buys half as many new words.
 */
export function languageToday(cards: ReadonlyMap<string, CardState>, events: readonly StudyEvent[], settings: Settings, now: number, extra = 0) {
  const inLang = (k: string) => isWordKey(k, LANG.code);
  const due = dueKeys(cards, now, inLang);
  const answered = answeredToday(events, now, inLang);
  const open = Math.max(0, settings.langTarget - answered - due.length);
  const news = newKeys(cards, WORD_ORDER, Math.ceil(open / 2) + extra);
  return { due, news, answered, total: due.length + news.length, target: settings.langTarget };
}
