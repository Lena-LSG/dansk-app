// What the home screen and the session agree on: what's due today, and how many new questions are left.
import { dueKeys, isQuestionKey, newKeys, newToday, type CardState, type StudyEvent } from "@dansk/core";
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
