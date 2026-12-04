// Building and running a study session, for any mode: reviews in random order (cards learned together fall due
// together, and shouldn't come back in the order they were learned), new cards spread among them, each new card
// introduced, quizzed a few cards later and checked once more before the session ends, misses back after a few
// cards. "A few" is random every time, so the order can't be learned instead of the cards.
import { isDue, isStarted, type CardState } from "./cards.ts";
import { DEFAULT_ROLLOVER, studyDay } from "./day.ts";
import type { StudyEvent } from "./events.ts";
import { shuffle, type Rng } from "./rng.ts";

export interface Item {
  k: string;
  t: "intro" | "quiz";
  /** Introduced in this session. */
  fresh?: boolean;
  /** A new card's second check in this session (answered right once already). */
  check?: boolean;
  /** A missed card's one retry in a "once" session. */
  retry?: boolean;
}

/**
 * How a session brings cards back. "steps" (the default; words): a miss returns two to four cards later, as often as
 * it's missed, and a new card answered right is checked once more. "once" (multiple-choice facts, like the citizenship
 * questions): no extra check after a right answer, and a miss returns once, five to nine cards later. With four fixed
 * options, seeing the same question again two cards on tests the last screen, not memory; FSRS brings it back.
 */
export type Pace = "steps" | "once";

/** Keys due today within a mode (or language), soonest first. */
export function dueKeys(cards: ReadonlyMap<string, CardState>, now: number, include: (k: string) => boolean, rolloverHour = DEFAULT_ROLLOVER): string[] {
  return [...cards.values()]
    .filter((c) => include(c.k) && isDue(c, now, rolloverHour))
    .sort((a, b) => a.fsrs.due.getTime() - b.fsrs.due.getTime() || (a.k < b.k ? -1 : 1))
    .map((c) => c.k);
}

/** The next `n` keys from `order` (curriculum or frequency order) that haven't been started. */
export function newKeys(cards: ReadonlyMap<string, CardState>, order: readonly string[], n: number): string[] {
  const out: string[] = [];
  for (const k of order) {
    if (out.length >= n) break;
    if (!isStarted(cards.get(k))) out.push(k);
  }
  return out;
}

/** Cards first answered in the current study day within a mode; carried-over (SM-2) cards were never new. */
export function newToday(events: readonly StudyEvent[], now: number, include: (k: string) => boolean, rolloverHour = DEFAULT_ROLLOVER): number {
  const today = studyDay(now, rolloverHour);
  const carried = new Set(events.filter((e) => e.t === "sm2-seed").map((e) => e.k));
  const first = new Map<string, number>();
  for (const e of events) if (e.t === "review" && !e.practice && include(e.k) && (!first.has(e.k) || e.at < first.get(e.k)!)) first.set(e.k, e.at);
  let n = 0;
  for (const [k, at] of first) if (!carried.has(k) && studyDay(at, rolloverHour) === today) n++;
  return n;
}

/** Answers given today within a mode, the number a daily target counts. */
export function answeredToday(events: readonly StudyEvent[], now: number, include: (k: string) => boolean, rolloverHour = DEFAULT_ROLLOVER): number {
  const today = studyDay(now, rolloverHour);
  return events.filter((e) => e.t === "review" && include(e.k) && studyDay(e.at, rolloverHour) === today).length;
}

/** Due reviews shuffled, new cards spread evenly among them in the given order, any left over at the end. */
export function interleave(due: readonly string[], news: readonly string[], rng: Rng = Math.random, withIntro = true): Item[] {
  const reviews = shuffle(rng, due);
  const q: Item[] = [];
  const every = news.length ? Math.max(1, Math.floor(reviews.length / (news.length + 1))) : Infinity;
  const intro = (k: string): Item => (withIntro ? { k, t: "intro" } : { k, t: "quiz", fresh: true });
  let ni = 0;
  reviews.forEach((k, i) => {
    q.push({ k, t: "quiz" });
    if ((i + 1) % every === 0 && ni < news.length) q.push(intro(news[ni++]!));
  });
  while (ni < news.length) q.push(intro(news[ni++]!));
  return q;
}

/** Put an item back between `min` and `max` positions later (or at the end of a short queue). */
export function requeue(q: readonly Item[], item: Item, rng: Rng = Math.random, min = 3, max = min): Item[] {
  const at = Math.min(min + Math.floor(rng() * (max - min + 1)), q.length);
  return [...q.slice(0, at), item, ...q.slice(at)];
}

/** After an intro: the same card comes back as a quiz two to five cards later. */
export const afterIntro = (q: readonly Item[], rng: Rng = Math.random): Item[] => {
  const [head, ...rest] = q;
  return head ? requeue(rest, { k: head.k, t: "quiz", fresh: true }, rng, 2, 5) : [];
};

/**
 * After an answer: drop the head. A miss comes back two to four cards later. A new card answered right for the first
 * time comes back once more, five to nine cards later, before FSRS takes over: a learning step.
 */
export const afterAnswer = (q: readonly Item[], again: boolean, rng: Rng = Math.random, pace: Pace = "steps"): Item[] => {
  const [head, ...rest] = q;
  if (!head) return [];
  if (pace === "once") {
    if (!again || head.retry) return rest;
    return requeue(rest, { k: head.k, t: "quiz", retry: true, ...(head.fresh ? { fresh: true } : {}) }, rng, 5, 9);
  }
  if (again) return requeue(rest, { k: head.k, t: "quiz", ...(head.fresh ? { fresh: true } : {}) }, rng, 2, 4);
  if (head.fresh && !head.check) return requeue(rest, { k: head.k, t: "quiz", fresh: true, check: true }, rng, 5, 9);
  return rest;
};

/** Answers still to give, if all go right: an intro means a quiz and its check, a new card's first quiz one more ("steps"). */
export const remaining = (q: readonly Item[], pace: Pace = "steps"): number =>
  pace === "once" ? q.length : q.reduce((n, i) => n + (i.t === "intro" ? 2 : i.fresh && !i.check ? 2 : 1), 0);
