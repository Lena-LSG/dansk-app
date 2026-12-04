// Card state, derived from the event log with FSRS (ts-fsrs). Pure: the same events give the same cards, on every
// device, because fuzz is seeded from the card and the review time.
import { createEmptyCard, fsrs, generatorParameters, State, type Card, type FSRS } from "ts-fsrs";
import { DEFAULT_ROLLOVER, endOfStudyDay } from "./day.ts";
import { byTime, isUsableEvent, type Grade, type StudyEvent } from "./events.ts";

export { State };

export interface CardState {
  k: string;
  fsrs: Card;
  firstSeen: number;
  /** Times a card that was known was failed. */
  lapses: number;
  /** Lifetime answers and wrong answers, for "weak spots" and mastery. */
  seen: number;
  wrong: number;
  /** The context (sentence id) of the last review, so the next can differ. */
  lastContext?: string;
}

export const LEECH_LAPSES = 8;
export const isLeech = (c: CardState) => c.lapses >= LEECH_LAPSES;

export interface SchedulerOptions {
  requestRetention?: number;
  maximumInterval?: number;
  /** Optimised weights, once there is enough history. */
  w?: number[];
}

export function scheduler(opts: SchedulerOptions = {}): FSRS {
  return fsrs(generatorParameters({
    request_retention: opts.requestRetention ?? 0.9,
    maximum_interval: opts.maximumInterval ?? 730,
    // Within a session the app requeues misses itself; FSRS schedules in whole days.
    enable_short_term: false,
    enable_fuzz: true,
    ...(opts.w ? { w: opts.w } : {}),
  }));
}

/**
 * SM-2 → FSRS. The old app stored only the current SM-2 state, so the history can't be replayed; instead the card is
 * seeded so FSRS treats it like the old schedule did: stability ≈ the current interval (days to the next review),
 * difficulty from the ease factor (2.5, SM-2's default, ≈ 5 on FSRS's 1–10 scale; lower ease = harder), the due date
 * kept. A card answered but never right (n = 0) starts as a fresh learning card with its counters.
 */
export function seedFromSm2(at: number, s: { n: number; ef: number; interval: number; due: number }): Card {
  if (s.n <= 0) return createEmptyCard(new Date(at));
  const difficulty = Math.min(10, Math.max(1, 5 + (2.5 - s.ef) * 4.2));
  const stability = Math.max(0.5, s.interval);
  const due = Math.max(s.due, at);
  return {
    ...createEmptyCard(new Date(at)),
    state: State.Review,
    due: new Date(due),
    stability,
    difficulty,
    reps: s.n,
    lapses: 0,
    scheduled_days: Math.max(1, Math.round(s.interval)),
    last_review: new Date(due - s.interval * 864e5),
  };
}

/**
 * Applies one event to the cards, in place on the map. Card objects are replaced, never mutated, so a UI holding the
 * previous objects sees a change. Events must arrive in `byTime` order; `replay` does that for a whole log.
 */
export function applyEvent(cards: Map<string, CardState>, e: StudyEvent, f: FSRS): void {
  const prev = cards.get(e.k);
  switch (e.t) {
    case "review": {
      if (e.imported) return; // old history: its counts are already in the seed
      if (e.practice) {
        // Exam practice counts for statistics, not for the schedule.
        if (prev) cards.set(e.k, { ...prev, seen: prev.seen + 1, wrong: prev.wrong + (e.ok ? 0 : 1) });
        return;
      }
      const c: CardState = prev ? { ...prev } : { k: e.k, fsrs: createEmptyCard(new Date(e.at)), firstSeen: e.at, lapses: 0, seen: 0, wrong: 0 };
      const wasReview = c.fsrs.state === State.Review;
      c.fsrs = f.next(c.fsrs, new Date(e.at), e.grade).card;
      if (e.grade === 1 && wasReview) c.lapses++;
      c.seen++;
      if (!e.ok) c.wrong++;
      if (e.context) c.lastContext = e.context;
      cards.set(e.k, c);
      return;
    }
    case "sm2-seed":
      if (prev && prev.fsrs.reps > 0) return; // real FSRS history wins over a carried-over state
      cards.set(e.k, { k: e.k, fsrs: seedFromSm2(e.at, e), firstSeen: e.at, lapses: 0, seen: e.seen, wrong: e.wrong });
      return;
  }
}

/** Replays a log into card states. Unusable events are skipped, never fatal (see isUsableEvent). */
export function replay(events: readonly StudyEvent[], opts: SchedulerOptions = {}): Map<string, CardState> {
  const f = scheduler(opts);
  const cards = new Map<string, CardState>();
  for (const e of events.filter(isUsableEvent).sort(byTime)) applyEvent(cards, e, f);
  return cards;
}

export const isStarted = (c: CardState | undefined): c is CardState => !!c && (c.fsrs.reps > 0 || c.seen > 0);

/** Due within the current study day (so a card due at 03:00 counts for "tonight"). */
export function isDue(c: CardState, now: number, rolloverHour = DEFAULT_ROLLOVER): boolean {
  return isStarted(c) && c.fsrs.due.getTime() < endOfStudyDay(now, rolloverHour);
}

/** Days until each grade's next review, for the buttons. */
export function preview(c: CardState | undefined, now: number, opts: SchedulerOptions = {}): Record<Grade, number> {
  const f = scheduler(opts);
  const card: Card = c ? c.fsrs : createEmptyCard<Card>(new Date(now));
  const p = f.repeat(card, new Date(now));
  const days = (g: Grade) => Math.max(0, Math.round((p[g].card.due.getTime() - now) / 864e5));
  return { 1: 0, 2: days(2), 3: days(3), 4: days(4) };
}

/** 0 unseen, 1 learning, 2 young (< 21 days stability), 3 mature. */
export function stage(c: CardState | undefined): 0 | 1 | 2 | 3 {
  if (!isStarted(c)) return 0;
  if (c.fsrs.state !== State.Review) return 1;
  return c.fsrs.stability >= 21 ? 3 : 2;
}
